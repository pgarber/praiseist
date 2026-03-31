import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { churches, churchMembers } from "./church";

export const relationshipEnum = pgEnum("relationship", [
  "head",
  "spouse",
  "child",
  "other",
]);

export const attendanceEventTypeEnum = pgEnum("attendance_event_type", [
  "service",
  "small_group",
  "event",
  "class",
]);

export const smallGroupRoleEnum = pgEnum("small_group_role", [
  "leader",
  "co_leader",
  "member",
]);

export const volunteerAssignmentStatusEnum = pgEnum(
  "volunteer_assignment_status",
  ["confirmed", "pending", "declined"]
);

export const households = pgTable("households", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const householdMembers = pgTable("household_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  churchMemberId: uuid("church_member_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  relationship: relationshipEnum("relationship").default("other").notNull(),
});

export const attendanceEvents = pgTable("attendance_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  eventDate: timestamp("event_date", { withTimezone: true }).notNull(),
  eventType: attendanceEventTypeEnum("event_type")
    .default("service")
    .notNull(),
  headcount: integer("headcount"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceEventId: uuid("attendance_event_id")
      .notNull()
      .references(() => attendanceEvents.id, { onDelete: "cascade" }),
    churchMemberId: uuid("church_member_id")
      .notNull()
      .references(() => churchMembers.id, { onDelete: "cascade" }),
    checkInTime: timestamp("check_in_time", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("attendance_unique").on(
      table.attendanceEventId,
      table.churchMemberId
    ),
  ]
);

export const smallGroups = pgTable("small_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  leaderId: uuid("leader_id").references(() => churchMembers.id),
  meetingDay: text("meeting_day"),
  meetingTime: text("meeting_time"),
  meetingLocation: text("meeting_location"),
  status: text("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const smallGroupMembers = pgTable("small_group_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  smallGroupId: uuid("small_group_id")
    .notNull()
    .references(() => smallGroups.id, { onDelete: "cascade" }),
  churchMemberId: uuid("church_member_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  role: smallGroupRoleEnum("role").default("member").notNull(),
});

export const volunteerRoles = pgTable("volunteer_roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  ministryArea: text("ministry_area"),
});

export const volunteerAssignments = pgTable("volunteer_assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  volunteerRoleId: uuid("volunteer_role_id")
    .notNull()
    .references(() => volunteerRoles.id, { onDelete: "cascade" }),
  churchMemberId: uuid("church_member_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  assignedDate: timestamp("assigned_date", { withTimezone: true })
    .defaultNow()
    .notNull(),
  status: volunteerAssignmentStatusEnum("status")
    .default("pending")
    .notNull(),
});
