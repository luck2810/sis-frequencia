import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import {
  activities,
  attendances,
  auditLogs,
  classes,
  enrollments,
  memberRoles,
  members,
  modalities,
  modalityModules,
  modules,
  roles,
  users,
} from "../drizzle/schema";
import * as dbHelpers from "./db";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";

const optionalText = z.string().trim().optional().nullable();
const dateText = z.string().trim().optional().nullable();

function toDate(value: string | null | undefined) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

function databaseOrThrow() {
  return dbHelpers.getDb().then(db => {
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
    return db;
  });
}

function isAdmin(user: { role: string; accessRole?: string }) {
  return user.role === "admin" || user.accessRole === "admin";
}

const memberPayload = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo."),
  cpf: optionalText,
  birthDate: dateText,
  phone: optionalText,
  email: optionalText,
  address: optionalText,
  moduleId: z.number().int().positive().optional().nullable(),
  active: z.boolean().default(true),
  notes: optionalText,
  roleIds: z.array(z.number().int().positive()).default([]),
});

const modulePayload = z.object({
  name: z.string().trim().min(2),
  city: z.string().trim().min(2),
  state: z.string().trim().length(2).toUpperCase(),
  address: optionalText,
  managerName: optionalText,
  active: z.boolean().default(true),
});

const modalityPayload = z.object({
  name: z.string().trim().min(2),
  description: optionalText,
  active: z.boolean().default(true),
  moduleIds: z.array(z.number().int().positive()).default([]),
});

const classPayload = z.object({
  name: z.string().trim().min(2),
  moduleId: z.number().int().positive(),
  modalityId: z.number().int().positive(),
  teacherMemberId: z.number().int().positive().optional().nullable(),
  capacity: z.number().int().positive().optional().nullable(),
  active: z.boolean().default(true),
});

const activityPayload = z.object({
  name: z.string().trim().min(2),
  type: z.enum(["aula", "jogo", "amistoso", "outro"]),
  activityDate: z.string().min(10),
  startTime: optionalText,
  endTime: optionalText,
  moduleId: z.number().int().positive(),
  modalityId: z.number().int().positive(),
  classId: z.number().int().positive(),
  responsibleMemberId: z.number().int().positive().optional().nullable(),
  description: optionalText,
  status: z.enum(["agendada", "realizada", "cancelada"]).default("agendada"),
});

