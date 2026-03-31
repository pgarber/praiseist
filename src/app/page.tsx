import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Church, Heart, Users, Music } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Church className="h-6 w-6" />
            <span className="text-lg font-bold">Praiseist</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button>Get started free</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 py-24 text-center">
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Church management software
            <br />
            <span className="text-muted-foreground">
              that&apos;s actually free
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Praiseist gives your church the full suite of management tools —
            membership, giving, worship planning — at no cost. We only charge a
            small fee on donations processed through the platform.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/signup">
              <Button size="lg">Start for free</Button>
            </Link>
          </div>
        </section>

        <section className="border-t bg-muted/50">
          <div className="container mx-auto grid gap-8 px-4 py-16 md:grid-cols-3">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold">People Management</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Member directory, households, attendance tracking, small groups,
                and volunteer scheduling.
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Heart className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold">Online Giving</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Accept donations online, manage recurring giving, track pledges,
                and generate year-end statements.
              </p>
            </div>
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Music className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold">Worship Planning</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Plan services, manage your song library, schedule your worship
                team, and share files.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          Praiseist — Free church management software
        </div>
      </footer>
    </div>
  );
}
