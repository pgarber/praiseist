import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { churches, churchMembers } from "./church";

export const donationMethodEnum = pgEnum("donation_method", [
  "card",
  "ach",
  "cash",
  "check",
]);

export const donationStatusEnum = pgEnum("donation_status", [
  "pending",
  "succeeded",
  "failed",
  "refunded",
]);

export const recurringFrequencyEnum = pgEnum("recurring_frequency", [
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "annually",
]);

export const recurringStatusEnum = pgEnum("recurring_status", [
  "active",
  "paused",
  "cancelled",
]);

export const pledgeStatusEnum = pgEnum("pledge_status", [
  "active",
  "fulfilled",
  "cancelled",
]);

export const funds = pgTable("funds", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  isDefault: boolean("is_default").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const donations = pgTable("donations", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  donorId: uuid("donor_id").references(() => churchMembers.id),
  fundId: uuid("fund_id")
    .notNull()
    .references(() => funds.id),
  amount: integer("amount").notNull(), // in cents
  currency: text("currency").default("usd").notNull(),
  method: donationMethodEnum("method").notNull(),
  status: donationStatusEnum("status").default("pending").notNull(),
  stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
  stripeChargeId: text("stripe_charge_id"),
  isAnonymous: boolean("is_anonymous").default(false).notNull(),
  notes: text("notes"),
  donatedAt: timestamp("donated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const recurringDonations = pgTable("recurring_donations", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  donorId: uuid("donor_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  fundId: uuid("fund_id")
    .notNull()
    .references(() => funds.id),
  amount: integer("amount").notNull(), // in cents
  frequency: recurringFrequencyEnum("frequency").notNull(),
  stripeSubscriptionId: text("stripe_subscription_id").unique(),
  status: recurringStatusEnum("status").default("active").notNull(),
  nextDonationDate: timestamp("next_donation_date", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pledges = pgTable("pledges", {
  id: uuid("id").defaultRandom().primaryKey(),
  churchId: uuid("church_id")
    .notNull()
    .references(() => churches.id, { onDelete: "cascade" }),
  campaignName: text("campaign_name").notNull(),
  donorId: uuid("donor_id")
    .notNull()
    .references(() => churchMembers.id, { onDelete: "cascade" }),
  fundId: uuid("fund_id")
    .notNull()
    .references(() => funds.id),
  pledgedAmount: integer("pledged_amount").notNull(), // in cents
  fulfilledAmount: integer("fulfilled_amount").default(0).notNull(), // in cents
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }),
  status: pledgeStatusEnum("status").default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const givingStatements = pgTable(
  "giving_statements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    churchId: uuid("church_id")
      .notNull()
      .references(() => churches.id, { onDelete: "cascade" }),
    donorId: uuid("donor_id")
      .notNull()
      .references(() => churchMembers.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    totalAmount: integer("total_amount").notNull(), // in cents
    pdfUrl: text("pdf_url"),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("giving_statement_unique").on(
      table.churchId,
      table.donorId,
      table.year
    ),
  ]
);
