"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowLeftIcon, PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";

const editMemberFormSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("Invalid email").max(255),
  phone: z
    .string()
    .max(20)
    .regex(/^[\d\s()+-]*$/, "Invalid phone number")
    .optional()
    .or(z.literal("")),
  role: z.enum(["admin", "pastor", "volunteer", "member"]),
  status: z.enum(["active", "inactive", "visitor"]),
});

type EditMemberForm = z.infer<typeof editMemberFormSchema>;

function getInitials(firstName?: string | null, lastName?: string | null) {
  return (
    [firstName?.[0], lastName?.[0]].filter(Boolean).join("").toUpperCase() ||
    "?"
  );
}

export function MemberDetail({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const utils = trpc.useUtils();

  const { data: member, isLoading } = trpc.people.getById.useQuery({
    memberId,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isDirty },
  } = useForm<EditMemberForm>({
    resolver: zodResolver(editMemberFormSchema),
    values: member
      ? {
          firstName: member.firstName ?? "",
          lastName: member.lastName ?? "",
          email: member.email,
          phone: member.phone ?? "",
          role: member.role === "owner" ? "admin" : (member.role as EditMemberForm["role"]),
          status: member.status as EditMemberForm["status"],
        }
      : undefined,
  });

  const updateMember = trpc.people.update.useMutation({
    onSuccess: () => {
      toast.success("Member updated");
      utils.people.getById.invalidate({ memberId });
      utils.people.list.invalidate();
      setIsEditing(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const removeMember = trpc.people.remove.useMutation({
    onSuccess: () => {
      toast.success("Member removed");
      utils.people.list.invalidate();
      utils.people.counts.invalidate();
      router.push("/dashboard/people");
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: EditMemberForm) => {
    updateMember.mutate({ memberId, ...data });
  };

  const handleCancelEdit = () => {
    reset();
    setIsEditing(false);
  };

  const roleValue = watch("role");
  const statusValue = watch("status");

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/people"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          Back to People
        </Link>
        <Card>
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground">Member not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard/people"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
          </Link>
          <Avatar className="size-12">
            <AvatarFallback className="text-lg">
              {getInitials(member.firstName, member.lastName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold">
              {member.firstName} {member.lastName}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary">{member.role}</Badge>
              <Badge
                variant={
                  member.status === "active"
                    ? "default"
                    : member.status === "visitor"
                    ? "outline"
                    : "secondary"
                }
              >
                {member.status}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {!isEditing && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                <PencilIcon className="size-4" />
                Edit
              </Button>
              {member.role !== "owner" && (
                <Dialog
                  open={showRemoveDialog}
                  onOpenChange={setShowRemoveDialog}
                >
                  <DialogTrigger
                    render={<Button variant="outline" size="sm" />}
                  >
                    <Trash2Icon className="size-4" />
                    Remove
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Remove Member</DialogTitle>
                      <DialogDescription>
                        Are you sure you want to remove {member.firstName}{" "}
                        {member.lastName} from your church? This action cannot be
                        undone.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setShowRemoveDialog(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() => removeMember.mutate({ memberId })}
                        disabled={removeMember.isPending}
                      >
                        {removeMember.isPending ? "Removing..." : "Remove"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </>
          )}
        </div>
      </div>

      {/* Profile card */}
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>
            {isEditing
              ? "Edit this member's information below."
              : "View and manage this member's details."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    {...register("firstName")}
                    aria-invalid={!!errors.firstName}
                  />
                  {errors.firstName && (
                    <p className="text-xs text-destructive">
                      {errors.firstName.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    {...register("lastName")}
                    aria-invalid={!!errors.lastName}
                  />
                  {errors.lastName && (
                    <p className="text-xs text-destructive">
                      {errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...register("email")}
                  aria-invalid={!!errors.email}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  {...register("phone")}
                  aria-invalid={!!errors.phone}
                />
                {errors.phone && (
                  <p className="text-xs text-destructive">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={roleValue}
                    onValueChange={(v) =>
                      setValue("role", v as EditMemberForm["role"], {
                        shouldDirty: true,
                      })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="volunteer">Volunteer</SelectItem>
                      <SelectItem value="pastor">Pastor</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={statusValue}
                    onValueChange={(v) =>
                      setValue("status", v as EditMemberForm["status"], {
                        shouldDirty: true,
                      })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="visitor">Visitor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="submit"
                  disabled={updateMember.isPending || !isDirty}
                >
                  {updateMember.isPending ? "Saving..." : "Save Changes"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancelEdit}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Email
                </dt>
                <dd className="mt-1">{member.email}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Phone
                </dt>
                <dd className="mt-1">{member.phone || "\u2014"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Joined
                </dt>
                <dd className="mt-1">
                  {member.joinedDate
                    ? new Date(member.joinedDate).toLocaleDateString()
                    : "\u2014"}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Added to system
                </dt>
                <dd className="mt-1">
                  {new Date(member.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      {/* Household card */}
      <Card>
        <CardHeader>
          <CardTitle>Household</CardTitle>
          <CardDescription>
            Family and household information.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {member.household ? (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Household
                </dt>
                <dd className="mt-1">{member.household.householdName}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">
                  Relationship
                </dt>
                <dd className="mt-1 capitalize">
                  {member.household.relationship}
                </dd>
              </div>
              {member.household.address && (
                <div className="sm:col-span-2">
                  <dt className="text-sm font-medium text-muted-foreground">
                    Address
                  </dt>
                  <dd className="mt-1">
                    {[
                      member.household.address,
                      member.household.city,
                      member.household.state,
                      member.household.zip,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">
              Not assigned to a household yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
