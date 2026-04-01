"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlusIcon } from "lucide-react";

const recordDonationFormSchema = z.object({
  donorId: z.string().uuid().optional().or(z.literal("")),
  fundId: z.string().uuid("Please select a fund"),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine(
      (v) => {
        const n = parseFloat(v);
        return !isNaN(n) && n > 0;
      },
      { message: "Amount must be a positive number" }
    ),
  method: z.enum(["cash", "check"]),
  notes: z.string().max(500).optional(),
  isAnonymous: z.boolean(),
});

type RecordDonationForm = z.infer<typeof recordDonationFormSchema>;

export function RecordDonationDialog() {
  const [open, setOpen] = useState(false);
  const utils = trpc.useUtils();

  const { data: fundsData } = trpc.giving.listFunds.useQuery();
  const { data: donorsData } = trpc.giving.donorOptions.useQuery();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RecordDonationForm>({
    resolver: zodResolver(recordDonationFormSchema),
    defaultValues: {
      donorId: "",
      fundId: "",
      amount: "",
      method: "cash",
      notes: "",
      isAnonymous: false,
    },
  });

  const recordDonation = trpc.giving.recordDonation.useMutation({
    onSuccess: () => {
      toast.success("Donation recorded successfully");
      utils.giving.listDonations.invalidate();
      utils.giving.summary.invalidate();
      reset();
      setOpen(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: RecordDonationForm) => {
    recordDonation.mutate({
      donorId: data.donorId && data.donorId !== "" ? data.donorId : undefined,
      fundId: data.fundId,
      amount: parseFloat(data.amount),
      method: data.method,
      notes: data.notes,
      isAnonymous: data.isAnonymous,
    });
  };

  const methodValue = watch("method");
  const fundValue = watch("fundId");
  const donorValue = watch("donorId");
  const isAnonymous = watch("isAnonymous");

  // Find the default fund
  const defaultFundId = fundsData?.find((f) => f.isDefault)?.id;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <PlusIcon className="size-4" />
        Record Donation
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Record Donation</DialogTitle>
            <DialogDescription>
              Record a cash or check donation received offline.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Amount */}
            <div className="space-y-2">
              <Label htmlFor="amount">Amount ($)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                {...register("amount")}
                aria-invalid={!!errors.amount}
              />
              {errors.amount && (
                <p className="text-xs text-destructive">
                  {errors.amount.message}
                </p>
              )}
            </div>

            {/* Fund */}
            <div className="space-y-2">
              <Label>Fund</Label>
              <Select
                value={fundValue || defaultFundId || ""}
                onValueChange={(v) => { if (v) setValue("fundId", v); }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select a fund" />
                </SelectTrigger>
                <SelectContent>
                  {fundsData
                    ?.filter((f) => f.isActive)
                    .map((fund) => (
                      <SelectItem key={fund.id} value={fund.id}>
                        {fund.name}
                        {fund.isDefault ? " (Default)" : ""}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {errors.fundId && (
                <p className="text-xs text-destructive">
                  {errors.fundId.message}
                </p>
              )}
            </div>

            {/* Method */}
            <div className="space-y-2">
              <Label>Method</Label>
              <Select
                value={methodValue}
                onValueChange={(v) =>
                  setValue("method", v as "cash" | "check")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="check">Check</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Donor */}
            <div className="space-y-2">
              <Label>Donor (optional)</Label>
              <Select
                value={donorValue || ""}
                onValueChange={(v) => setValue("donorId", v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Anonymous / Unknown" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Anonymous / Unknown</SelectItem>
                  {donorsData?.map((donor) => (
                    <SelectItem key={donor.memberId} value={donor.memberId}>
                      {donor.firstName} {donor.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Anonymous checkbox */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isAnonymous"
                checked={isAnonymous}
                onChange={(e) => setValue("isAnonymous", e.target.checked)}
                className="size-4 rounded border"
              />
              <Label htmlFor="isAnonymous" className="font-normal">
                Mark as anonymous donation
              </Label>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                placeholder="Check number, envelope number, etc."
                {...register("notes")}
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={recordDonation.isPending}>
              {recordDonation.isPending ? "Recording..." : "Record Donation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
