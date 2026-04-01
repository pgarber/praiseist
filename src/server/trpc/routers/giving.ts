import { z } from "zod";
import { router, churchProcedure, requireRole } from "../trpc";
import {
  funds,
  donations,
  recurringDonations,
  churchMembers,
  profiles,
  churches,
} from "@/server/db/schema";
import { eq, and, desc, sql, gte, lte, ilike, or } from "drizzle-orm";
import {
  createConnectAccount,
  createAccountLink,
  getAccountStatus,
  createDonationCheckout,
} from "@/server/stripe";

// ── Validation Schemas ──────────────────────────────────────────────

const createFundSchema = z.object({
  name: z
    .string()
    .min(1, "Fund name is required")
    .max(100)
    .transform((v) => v.trim()),
  description: z
    .string()
    .max(500)
    .optional()
    .transform((v) => v?.trim() || undefined),
  isDefault: z.boolean().default(false),
});

const updateFundSchema = z.object({
  fundId: z.string().uuid(),
  name: z.string().min(1).max(100).transform((v) => v.trim()).optional(),
  description: z
    .string()
    .max(500)
    .transform((v) => v?.trim() || undefined)
    .optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
});

const recordDonationSchema = z.object({
  donorId: z.string().uuid().optional(),
  fundId: z.string().uuid(),
  amount: z
    .number()
    .positive("Amount must be positive")
    .max(1000000, "Amount too large"),
  method: z.enum(["cash", "check"]),
  notes: z
    .string()
    .max(500)
    .optional()
    .transform((v) => v?.trim() || undefined),
  isAnonymous: z.boolean().default(false),
  donatedAt: z.string().datetime().optional(),
});

