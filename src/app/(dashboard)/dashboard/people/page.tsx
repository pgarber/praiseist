import { MembersTable } from "@/components/people/members-table";
import { AddMemberDialog } from "@/components/people/add-member-dialog";
import { MemberCounts } from "@/components/people/member-counts";

export default function PeoplePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">People</h1>
          <p className="text-muted-foreground">
            Manage your church members, households, and groups.
          </p>
        </div>
        <AddMemberDialog />
      </div>

      <MemberCounts />
      <MembersTable />
    </div>
  );
}
