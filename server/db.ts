import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  classes,
  memberRoles,
  modalities,
  modalityModules,
  modules,
  roles,
  users,
  type InsertUser,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

type Db = ReturnType<typeof createDb>;
let _db: Db | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Falha ao conectar:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) throw new Error("Database is not available");

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (user.accessRole !== undefined) {
    values.accessRole = user.accessRole;
    updateSet.accessRole = user.accessRole;
  } else if (user.openId === ENV.ownerOpenId) {
    values.accessRole = "admin";
    updateSet.accessRole = "admin";
  }
  values.lastSignedIn ??= new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function recordAudit(input: {
  userId: number | null;
  action: string;
  entity: string;
  entityId?: number | null;
  details?: string;
}) {
  const db = await getDb();
  if (!db) return;
  const { auditLogs } = await import("../drizzle/schema");
  await db.insert(auditLogs).values({
    userId: input.userId ?? null,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    details: input.details ?? null,
  });
}

export async function ensureCatalogSeed() {
  const db = await getDb();
  if (!db) return;

  const roleNames = ["Aluno", "Professor", "Voluntário", "Estagiário"];
  for (const name of roleNames) {
    const [existing] = await db.select().from(roles).where(eq(roles.name, name)).limit(1);
    if (!existing) await db.insert(roles).values({ name, active: true });
  }

  const moduleSeeds = [
    { name: "São Bento do Sul", city: "São Bento do Sul", state: "SC" },
    { name: "Piên", city: "Piên", state: "PR" },
  ];
  const seededModules: typeof modules.$inferSelect[] = [];
  for (const seed of moduleSeeds) {
    const [existing] = await db
      .select()
      .from(modules)
      .where(and(eq(modules.name, seed.name), eq(modules.city, seed.city)))
      .limit(1);
    if (existing) seededModules.push(existing);
    else {
      await db.insert(modules).values(seed);
      const [created] = await db
        .select()
        .from(modules)
        .where(and(eq(modules.name, seed.name), eq(modules.city, seed.city)))
        .limit(1);
      if (created) seededModules.push(created);
    }
  }

  const modalitySeeds = [
    { name: "Voleibol", description: "Treinamentos e atividades de voleibol." },
    { name: "Futsal", description: "Treinamentos e atividades de futsal." },
    { name: "Vôlei de praia", description: "Treinamentos e atividades de vôlei de praia." },
  ];
  const seededModalities: typeof modalities.$inferSelect[] = [];
  for (const seed of modalitySeeds) {
    const [existing] = await db.select().from(modalities).where(eq(modalities.name, seed.name)).limit(1);
    if (existing) seededModalities.push(existing);
    else {
      await db.insert(modalities).values(seed);
      const [created] = await db.select().from(modalities).where(eq(modalities.name, seed.name)).limit(1);
      if (created) seededModalities.push(created);
    }
  }

  for (const modality of seededModalities) {
    for (const module of seededModules) {
      const [link] = await db
        .select()
        .from(modalityModules)
        .where(and(eq(modalityModules.modalityId, modality.id), eq(modalityModules.moduleId, module.id)))
        .limit(1);
      if (!link) await db.insert(modalityModules).values({ modalityId: modality.id, moduleId: module.id });
    }
  }

  const firstModule = seededModules[0];
  const firstModality = seededModalities[0];
  if (firstModule && firstModality) {
    for (const name of ["Turma A", "Turma B", "Turma C", "Turma D"]) {
      const [existing] = await db
        .select()
        .from(classes)
        .where(and(eq(classes.name, name), eq(classes.moduleId, firstModule.id), eq(classes.modalityId, firstModality.id)))
        .limit(1);
      if (!existing) await db.insert(classes).values({ name, moduleId: firstModule.id, modalityId: firstModality.id, active: true });
    }
  }
}