const listDonationsSchema = z.object({
  search: z.string().max(200).optional(),
  fundId: z.string().uuid().optional(),
  method: z.enum(["card", "ach", "cash", "check", "all"]).default("all"),
  status: z
    .enum(["pending", "succeeded", "failed", "refunded", "all"])
    .default("all"),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

// ── Router ──────────────────────────────────────────────────────────

export const givingRouter = router({
  // ── Stripe Connect ──────────────────────────────────────────────

  /**
   * Get the church's Stripe Connect status.
   */
  stripeStatus: churchProcedure.query(async ({ ctx }) => {
    const [church] = await ctx.db
      .select({
        stripeAccountId: churches.stripeAccountId,
        stripeOnboardingComplete: churches.stripeOnboardingComplete,
      })
      .from(churches)
      .where(eq(churches.id, ctx.churchId))
      .limit(1);

    if (!church?.stripeAccountId) {
      return { connected: false, onboardingComplete: false };
    }

    // If onboarding was already marked complete, trust that
    if (church.stripeOnboardingComplete) {
      return {
        connected: true,
        onboardingComplete: true,
        stripeAccountId: church.stripeAccountId,
      };
    }

    // Check live status from Stripe
    const status = await getAccountStatus(church.stripeAccountId);

    // Update DB if onboarding is now complete
    if (status.chargesEnabled && status.detailsSubmitted) {
      await ctx.db
        .update(churches)
        .set({
          stripeOnboardingComplete: true,
          updatedAt: new Date(),
        })
        .where(eq(churches.id, ctx.churchId));
    }

    return {
      connected: true,
      onboardingComplete: status.chargesEnabled && status.detailsSubmitted,
      chargesEnabled: status.chargesEnabled,
      payoutsEnabled: status.payoutsEnabled,
      stripeAccountId: church.stripeAccountId,
    };
  }),

  /**
   * Start Stripe Connect onboarding for the church.
   */
  startStripeOnboarding: churchProcedure
    .use(requireRole("owner", "admin"))
    .mutation(async ({ ctx }) => {
      const [church] = await ctx.db
        .select({
          id: churches.id,
          stripeAccountId: churches.stripeAccountId,
        })
        .from(churches)
        .where(eq(churches.id, ctx.churchId))
        .limit(1);

      let stripeAccountId = church?.stripeAccountId;

      // Create a new Connect account if one doesn't exist
      if (!stripeAccountId) {
        const account = await createConnectAccount(ctx.churchId);
        stripeAccountId = account.id;

        await ctx.db
          .update(churches)
          .set({
            stripeAccountId,
            updatedAt: new Date(),
          })
          .where(eq(churches.id, ctx.churchId));
      }

      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

      const accountLink = await createAccountLink(
        stripeAccountId,
        `${appUrl}/dashboard/giving?stripe=return`,
        `${appUrl}/dashboard/giving?stripe=refresh`
      );

      return { url: accountLink.url };
    }),

  // ── Funds ──────────────────────────────────────────────────────

  /**
   * List all funds for the church.
   */
  listFunds: churchProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select()
      .from(funds)
      .where(eq(funds.churchId, ctx.churchId))
      .orderBy(desc(funds.isDefault), funds.name);

    return result;
  }),

  /**
   * Create a new giving fund.
   */
  createFund: churchProcedure
    .use(requireRole("owner", "admin", "pastor"))
    .input(createFundSchema)
    .mutation(async ({ ctx, input }) => {
      // If this fund is default, unset existing default
      if (input.isDefault) {
        await ctx.db
          .update(funds)
          .set({ isDefault: false })
          .where(
            and(eq(funds.churchId, ctx.churchId), eq(funds.isDefault, true))
          );
      }

      const [fund] = await ctx.db
        .insert(funds)
        .values({
          churchId: ctx.churchId,
          name: input.name,
          description: input.description,
          isDefault: input.isDefault,
        })
        .returning();

      return fund;
    }),

  /**
   * Update an existing fund.
   */
  updateFund: churchProcedure
    .use(requireRole("owner", "admin", "pastor"))
    .input(updateFundSchema)
    .mutation(async ({ ctx, input }) => {
      const { fundId, ...updates } = input;

      // Verify fund belongs to this church
      const [existing] = await ctx.db
        .select({ id: funds.id })
        .from(funds)
        .where(and(eq(funds.id, fundId), eq(funds.churchId, ctx.churchId)))
        .limit(1);

      if (!existing) {
        throw new Error("Fund not found");
      }

      // If setting as default, unset existing default
      if (updates.isDefault) {
        await ctx.db
          .update(funds)
          .set({ isDefault: false })
          .where(
            and(eq(funds.churchId, ctx.churchId), eq(funds.isDefault, true))
          );
      }

      const [updated] = await ctx.db
        .update(funds)
        .set(updates)
        .where(eq(funds.id, fundId))
        .returning();

      return updated;
    }),

  /**
   * Delete a fund (only if no donations reference it).
   */
  deleteFund: churchProcedure
    .use(requireRole("owner", "admin"))
    .input(z.object({ fundId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Check for existing donations
      const [donationCount] = await ctx.db
        .select({ count: sql<number>`count(*)::int` })
        .from(donations)
        .where(eq(donations.fundId, input.fundId));

      if (donationCount.count > 0) {
        throw new Error(
          "Cannot delete a fund that has donations. Deactivate it instead."
        );
      }

      await ctx.db
        .delete(funds)
        .where(
          and(eq(funds.id, input.fundId), eq(funds.churchId, ctx.churchId))
        );

      return { success: true };
    }),

  // ── Donations ──────────────────────────────────────────────────

  /**
   * List donations with search, filtering, and pagination.
   */
  listDonations: churchProcedure
    .input(listDonationsSchema)
    .query(async ({ ctx, input }) => {
      const conditions = [eq(donations.churchId, ctx.churchId)];

      if (input.fundId) {
        conditions.push(eq(donations.fundId, input.fundId));
      }
      if (input.method !== "all") {
        conditions.push(eq(donations.method, input.method));
      }
      if (input.status !== "all") {
        conditions.push(eq(donations.status, input.status));
      }
      if (input.startDate) {
        conditions.push(gte(donations.donatedAt, new Date(input.startDate)));
      }
      if (input.endDate) {
        conditions.push(lte(donations.donatedAt, new Date(input.endDate)));
      }

      const baseWhere = and(...conditions);

      // Search on donor name or email
      const searchCondition = input.search
        ? or(
            ilike(profiles.firstName, `%${input.search}%`),
            ilike(profiles.lastName, `%${input.search}%`),
            ilike(profiles.email, `%${input.search}%`)
          )
        : undefined;

      const finalWhere = searchCondition
        ? and(baseWhere, searchCondition)
        : baseWhere;

      const [donationRows, countResult] = await Promise.all([
        ctx.db
          .select({
            id: donations.id,
            amount: donations.amount,
            currency: donations.currency,
            method: donations.method,
            status: donations.status,
            isAnonymous: donations.isAnonymous,
            notes: donations.notes,
            donatedAt: donations.donatedAt,
            fundName: funds.name,
            donorFirstName: profiles.firstName,
            donorLastName: profiles.lastName,
            donorEmail: profiles.email,
          })
          .from(donations)
          .innerJoin(funds, eq(donations.fundId, funds.id))
          .leftJoin(
            churchMembers,
            eq(donations.donorId, churchMembers.id)
          )
          .leftJoin(profiles, eq(churchMembers.profileId, profiles.id))
          .where(finalWhere)
          .orderBy(desc(donations.donatedAt))
          .limit(input.limit)
          .offset(input.offset),

        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(donations)
          .leftJoin(
            churchMembers,
            eq(donations.donorId, churchMembers.id)
          )
          .leftJoin(profiles, eq(churchMembers.profileId, profiles.id))
          .where(finalWhere),
      ]);

      return {
        donations: donationRows,
        total: countResult[0]?.count ?? 0,
      };
    }),

  /**
   * Record an offline donation (cash or check).
   */
  recordDonation: churchProcedure
    .use(requireRole("owner", "admin", "pastor"))
    .input(recordDonationSchema)
    .mutation(async ({ ctx, input }) => {
      // Verify fund belongs to this church
      const [fund] = await ctx.db
        .select({ id: funds.id })
        .from(funds)
        .where(
          and(
            eq(funds.id, input.fundId),
            eq(funds.churchId, ctx.churchId),
            eq(funds.isActive, true)
          )
        )
        .limit(1);

      if (!fund) {
        throw new Error("Fund not found or inactive");
      }

      // If donor specified, verify they belong to this church
      if (input.donorId) {
        const [member] = await ctx.db
          .select({ id: churchMembers.id })
          .from(churchMembers)
          .where(
            and(
              eq(churchMembers.id, input.donorId),
              eq(churchMembers.churchId, ctx.churchId)
            )
          )
          .limit(1);

        if (!member) {
          throw new Error("Donor not found in your church");
        }
      }

      const amountCents = Math.round(input.amount * 100);

      const [donation] = await ctx.db
        .insert(donations)
        .values({
          churchId: ctx.churchId,
          donorId: input.donorId ?? null,
          fundId: input.fundId,
          amount: amountCents,
          method: input.method,
          status: "succeeded",
          isAnonymous: input.isAnonymous,
          notes: input.notes,
          donatedAt: input.donatedAt ? new Date(input.donatedAt) : new Date(),
        })
        .returning();

      return donation;
    }),

  /**
   * Create a Stripe Checkout session for an online donation.
   */
  createCheckout: churchProcedure
    .input(
      z.object({
        fundId: z.string().uuid(),
        amount: z.number().positive().max(1000000),
        donorEmail: z.string().email().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get church with Stripe info
      const [church] = await ctx.db
        .select({
          name: churches.name,
          stripeAccountId: churches.stripeAccountId,
          stripeOnboardingComplete: churches.stripeOnboardingComplete,
        })
        .from(churches)
        .where(eq(churches.id, ctx.churchId))
        .limit(1);

      if (!church?.stripeAccountId || !church.stripeOnboardingComplete) {
        throw new Error(
          "Online donations are not yet set up. Complete Stripe Connect onboarding first."
        );
      }

      // Get fund name
      const [fund] = await ctx.db
        .select({ name: funds.name })
        .from(funds)
        .where(
          and(
            eq(funds.id, input.fundId),
            eq(funds.churchId, ctx.churchId),
            eq(funds.isActive, true)
          )
        )
        .limit(1);

      if (!fund) {
        throw new Error("Fund not found or inactive");
      }

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
      const amountCents = Math.round(input.amount * 100);

      const session = await createDonationCheckout({
        stripeAccountId: church.stripeAccountId,
        amountCents,
        fundName: fund.name,
        churchName: church.name,
        donorEmail: input.donorEmail,
        successUrl: `${appUrl}/dashboard/giving?donation=success`,
        cancelUrl: `${appUrl}/dashboard/giving?donation=cancelled`,
        metadata: {
          churchId: ctx.churchId,
          fundId: input.fundId,
          donorId: ctx.user.id,
        },
      });

      return { url: session.url };
    }),

  // ── Summary / Stats ────────────────────────────────────────────

  /**
   * Get giving summary stats for dashboard cards.
   */
  summary: churchProcedure.query(async ({ ctx }) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1
    );
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [totalResult, thisMonthResult, lastMonthResult, yearResult, countResult] =
      await Promise.all([
        // All-time total
        ctx.db
          .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
          .from(donations)
          .where(
            and(
              eq(donations.churchId, ctx.churchId),
              eq(donations.status, "succeeded")
            )
          ),
        // This month
        ctx.db
          .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
          .from(donations)
          .where(
            and(
              eq(donations.churchId, ctx.churchId),
              eq(donations.status, "succeeded"),
              gte(donations.donatedAt, startOfMonth)
            )
          ),
        // Last month
        ctx.db
          .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
          .from(donations)
          .where(
            and(
              eq(donations.churchId, ctx.churchId),
              eq(donations.status, "succeeded"),
              gte(donations.donatedAt, startOfLastMonth),
              lte(donations.donatedAt, startOfMonth)
            )
          ),
        // This year
        ctx.db
          .select({ total: sql<number>`coalesce(sum(amount), 0)::int` })
          .from(donations)
          .where(
            and(
              eq(donations.churchId, ctx.churchId),
              eq(donations.status, "succeeded"),
              gte(donations.donatedAt, startOfYear)
            )
          ),
        // Total donation count
        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(donations)
          .where(
            and(
              eq(donations.churchId, ctx.churchId),
              eq(donations.status, "succeeded")
            )
          ),
      ]);

    return {
      allTime: totalResult[0]?.total ?? 0,
      thisMonth: thisMonthResult[0]?.total ?? 0,
      lastMonth: lastMonthResult[0]?.total ?? 0,
      thisYear: yearResult[0]?.total ?? 0,
      totalDonations: countResult[0]?.count ?? 0,
    };
  }),

  /**
   * Get a list of church members for the donor dropdown.
   */
  donorOptions: churchProcedure.query(async ({ ctx }) => {
    const members = await ctx.db
      .select({
        memberId: churchMembers.id,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        email: profiles.email,
      })
      .from(churchMembers)
      .innerJoin(profiles, eq(churchMembers.profileId, profiles.id))
      .where(eq(churchMembers.churchId, ctx.churchId))
      .orderBy(profiles.lastName, profiles.firstName);

    return members;
  }),
});
