import { db } from "@/server/db";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import type { Context } from "./trpc";

export async function createContext(): Promise<Context> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cookieStore = await cookies();
  const churchId = cookieStore.get("praiseist-church-id")?.value ?? null;

  return {
    db,
    supabase,
    user: user ? { id: user.id, email: user.email! } : null,
    churchId,
  };
}
