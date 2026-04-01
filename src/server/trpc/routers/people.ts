import { z } from "zod";
import {
  router,
  churchProcedure,
  requireRole,
} from "../trpc";
import {
  profiles,
  churchMembers,
  households,
  householdMembers,
} from "@/server/db/schema";
import { eq, and, or, ilike, sql, desc } from "drizzle-orm";

// ── Validation Schemas ──────────────────────────────────────────────

const addMemberSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .max(100)
    .transform((v) => v.trim()),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .max(100)
    .transform((v) => v.trim()),
  email: z
    .string()
    .email("Invalid email address")
    .max(255)
    .transform((v) => v.trim().toLowerCase()),
  phone: z
    .string()
    .max(20)
    .regex(/^[\d\s()+-]*$/, "Invalid phone number format")
    .optional()
    .or(z.literal("")),
  role: z.enum(["admin", "pastor", "volunteer", "member"]).default("member"),
  status: z.enum(["active", "inactive", "visitor"]).default("active"),
});

const updateMemberSchema = z.object({
  memberId: z.string().uuid(),
  firstName: z.string().min(1).max(100).transform((v) => v.trim()).optional(),
  lastName: z.string().min(1).max(100).transform((v) => v.trim()).optional(),
  email: z
    .string()
    .email()
    .max(255)
    .transform((v) => v.trim().toLowerCase())
    .optional(),
  phone: z
    .string()
    .max(20)
    .regex(/^[\d\s()+-]*$/, "Invalid phone number format")
    .optional()
    .or(z.literal("")),
  role: z.enum(["admin", "pastor", "volunteer", "member"]).optional(),
  status: z.enum(["active", "inactive", "visitor"]).optional(),
});

