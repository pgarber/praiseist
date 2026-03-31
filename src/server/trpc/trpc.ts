import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { db } from "@/server/db";
import { churchMembers } from "@/server/db/schema";
import { eq, and } from "drizzle-orm";
import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type Context = {
  db: typeof db;
  supabase: SupabaseClient;
  user: { id: string; email: string } | null;
  churchId: string | null;
};

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createCallerFactory = t.createCallerFactory;
export const router = t.router;
export const publicProcedure = t.procedure;

const enforceUserIsAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(enforceUserIsAuthed);

const enforceChurchContext = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  if (!ctx.churchId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "No church selected",
    });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      churchId: ctx.churchId,
    },
  });
});

export const churchProcedure = t.procedure
  .use(enforceUserIsAuthed)
  .use(enforceChurchContext);

export function requireRole(...roles: string[]) {
  return t.middleware(async ({ ctx, next }) => {
    if (!ctx.user || !ctx.churchId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }

    const membership = await db
      .select({ role: churchMembers.role })
      .from(churchMembers)
      .where(
        and(
          eq(churchMembers.profileId, ctx.user.id),
          eq(churchMembers.churchId, ctx.churchId),
          eq(churchMembers.status, "active")
        )
      )
      .limit(1);

    if (!membership.length || !roles.includes(membership[0].role)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Insufficient permissions",
      });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
        churchId: ctx.churchId,
        userRole: membership[0].role,
      },
    });
  });
}
