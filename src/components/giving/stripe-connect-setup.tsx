"use client";

import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CreditCardIcon,
  CheckCircleIcon,
  ExternalLinkIcon,
} from "lucide-react";

export function StripeConnectSetup() {
  const { data, isLoading } = trpc.giving.stripeStatus.useQuery();

  const startOnboarding = trpc.giving.startStripeOnboarding.useMutation({
    onSuccess: (result) => {
      if (result.url) {
        window.location.href = result.url;
      }
    },
    onError: (error) => toast.error(error.message),
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (data?.onboardingComplete) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Online Donations</CardTitle>
          <Badge variant="default" className="gap-1">
            <CheckCircleIcon className="size-3" />
            Connected
          </Badge>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Your church is connected to Stripe and can accept online donations.
            Praiseist collects $0.30 + 2.9% per donation as a platform fee.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Online Donations</CardTitle>
        <Badge variant="outline" className="gap-1">
          <CreditCardIcon className="size-3" />
          Not Connected
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Connect your church&apos;s Stripe account to accept online card and
          ACH donations. Donations go directly to your church&apos;s bank
          account. Praiseist collects $0.30 + 2.9% per donation as a platform
          fee.
        </p>
        <Button
          onClick={() => startOnboarding.mutate()}
          disabled={startOnboarding.isPending}
        >
          <ExternalLinkIcon className="size-4" />
          {data?.connected && !data.onboardingComplete
            ? "Continue Setup"
            : "Connect with Stripe"}
        </Button>
      </CardContent>
    </Card>
  );
}