const listMembersSchema = z.object({
  search: z.string().max(200).optional(),
  status: z.enum(["active", "inactive", "visitor", "all"]).default("all"),
  role: z
    .enum(["owner", "admin", "pastor", "volunteer", "member", "all"])
    .default("all"),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

// ── Router ──────────────────────────────────────────────────────────

export const peopleRouter = router({
  /**
   * List members with search, filtering, and pagination.
   */
  list: churchProcedure
    .input(listMembersSchema)
    .query(async ({ ctx, input }) => {
      const conditions = [eq(churchMembers.churchId, ctx.churchId)];

      if (input.status !== "all") {
        conditions.push(eq(churchMembers.status, input.status));
      }
      if (input.role !== "all") {
        conditions.push(eq(churchMembers.role, input.role));
      }

      // Build the base query with join
      const baseWhere = and(...conditions);

      // Search across name and email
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

      const [members, countResult] = await Promise.all([
        ctx.db
          .select({
            memberId: churchMembers.id,
            profileId: profiles.id,
            firstName: profiles.firstName,
            lastName: profiles.lastName,
            email: profiles.email,
            phone: profiles.phone,
            avatarUrl: profiles.avatarUrl,
            role: churchMembers.role,
            status: churchMembers.status,
            joinedDate: churchMembers.joinedDate,
          })
          .from(churchMembers)
          .innerJoin(profiles, eq(churchMembers.profileId, profiles.id))
          .where(finalWhere)
          .orderBy(profiles.lastName, profiles.firstName)
          .limit(input.limit)
          .offset(input.offset),

        ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(churchMembers)
          .innerJoin(profiles, eq(churchMembers.profileId, profiles.id))
          .where(finalWhere),
      ]);

      return {
        members,
        total: countResult[0]?.count ?? 0,
      };
    }),

  /**
   * Get a single member by their churchMember ID.
   */
  getById: churchProcedure
    .input(z.object({ memberId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const result = await ctx.db
        .select({
          memberId: churchMembers.id,
          profileId: profiles.id,
          firstName: profiles.firstName,
          lastName: profiles.lastName,
          email: profiles.email,
          phone: profiles.phone,
          avatarUrl: profiles.avatarUrl,
          role: churchMembers.role,
          status: churchMembers.status,
          joinedDate: churchMembers.joinedDate,
          createdAt: churchMembers.createdAt,
        })
        .from(churchMembers)
        .innerJoin(profiles, eq(churchMembers.profileId, profiles.id))
        .where(
          and(
            eq(churchMembers.id, input.memberId),
            eq(churchMembers.churchId, ctx.churchId)
          )
        )
        .limit(1);

      if (!result.length) {
        return null;
      }

      // Get household info if any
      const householdInfo = await ctx.db
        .select({
          householdId: households.id,
          householdName: households.name,
          relationship: householdMembers.relationship,
          address: households.address,
          city: households.city,
          state: households.state,
          zip: households.zip,
        })
        .from(householdMembers)
        .innerJoin(households, eq(householdMembers.householdId, households.id))
        .where(eq(householdMembers.churchMemberId, input.memberId))
        .limit(1);

      return {
        ...result[0],
        household: householdInfo[0] ?? null,
      };
    }),

  /**
   * Add a new member to the church.
   * Creates a profile record and a churchMember junction record.
   * If a profile with the same email already exists, reuses it.
   */
  add: churchProcedure
    .use(requireRole("owner", "admin", "pastor"))
    .input(addMemberSchema)
    .mutation(async ({ ctx, input }) => {
      const { firstName, lastName, email, phone, role, status } = input;

      // Check if a profile with this email exists
      let [existingProfile] = await ctx.db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.email, email))
        .limit(1);

      let profileId: string;

      if (existingProfile) {
        profileId = existingProfile.id;

        // Check if this person is already a member of this church
        const [existingMembership] = await ctx.db
          .select({ id: churchMembers.id })
          .from(churchMembers)
          .where(
            and(
              eq(churchMembers.profileId, profileId),
              eq(churchMembers.churchId, ctx.churchId)
            )
          )
          .limit(1);

        if (existingMembership) {
          throw new Error(
            "A member with this email already exists in your church"
          );
        }
      } else {
        // Create a new profile (use a random UUID since this person
        // hasn't signed up via auth yet)
        const [newProfile] = await ctx.db
          .insert(profiles)
          .values({
            id: sql`gen_random_uuid()`,
            firstName,
            lastName,
            email,
            phone: phone || null,
          })
          .returning({ id: profiles.id });

        profileId = newProfile.id;
      }

      // Create the church membership
      const [membership] = await ctx.db
        .insert(churchMembers)
        .values({
          churchId: ctx.churchId,
          profileId,
          role,
          status,
          joinedDate: new Date(),
        })
        .returning();

      return membership;
    }),

  /**
   * Update an existing member's profile and/or membership.
   */
  update: churchProcedure
    .use(requireRole("owner", "admin", "pastor"))
    .input(updateMemberSchema)
    .mutation(async ({ ctx, input }) => {
      const { memberId, firstName, lastName, email, phone, role, status } =
        input;

      // Verify member belongs to this church
      const [member] = await ctx.db
        .select({
          id: churchMembers.id,
          profileId: churchMembers.profileId,
        })
        .from(churchMembers)
        .where(
          and(
            eq(churchMembers.id, memberId),
            eq(churchMembers.churchId, ctx.churchId)
          )
        )
        .limit(1);

      if (!member) {
        throw new Error("Member not found");
      }

      // If email is being changed, check for conflicts
      if (email) {
        const [conflict] = await ctx.db
          .select({ id: profiles.id })
          .from(profiles)
          .where(eq(profiles.email, email))
          .limit(1);

        if (conflict && conflict.id !== member.profileId) {
          throw new Error("Another person with this email already exists");
        }
      }

      // Update profile fields
      const profileUpdates: Record<string, unknown> = {};
      if (firstName !== undefined) profileUpdates.firstName = firstName;
      if (lastName !== undefined) profileUpdates.lastName = lastName;
      if (email !== undefined) profileUpdates.email = email;
      if (phone !== undefined) profileUpdates.phone = phone || null;

      if (Object.keys(profileUpdates).length > 0) {
        profileUpdates.updatedAt = new Date();
        await ctx.db
          .update(profiles)
          .set(profileUpdates)
          .where(eq(profiles.id, member.profileId));
      }

      // Update membership fields
      const memberUpdates: Record<string, unknown> = {};
      if (role !== undefined) memberUpdates.role = role;
      if (status !== undefined) memberUpdates.status = status;

      if (Object.keys(memberUpdates).length > 0) {
        memberUpdates.updatedAt = new Date();
        await ctx.db
          .update(churchMembers)
          .set(memberUpdates)
          .where(eq(churchMembers.id, memberId));
      }

      return { success: true };
    }),

  /**
   * Remove a member from the church.
   * Does NOT delete their profile — just the church membership.
   */
  remove: churchProcedure
    .use(requireRole("owner", "admin"))
    .input(z.object({ memberId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Prevent removing yourself
      const [member] = await ctx.db
        .select({
          id: churchMembers.id,
          profileId: churchMembers.profileId,
          role: churchMembers.role,
        })
        .from(churchMembers)
        .where(
          and(
            eq(churchMembers.id, input.memberId),
            eq(churchMembers.churchId, ctx.churchId)
          )
        )
        .limit(1);

      if (!member) {
        throw new Error("Member not found");
      }

      if (member.profileId === ctx.user.id) {
        throw new Error("You cannot remove yourself from the church");
      }

      if (member.role === "owner") {
        throw new Error("The church owner cannot be removed");
      }

      await ctx.db
        .delete(churchMembers)
        .where(eq(churchMembers.id, input.memberId));

      return { success: true };
    }),

  /**
   * Get summary counts for the people dashboard.
   */
  counts: churchProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        status: churchMembers.status,
        count: sql<number>`count(*)::int`,
      })
      .from(churchMembers)
      .where(eq(churchMembers.churchId, ctx.churchId))
      .groupBy(churchMembers.status);

    const counts = { active: 0, inactive: 0, visitor: 0, total: 0 };
    for (const row of result) {
      counts[row.status as keyof typeof counts] = row.count;
      counts.total += row.count;
    }

    return counts;
  }),
});
