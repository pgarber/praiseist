"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";

const PAGE_SIZE = 25;

function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

const statusVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  succeeded: "default",
  pending: "secondary",
  failed: "destructive",
  refunded: "outline",
};

const methodLabels: Record<string, string> = {
  card: "Card",
  ach: "ACH",
  cash: "Cash",
  check: "Check",
};

export function DonationsTable() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(0);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
    clearTimeout(
      (globalThis as Record<string, unknown>).__donationSearchTimeout as number
    );
    (globalThis as Record<string, unknown>).__donationSearchTimeout =
      setTimeout(() => {
        setDebouncedSearch(value);
      }, 300);
  };

  const { data, isLoading } = trpc.giving.listDonations.useQuery(
    {
      search: debouncedSearch || undefined,
      method: methodFilter as "card" | "ach" | "cash" | "check" | "all",
      status: statusFilter as
        | "pending"
        | "succeeded"
        | "failed"
        | "refunded"
        | "all",
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    {
      placeholderData: (prev) => prev,
    }
  );

  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Filters row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by donor name or email..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select
            value={methodFilter}
            onValueChange={(v) => {
              if (v) setMethodFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[120px]">
              <SelectValue placeholder="Method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Methods</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="ach">ACH</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="check">Check</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              if (v) setStatusFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="succeeded">Succeeded</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Donor</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Fund</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-24" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data?.donations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <p className="text-muted-foreground">
                    {debouncedSearch ||
                    methodFilter !== "all" ||
                    statusFilter !== "all"
                      ? "No donations match your filters."
                      : "No donations yet. Record a donation or set up online giving to get started."}
                  </p>
                </TableCell>
              </TableRow>
            ) : (
              data?.donations.map((donation) => (
                <TableRow key={donation.id}>
                  <TableCell>
                    {donation.isAnonymous ? (
                      <span className="italic text-muted-foreground">
                        Anonymous
                      </span>
                    ) : donation.donorFirstName ? (
                      <span className="font-medium">
                        {donation.donorFirstName} {donation.donorLastName}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Unknown donor
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {formatCents(donation.amount)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {donation.fundName}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {methodLabels[donation.method] ?? donation.method}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={statusVariant[donation.status] ?? "outline"}
                    >
                      {donation.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(donation.donatedAt).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}&ndash;
            {Math.min((page + 1) * PAGE_SIZE, data?.total ?? 0)} of{" "}
            {data?.total ?? 0}
          </p>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages - 1}
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
