import {
  boolean,
  date,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  accessRole: varchar("accessRole", { length: 32 }).default("consulta").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const modules = mysqlTable(
  "modules",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    state: varchar("state", { length: 2 }).notNull(),
    address: text("address"),
    managerName: varchar("managerName", { length: 180 }),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("modules_name_city_unique").on(table.name, table.city)],
);

export const roles = mysqlTable(
  "roles",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 60 }).notNull(),
    active: boolean("active").default(true).notNull(),
  },
  table => [uniqueIndex("roles_name_unique").on(table.name)],
);

export const members = mysqlTable(
  "members",
  {
    id: int("id").autoincrement().primaryKey(),
    fullName: varchar("fullName", { length: 180 }).notNull(),
    cpf: varchar("cpf", { length: 14 }),
    birthDate: date("birthDate"),
    phone: varchar("phone", { length: 30 }),
    email: varchar("email", { length: 320 }),
    address: text("address"),
    registeredAt: timestamp("registeredAt").defaultNow().notNull(),
    moduleId: int("moduleId").references(() => modules.id, { onDelete: "set null" }),
    active: boolean("active").default(true).notNull(),
    notes: text("notes"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("members_cpf_unique").on(table.cpf), index("members_name_idx").on(table.fullName)],
);

export const memberRoles = mysqlTable(
  "memberRoles",
  {
    memberId: int("memberId").notNull().references(() => members.id, { onDelete: "cascade" }),
    roleId: int("roleId").notNull().references(() => roles.id, { onDelete: "restrict" }),
  },
  table => [primaryKey({ columns: [table.memberId, table.roleId] })],
);

export const modalities = mysqlTable(
  "modalities",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("modalities_name_unique").on(table.name)],
);

export const modalityModules = mysqlTable(
  "modalityModules",
  {
    modalityId: int("modalityId").notNull().references(() => modalities.id, { onDelete: "cascade" }),
    moduleId: int("moduleId").notNull().references(() => modules.id, { onDelete: "cascade" }),
  },
  table => [primaryKey({ columns: [table.modalityId, table.moduleId] })],
);

export const classes = mysqlTable(
  "classes",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    moduleId: int("moduleId").notNull().references(() => modules.id, { onDelete: "restrict" }),
    modalityId: int("modalityId").notNull().references(() => modalities.id, { onDelete: "restrict" }),
    teacherMemberId: int("teacherMemberId").references(() => members.id, { onDelete: "set null" }),
    capacity: int("capacity"),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("classes_name_module_modality_unique").on(table.name, table.moduleId, table.modalityId)],
);

export const enrollments = mysqlTable(
  "enrollments",
  {
    id: int("id").autoincrement().primaryKey(),
    studentMemberId: int("studentMemberId").notNull().references(() => members.id, { onDelete: "restrict" }),
    classId: int("classId").notNull().references(() => classes.id, { onDelete: "restrict" }),
    enrolledAt: date("enrolledAt").notNull(),
    status: mysqlEnum("enrollmentStatus", ["active", "pending", "ended", "transferred"]).default("active").notNull(),
    endedAt: date("endedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("enrollments_student_idx").on(table.studentMemberId), index("enrollments_class_idx").on(table.classId)],
);

export const activities = mysqlTable(
  "activities",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    type: mysqlEnum("activityType", ["aula", "jogo", "amistoso", "outro"]).notNull(),
    activityDate: date("activityDate").notNull(),
    startTime: time("startTime"),
    endTime: time("endTime"),
    moduleId: int("moduleId").notNull().references(() => modules.id, { onDelete: "restrict" }),
    modalityId: int("modalityId").notNull().references(() => modalities.id, { onDelete: "restrict" }),
    classId: int("classId").notNull().references(() => classes.id, { onDelete: "restrict" }),
    responsibleMemberId: int("responsibleMemberId").references(() => members.id, { onDelete: "set null" }),
    description: text("description"),
    status: mysqlEnum("activityStatus", ["agendada", "realizada", "cancelada"]).default("agendada").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("activities_date_idx").on(table.activityDate)],
);

export const attendances = mysqlTable(
  "attendances",
  {
    id: int("id").autoincrement().primaryKey(),
    activityId: int("activityId").notNull().references(() => activities.id, { onDelete: "cascade" }),
    studentMemberId: int("studentMemberId").notNull().references(() => members.id, { onDelete: "restrict" }),
    status: mysqlEnum("attendanceStatus", ["presente", "ausente", "justificada"]).notNull(),
    recordedByUserId: int("recordedByUserId").references(() => users.id, { onDelete: "set null" }),
    recordedAt: timestamp("recordedAt").defaultNow().notNull(),
    updatedByUserId: int("updatedByUserId").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [uniqueIndex("attendances_activity_student_unique").on(table.activityId, table.studentMemberId)],
);

export const auditLogs = mysqlTable(
  "auditLogs",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 60 }).notNull(),
    entity: varchar("entity", { length: 60 }).notNull(),
    entityId: int("entityId"),
    details: text("details"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("audit_entity_idx").on(table.entity, table.entityId)],
);

export const versions = mysqlTable(
  "versions",
  {
    id: int("id").autoincrement().primaryKey(),
    version: varchar("version", { length: 40 }).notNull(),
    description: text("description"),
    publishedAt: timestamp("publishedAt"),
    createdByUserId: int("createdByUserId").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [uniqueIndex("versions_version_unique").on(table.version)],
);

export const systemFiles = mysqlTable(
  "systemFiles",
  {
    id: int("id").autoincrement().primaryKey(),
    versionId: int("versionId").references(() => versions.id, { onDelete: "set null" }),
    fileName: varchar("fileName", { length: 255 }).notNull(),
    storageKey: varchar("storageKey", { length: 500 }).notNull(),
    category: mysqlEnum("fileCategory", ["codigo", "frontend", "backend", "documentacao", "banco", "outros"]).notNull(),
    description: text("description"),
    active: boolean("active").default(true).notNull(),
    createdByUserId: int("createdByUserId").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Member = typeof members.$inferSelect;
export type Module = typeof modules.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type Modality = typeof modalities.$inferSelect;
export type Class = typeof classes.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Attendance = typeof attendances.$inferSelect;
