import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";
import { churches, churchMembers } from "./church";

export const serviceStatusEnum = pgEnum("service_status", [
  "draft",
  "published",
  "completed",
]);

export const serviceItemTypeEnum = pgEnum("service_item_type", [
  "song",
  "scripture",
  "prayer",
  "announcement",
  "sermon",
  "other",
]);

export const teamMemberStatusEnum = pgEnum("team_member_status", [
  "pending",
  "accepted",
  "declined",
]);

export const songs = pgTable("songs", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  artist: text("artist"),
  defaultKey: text("default_key"),
  tempo: integer("tempo"),
  ccliNumber: text("ccli_number"),
  tags: text("tags").array(),
  lyrics: text("lyrics"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const services = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  serviceDate: timestamp("service_date", { withTimezone: true }).notNull(),
  serviceTime: text("service_time"),
  status: serviceStatusEnum("status").default("draft").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const serviceItems = pgTable("service_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  serviceId: uuid("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  itemType: serviceItemTypeEnum("item_type").notNull(),
  title: text("title"),
  songId: uuid("song_id").references(() => songs.id),
  songKey: text("song_key"),
  durationMinutes: integer("duration_minutes"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const serviceTeamMembers = pgTable("service_team_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  serviceId: uuid("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  churchMemberId: uuid("church_member_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  roleName: text("role_name").notNull(),
  status: teamMemberStatusEnum("status").default("pending").notNull(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  declineReason: text("decline_reason"),
});

export const serviceAttachments = pgTable("service_attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  serviceId: uuid("service_id")
    .notNull()
    .references(() => services.id, { onDelete: "cascade" }),
  serviceItemId: uuid("service_item_id").references(() => serviceItems.id, {
    onDelete: "cascade",
  }),
  fileName: text("file_name").notNull(),
  fileUrl: text("file_url").notNull(),
  fileType: text("file_type"),
  fileSize: integer("file_size"),
  uploadedBy: uuid("uploaded_by").references(() => churchMembers.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
