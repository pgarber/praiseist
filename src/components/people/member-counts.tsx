"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UsersIcon, UserCheckIcon, UserXIcon, UserPlusIcon } from "lucide-react";

export function MemberCounts() {
  const { data, isLoading } = trpc.people.counts.useQuery();

  const cards = [
    {
      title: "Total Members",
      value: data?.total ?? 0,
      icon: UsersIcon,
    },
    {
      title: "Active",
      value: data?.active ?? 0,
      icon: UserCheckIcon,
    },
    {
      title: "Visitors",
      value: data?.visitor ?? 0,
      icon: UserPlusIcon,
    },
    {
      title: "Inactive",
      value: data?.inactive ?? 0,
      icon: UserXIcon,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <card.icon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <p className="text-2xl font-bold">{card.value}</p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
