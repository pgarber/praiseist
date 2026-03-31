import { z } from "zod";
import { router, protectedProcedure, churchProcedure, requireRole } from "../trpc";
import { churches, churchMembers, profiles } from "@/server/db/schema";
import { eq, and } from "drizzle-orm";

export const churchRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(200),
        slug: z
          .string()
          .min(2)
          .max(50)
          .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens"),
        address: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        zip: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        timezone: z.string().default("America/New_York"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Check slug uniqueness
      const existing = await ctx.db
        .select({ id: churches.id })
        .from(churches)
        .where(eq(churches.slug, input.slug))
        .limit(1);

      if (existing.length > 0) {
        throw new Error("A church with this URL slug already exists");
      }

      // Create church and owner membership in a transaction
      const [church] = await ctx.db.insert(churches).values(input).returning();

      await ctx.db.insert(churchMembers).values({
        churchId: church.id,
        profileId: ctx.user.id,
        role: "owner",
        status: "active",
      });

      return church;
    }),

  getBySlug: protectedProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const result = await ctx.db
        .select()
        .from(churches)
        .where(eq(churches.slug, input.slug))
        .limit(1);

      return result[0] ?? null;
    }),

  getCurrent: churchProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select()
      .from(churches)
      .where(eq(churches.id, ctx.churchId))
      .limit(1);

    return result[0] ?? null;
  }),

  listMine: protectedProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        church: churches,
        role: churchMembers.role,
      })
      .from(churchMembers)
      .innerJoin(churches, eq(churchMembers.churchId, churches.id))
      .where(
        and(
          eq(churchMembers.profileId, ctx.user.id),
          eq(churchMembers.status, "active")
        )
      );

    return result;
  }),

  update: churchProcedure
    .use(requireRole("owner", "admin"))
    .input(
      z.object({
        name: z.string().min(1).max(200).optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        zip: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        website: z.string().url().optional(),
        timezone: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(churches)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(churches.id, ctx.churchId))
        .returning();

      return updated;
    }),
});
