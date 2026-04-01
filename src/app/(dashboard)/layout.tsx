import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/server/db";
import { churchMembers } from "@/server/db/schema";
import { eq, and } from "drizzle-orm";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { DashboardHeader } from "@/components/layout/dashboard-header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Check if user has a church — redirect to onboarding if not
  const cookieStore = await cookies();
  const churchIdCookie = cookieStore.get("praiseist-church-id")?.value;

  if (!churchIdCookie) {
    // Check DB for any church membership
    const membership = await db
      .select({ churchId: churchMembers.churchId })
      .from(churchMembers)
      .where(
        and(
          eq(churchMembers.profileId, user.id),
          eq(churchMembers.status, "active")
        )
      )
      .limit(1);

    if (membership.length === 0) {
      redirect("/onboarding");
    }

    // They have a church but no cookie — set it via a redirect
    // (cookies can't be set in Server Components directly, so we
    // redirect through a route handler that sets the cookie)
    const response = redirect(
      `/auth/set-church?churchId=${membership[0].churchId}`
    );
    return response;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <DashboardHeader
          user={{
            email: user.email!,
            firstName: user.user_metadata?.first_name,
            lastName: user.user_metadata?.last_name,
          }}
        />
        <main className="flex-1 p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