export const appRouter = router({
  system: router({
    health: publicProcedure.query(() => ({ ok: true, name: "SIS FREQUÊNCIA" })),
  }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  dashboard: protectedProcedure.query(async () => {
    const db = await databaseOrThrow();
    await dbHelpers.ensureCatalogSeed();

    const [{ value: totalMembers }] = await db.select({ value: count() }).from(members);
    const [{ value: totalClasses }] = await db.select({ value: count() }).from(classes).where(eq(classes.active, true));
    const [{ value: totalModalities }] = await db.select({ value: count() }).from(modalities).where(eq(modalities.active, true));
    const [{ value: totalEnrollments }] = await db.select({ value: count() }).from(enrollments).where(eq(enrollments.status, "active"));
    const [{ value: totalActivities }] = await db.select({ value: count() }).from(activities);
    const [{ value: totalStudents }] = await db
      .select({ value: sql<number>`count(distinct ${members.id})` })
      .from(members)
      .innerJoin(memberRoles, eq(memberRoles.memberId, members.id))
      .innerJoin(roles, eq(roles.id, memberRoles.roleId))
      .where(and(eq(roles.name, "Aluno"), eq(members.active, true)));
    const [{ value: totalTeachers }] = await db
      .select({ value: sql<number>`count(distinct ${members.id})` })
      .from(members)
      .innerJoin(memberRoles, eq(memberRoles.memberId, members.id))
      .innerJoin(roles, eq(roles.id, memberRoles.roleId))
      .where(and(eq(roles.name, "Professor"), eq(members.active, true)));
    const [{ value: totalVolunteers }] = await db
      .select({ value: sql<number>`count(distinct ${members.id})` })
      .from(members)
      .innerJoin(memberRoles, eq(memberRoles.memberId, members.id))
      .innerJoin(roles, eq(roles.id, memberRoles.roleId))
      .where(and(eq(roles.name, "Voluntário"), eq(members.active, true)));
    const [{ value: totalInterns }] = await db
      .select({ value: sql<number>`count(distinct ${members.id})` })
      .from(members)
      .innerJoin(memberRoles, eq(memberRoles.memberId, members.id))
      .innerJoin(roles, eq(roles.id, memberRoles.roleId))
      .where(and(eq(roles.name, "Estagiário"), eq(members.active, true)));

    const attendanceRows = await db.select({ status: attendances.status }).from(attendances);
    const attendanceTotal = attendanceRows.length;
    const attendancePresent = attendanceRows.filter(item => item.status === "presente").length;
    const frequency = attendanceTotal ? Math.round((attendancePresent / attendanceTotal) * 1000) / 10 : 0;

    const recentActivities = await db
      .select({
        id: activities.id,
        name: activities.name,
        activityDate: activities.activityDate,
        status: activities.status,
        className: classes.name,
        modalityName: modalities.name,
      })
      .from(activities)
      .innerJoin(classes, eq(classes.id, activities.classId))
      .innerJoin(modalities, eq(modalities.id, activities.modalityId))
      .orderBy(desc(activities.activityDate), desc(activities.id))
      .limit(6);

    const classCounts = await db
      .select({ className: classes.name, total: count(enrollments.id) })
      .from(classes)
      .leftJoin(enrollments, and(eq(enrollments.classId, classes.id), eq(enrollments.status, "active")))
      .groupBy(classes.id, classes.name)
      .orderBy(desc(count(enrollments.id)))
      .limit(6);

    const activityTypeCounts = await db
      .select({ type: activities.type, total: count(activities.id) })
      .from(activities)
      .groupBy(activities.type);

    return {
      cards: {
        totalMembers: Number(totalMembers),
        totalStudents: Number(totalStudents),
        totalTeachers: Number(totalTeachers),
        totalVolunteers: Number(totalVolunteers),
        totalInterns: Number(totalInterns),
        totalClasses: Number(totalClasses),
        totalModalities: Number(totalModalities),
        totalEnrollments: Number(totalEnrollments),
        totalActivities: Number(totalActivities),
        frequency,
      },
      recentActivities,
      classCounts: classCounts.map(item => ({ className: item.className, total: Number(item.total) })),
      activityTypeCounts: activityTypeCounts.map(item => ({ type: item.type, total: Number(item.total) })),
    };
  }),

  catalog: router({
    roles: protectedProcedure.query(async () => {
      const db = await databaseOrThrow();
      await dbHelpers.ensureCatalogSeed();
      return db.select().from(roles).where(eq(roles.active, true)).orderBy(asc(roles.name));
    }),
    modules: protectedProcedure.query(async () => {
      const db = await databaseOrThrow();
      await dbHelpers.ensureCatalogSeed();
      return db.select().from(modules).orderBy(asc(modules.name));
    }),
    modalities: protectedProcedure.query(async () => {
      const db = await databaseOrThrow();
      await dbHelpers.ensureCatalogSeed();
      return db.select().from(modalities).orderBy(asc(modalities.name));
    }),
    classes: protectedProcedure.query(async () => {
      const db = await databaseOrThrow();
      await dbHelpers.ensureCatalogSeed();
      return db
        .select({
          id: classes.id,
          name: classes.name,
          moduleId: classes.moduleId,
          moduleName: modules.name,
          modalityId: classes.modalityId,
          modalityName: modalities.name,
          teacherMemberId: classes.teacherMemberId,
          teacherName: members.fullName,
          capacity: classes.capacity,
          active: classes.active,
        })
        .from(classes)
        .innerJoin(modules, eq(modules.id, classes.moduleId))
        .innerJoin(modalities, eq(modalities.id, classes.modalityId))
        .leftJoin(members, eq(members.id, classes.teacherMemberId))
        .orderBy(asc(classes.name));
    }),
  }),

  members: router({
    list: protectedProcedure
      .input(z.object({ q: z.string().trim().optional(), roleId: z.number().int().positive().optional(), moduleId: z.number().int().positive().optional() }).optional())
      .query(async ({ input }) => {
        const db = await databaseOrThrow();
        await dbHelpers.ensureCatalogSeed();
        const conditions = [];
        if (input?.q) conditions.push(or(like(members.fullName, `%${input.q}%`), like(members.cpf, `%${input.q}%`)));
        if (input?.moduleId) conditions.push(eq(members.moduleId, input.moduleId));
        if (input?.roleId) conditions.push(eq(memberRoles.roleId, input.roleId));
        const rows = await db
          .select({
            id: members.id,
            fullName: members.fullName,
            cpf: members.cpf,
            birthDate: members.birthDate,
            phone: members.phone,
            email: members.email,
            address: members.address,
            moduleId: members.moduleId,
            moduleName: modules.name,
            active: members.active,
            notes: members.notes,
            roleId: roles.id,
            roleName: roles.name,
          })
          .from(members)
          .leftJoin(modules, eq(modules.id, members.moduleId))
          .leftJoin(memberRoles, eq(memberRoles.memberId, members.id))
          .leftJoin(roles, eq(roles.id, memberRoles.roleId))
          .where(conditions.length ? and(...conditions) : undefined)
          .orderBy(asc(members.fullName));
        const grouped = new Map<number, (typeof rows)[number] & { roleNames: string[]; roleIds: number[] }>();
        for (const row of rows) {
          const current = grouped.get(row.id);
          if (current) {
            if (row.roleName) current.roleNames.push(row.roleName);
            if (row.roleId) current.roleIds.push(row.roleId);
          } else {
            grouped.set(row.id, { ...row, roleNames: row.roleName ? [row.roleName] : [], roleIds: row.roleId ? [row.roleId] : [] });
          }
        }
        return Array.from(grouped.values());
      }),
    create: adminProcedure.input(memberPayload).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const cpf = input.cpf?.replace(/\D/g, "") || null;
      if (cpf) {
        const [duplicate] = await db.select({ id: members.id }).from(members).where(eq(members.cpf, cpf)).limit(1);
        if (duplicate) throw new TRPCError({ code: "CONFLICT", message: "Já existe um membro com este CPF." });
      }
      const result = await db.insert(members).values({
        fullName: input.fullName,
        cpf,
        birthDate: toDate(input.birthDate),
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        moduleId: input.moduleId || null,
        active: input.active,
        notes: input.notes || null,
      });
      const memberId = Number(result[0].insertId);
      if (input.roleIds.length) await db.insert(memberRoles).values(input.roleIds.map(roleId => ({ memberId, roleId })));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "membro", entityId: memberId, details: input.fullName });
      return { id: memberId };
    }),
    update: adminProcedure.input(memberPayload.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const cpf = input.cpf?.replace(/\D/g, "") || null;
      if (cpf) {
        const [duplicate] = await db.select({ id: members.id }).from(members).where(and(eq(members.cpf, cpf), sql`${members.id} <> ${input.id}`)).limit(1);
        if (duplicate) throw new TRPCError({ code: "CONFLICT", message: "Já existe outro membro com este CPF." });
      }
      await db.update(members).set({
        fullName: input.fullName,
        cpf,
        birthDate: toDate(input.birthDate),
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        moduleId: input.moduleId || null,
        active: input.active,
        notes: input.notes || null,
      }).where(eq(members.id, input.id));
      await db.delete(memberRoles).where(eq(memberRoles.memberId, input.id));
      if (input.roleIds.length) await db.insert(memberRoles).values(input.roleIds.map(roleId => ({ memberId: input.id, roleId })));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "editar", entity: "membro", entityId: input.id, details: input.fullName });
      return { success: true };
    }),
  }),

  modules: router({
    create: adminProcedure.input(modulePayload).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const result = await db.insert(modules).values(input);
      const id = Number(result[0].insertId);
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "unidade", entityId: id, details: input.name });
      return { id };
    }),
    update: adminProcedure.input(modulePayload.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      await db.update(modules).set({ name: input.name, city: input.city, state: input.state, address: input.address || null, managerName: input.managerName || null, active: input.active }).where(eq(modules.id, input.id));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "editar", entity: "unidade", entityId: input.id, details: input.name });
      return { success: true };
    }),
  }),

  modalities: router({
    create: adminProcedure.input(modalityPayload).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const result = await db.insert(modalities).values({ name: input.name, description: input.description || null, active: input.active });
      const id = Number(result[0].insertId);
      if (input.moduleIds.length) await db.insert(modalityModules).values(input.moduleIds.map(moduleId => ({ modalityId: id, moduleId })));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "modalidade", entityId: id, details: input.name });
      return { id };
    }),
    update: adminProcedure.input(modalityPayload.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      await db.update(modalities).set({ name: input.name, description: input.description || null, active: input.active }).where(eq(modalities.id, input.id));
      await db.delete(modalityModules).where(eq(modalityModules.modalityId, input.id));
      if (input.moduleIds.length) await db.insert(modalityModules).values(input.moduleIds.map(moduleId => ({ modalityId: input.id, moduleId })));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "editar", entity: "modalidade", entityId: input.id, details: input.name });
      return { success: true };
    }),
  }),

  classes: router({
    create: adminProcedure.input(classPayload).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const result = await db.insert(classes).values(input);
      const id = Number(result[0].insertId);
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "turma", entityId: id, details: input.name });
      return { id };
    }),
    update: adminProcedure.input(classPayload.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      await db.update(classes).set({ name: input.name, moduleId: input.moduleId, modalityId: input.modalityId, teacherMemberId: input.teacherMemberId || null, capacity: input.capacity || null, active: input.active }).where(eq(classes.id, input.id));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "editar", entity: "turma", entityId: input.id, details: input.name });
      return { success: true };
    }),
  }),

  enrollments: router({
    list: protectedProcedure.input(z.object({ q: z.string().trim().optional(), status: z.enum(["active", "pending", "ended", "transferred"]).optional() }).optional()).query(async ({ input }) => {
      const db = await databaseOrThrow();
      const conditions = [];
      if (input?.q) conditions.push(like(members.fullName, `%${input.q}%`));
      if (input?.status) conditions.push(eq(enrollments.status, input.status));
      return db
        .select({ id: enrollments.id, studentMemberId: members.id, studentName: members.fullName, classId: classes.id, className: classes.name, moduleName: modules.name, modalityName: modalities.name, enrolledAt: enrollments.enrolledAt, status: enrollments.status, endedAt: enrollments.endedAt })
        .from(enrollments)
        .innerJoin(members, eq(members.id, enrollments.studentMemberId))
        .innerJoin(classes, eq(classes.id, enrollments.classId))
        .innerJoin(modules, eq(modules.id, classes.moduleId))
        .innerJoin(modalities, eq(modalities.id, classes.modalityId))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(enrollments.enrolledAt), desc(enrollments.id));
    }),
    create: adminProcedure.input(z.object({ studentMemberId: z.number().int().positive(), classId: z.number().int().positive(), enrolledAt: z.string().min(10), status: z.enum(["active", "pending"]).default("active") })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const [studentRole] = await db.select({ id: memberRoles.roleId }).from(memberRoles).innerJoin(roles, eq(roles.id, memberRoles.roleId)).where(and(eq(memberRoles.memberId, input.studentMemberId), eq(roles.name, "Aluno"))).limit(1);
      if (!studentRole) throw new TRPCError({ code: "BAD_REQUEST", message: "O membro selecionado precisa ter a função Aluno." });
      const [duplicate] = await db.select({ id: enrollments.id }).from(enrollments).where(and(eq(enrollments.studentMemberId, input.studentMemberId), eq(enrollments.classId, input.classId), eq(enrollments.status, "active"))).limit(1);
      if (duplicate) throw new TRPCError({ code: "CONFLICT", message: "Este aluno já possui matrícula ativa nesta turma." });
      const result = await db.insert(enrollments).values({ ...input, enrolledAt: toDate(input.enrolledAt)! });
      const id = Number(result[0].insertId);
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "matricula", entityId: id });
      return { id };
    }),
    updateStatus: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["active", "pending", "ended", "transferred"]), endedAt: dateText })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      await db.update(enrollments).set({ status: input.status, endedAt: toDate(input.endedAt) }).where(eq(enrollments.id, input.id));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "alterar_status", entity: "matricula", entityId: input.id, details: input.status });
      return { success: true };
    }),
  }),

  activities: router({
    list: protectedProcedure.input(z.object({ q: z.string().trim().optional(), from: dateText, to: dateText, classId: z.number().int().positive().optional() }).optional()).query(async ({ input }) => {
      const db = await databaseOrThrow();
      const conditions = [];
      if (input?.q) conditions.push(like(activities.name, `%${input.q}%`));
      if (input?.from) conditions.push(sql`${activities.activityDate} >= ${input.from}`);
      if (input?.to) conditions.push(sql`${activities.activityDate} <= ${input.to}`);
      if (input?.classId) conditions.push(eq(activities.classId, input.classId));
      return db.select({ id: activities.id, name: activities.name, type: activities.type, activityDate: activities.activityDate, startTime: activities.startTime, endTime: activities.endTime, moduleId: activities.moduleId, moduleName: modules.name, modalityId: activities.modalityId, modalityName: modalities.name, classId: activities.classId, className: classes.name, responsibleMemberId: activities.responsibleMemberId, responsibleName: members.fullName, description: activities.description, status: activities.status }).from(activities).innerJoin(modules, eq(modules.id, activities.moduleId)).innerJoin(modalities, eq(modalities.id, activities.modalityId)).innerJoin(classes, eq(classes.id, activities.classId)).leftJoin(members, eq(members.id, activities.responsibleMemberId)).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(activities.activityDate), desc(activities.id));
    }),
    create: adminProcedure.input(activityPayload).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      const result = await db.insert(activities).values({ ...input, activityDate: toDate(input.activityDate)! });
      const id = Number(result[0].insertId);
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "criar", entity: "atividade", entityId: id, details: input.name });
      return { id };
    }),
    update: adminProcedure.input(activityPayload.extend({ id: z.number().int().positive() })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      await db.update(activities).set({ name: input.name, type: input.type, activityDate: toDate(input.activityDate)!, startTime: input.startTime || null, endTime: input.endTime || null, moduleId: input.moduleId, modalityId: input.modalityId, classId: input.classId, responsibleMemberId: input.responsibleMemberId || null, description: input.description || null, status: input.status }).where(eq(activities.id, input.id));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "editar", entity: "atividade", entityId: input.id, details: input.name });
      return { success: true };
    }),
  }),

  attendance: router({
    roster: protectedProcedure.input(z.object({ activityId: z.number().int().positive() })).query(async ({ input }) => {
      const db = await databaseOrThrow();
      const [activity] = await db.select({ classId: activities.classId }).from(activities).where(eq(activities.id, input.activityId)).limit(1);
      if (!activity) throw new TRPCError({ code: "NOT_FOUND", message: "Atividade não encontrada." });
      return db.select({ studentMemberId: members.id, studentName: members.fullName, status: attendances.status, attendanceId: attendances.id }).from(enrollments).innerJoin(members, eq(members.id, enrollments.studentMemberId)).leftJoin(attendances, and(eq(attendances.activityId, input.activityId), eq(attendances.studentMemberId, members.id))).where(and(eq(enrollments.classId, activity.classId), eq(enrollments.status, "active"))).orderBy(asc(members.fullName));
    }),
    save: adminProcedure.input(z.object({ activityId: z.number().int().positive(), records: z.array(z.object({ studentMemberId: z.number().int().positive(), status: z.enum(["presente", "ausente", "justificada"]) })) })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      for (const record of input.records) {
        await db.insert(attendances).values({ activityId: input.activityId, studentMemberId: record.studentMemberId, status: record.status, recordedByUserId: ctx.user.id, updatedByUserId: ctx.user.id }).onDuplicateKeyUpdate({ set: { status: record.status, updatedByUserId: ctx.user.id, updatedAt: new Date() } });
      }
      await db.update(activities).set({ status: "realizada" }).where(eq(activities.id, input.activityId));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "salvar_chamada", entity: "frequencia", entityId: input.activityId, details: `${input.records.length} registros` });
      return { success: true, total: input.records.length };
    }),
  }),

  reports: router({
    summary: protectedProcedure.input(z.object({ memberId: z.number().int().positive().optional(), from: dateText, to: dateText, classId: z.number().int().positive().optional() }).optional()).query(async ({ input }) => {
      const db = await databaseOrThrow();
      const conditions = [];
      if (input?.memberId) conditions.push(eq(attendances.studentMemberId, input.memberId));
      if (input?.classId) conditions.push(eq(activities.classId, input.classId));
      if (input?.from) conditions.push(sql`${activities.activityDate} >= ${input.from}`);
      if (input?.to) conditions.push(sql`${activities.activityDate} <= ${input.to}`);
      const rows = await db.select({ status: attendances.status, activityDate: activities.activityDate, activityName: activities.name, studentName: members.fullName, className: classes.name, modalityName: modalities.name }).from(attendances).innerJoin(activities, eq(activities.id, attendances.activityId)).innerJoin(members, eq(members.id, attendances.studentMemberId)).innerJoin(classes, eq(classes.id, activities.classId)).innerJoin(modalities, eq(modalities.id, activities.modalityId)).where(conditions.length ? and(...conditions) : undefined).orderBy(desc(activities.activityDate));
      const total = rows.length;
      const present = rows.filter(row => row.status === "presente").length;
      const absent = rows.filter(row => row.status === "ausente").length;
      const justified = rows.filter(row => row.status === "justificada").length;
      return { totals: { total, present, absent, justified, frequency: total ? Math.round((present / total) * 1000) / 10 : 0 }, rows };
    }),
  }),

  administration: router({
    audit: adminProcedure.query(async () => {
      const db = await databaseOrThrow();
      return db.select({ id: auditLogs.id, action: auditLogs.action, entity: auditLogs.entity, entityId: auditLogs.entityId, details: auditLogs.details, createdAt: auditLogs.createdAt, userName: users.name }).from(auditLogs).leftJoin(users, eq(users.id, auditLogs.userId)).orderBy(desc(auditLogs.createdAt)).limit(100);
    }),
    users: adminProcedure.query(async () => {
      const db = await databaseOrThrow();
      return db.select({ id: users.id, name: users.name, email: users.email, role: users.role, accessRole: users.accessRole, lastSignedIn: users.lastSignedIn }).from(users).orderBy(asc(users.name));
    }),
    setRole: adminProcedure.input(z.object({ id: z.number().int().positive(), accessRole: z.enum(["admin", "professor", "colaborador", "consulta"]) })).mutation(async ({ input, ctx }) => {
      const db = await databaseOrThrow();
      if (input.id === ctx.user.id && input.accessRole !== "admin") throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode remover sua própria permissão de administrador." });
      await db.update(users).set({ accessRole: input.accessRole }).where(eq(users.id, input.id));
      await dbHelpers.recordAudit({ userId: ctx.user.id, action: "alterar_permissao", entity: "usuario", entityId: input.id, details: input.accessRole });
      return { success: true };
    }),
  }),
});

export type AppRouter = typeof appRouter;
