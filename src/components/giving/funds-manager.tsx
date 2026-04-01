"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PlusIcon, PencilIcon, TrashIcon, StarIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function AddFundDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const utils = trpc.useUtils();

  const createFund = trpc.giving.createFund.useMutation({
    onSuccess: () => {
      toast.success("Fund created");
      utils.giving.listFunds.invalidate();
      setName("");
      setDescription("");
      setIsDefault(false);
      setOpen(false);
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <PlusIcon className="size-4" />
        Add Fund
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createFund.mutate({ name, description, isDefault });
          }}
        >
          <DialogHeader>
            <DialogTitle>Create Fund</DialogTitle>
            <DialogDescription>
              Add a new giving fund for your church.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="fundName">Name</Label>
              <Input
                id="fundName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. General Fund, Building Fund"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fundDescription">Description (optional)</Label>
              <Input
                id="fundDescription"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="fundIsDefault"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="size-4 rounded border"
              />
              <Label htmlFor="fundIsDefault" className="font-normal">
                Set as default fund
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createFund.isPending}>
              {createFund.isPending ? "Creating..." : "Create Fund"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FundsManager() {
  const { data: fundsData, isLoading } = trpc.giving.listFunds.useQuery();
  const utils = trpc.useUtils();

  const updateFund = trpc.giving.updateFund.useMutation({
    onSuccess: () => {
      toast.success("Fund updated");
      utils.giving.listFunds.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteFund = trpc.giving.deleteFund.useMutation({
    onSuccess: () => {
      toast.success("Fund deleted");
      utils.giving.listFunds.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Giving Funds</CardTitle>
        <AddFundDialog />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : fundsData?.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No funds yet. Create your first fund (e.g. &quot;General
            Fund&quot;) to start tracking donations.
          </p>
        ) : (
          <div className="space-y-2">
            {fundsData?.map((fund) => (
              <div
                key={fund.id}
                className="flex items-center justify-between rounded-md border px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{fund.name}</span>
                  {fund.isDefault && (
                    <Badge variant="secondary" className="gap-1">
                      <StarIcon className="size-3" />
                      Default
                    </Badge>
                  )}
                  {!fund.isActive && (
                    <Badge variant="outline">Inactive</Badge>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {!fund.isDefault && fund.isActive && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateFund.mutate({
                          fundId: fund.id,
                          isDefault: true,
                        })
                      }
                      title="Set as default"
                    >
                      <StarIcon className="size-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      updateFund.mutate({
                        fundId: fund.id,
                        isActive: !fund.isActive,
                      })
                    }
                    title={fund.isActive ? "Deactivate" : "Activate"}
                  >
                    <PencilIcon className="size-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (
                        confirm(
                          `Delete "${fund.name}"? This only works if no donations are linked to it.`
                        )
                      ) {
                        deleteFund.mutate({ fundId: fund.id });
                      }
                    }}
                    title="Delete fund"
                  >
                    <TrashIcon className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
