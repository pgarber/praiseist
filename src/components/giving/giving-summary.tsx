"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSignIcon, TrendingUpIcon, CalendarIcon, HeartIcon } from "lucide-react";

function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function GivingSummary() {
  const { data, isLoading } = trpc.giving.summary.useQuery();

  const cards = [
    {
      title: "This Month",
      value: data ? formatCents(data.thisMonth) : "$0.00",
      subtitle: data
        ? `Last month: ${formatCents(data.lastMonth)}`
        : "No data yet",
      icon: CalendarIcon,
    },
    {
      title: "Year to Date",
      value: data ? formatCents(data.thisYear) : "$0.00",
      subtitle: `${new Date().getFullYear()}`,
      icon: TrendingUpIcon,
    },
    {
      title: "All Time",
      value: data ? formatCents(data.allTime) : "$0.00",
      subtitle: data
        ? `${data.totalDonations} donation${data.totalDonations === 1 ? "" : "s"}`
        : "No donations yet",
      icon: DollarSignIcon,
    },
    {
      title: "Avg. Donation",
      value:
        data && data.totalDonations > 0
          ? formatCents(Math.round(data.allTime / data.totalDonations))
          : "$0.00",
      subtitle: "Per donation",
      icon: HeartIcon,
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
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <p className="text-2xl font-bold">{card.value}</p>
                <p className="text-xs text-muted-foreground">{card.subtitle}</p>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
