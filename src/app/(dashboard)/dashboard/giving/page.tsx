import { GivingSummary } from "@/components/giving/giving-summary";
import { DonationsTable } from "@/components/giving/donations-table";
import { RecordDonationDialog } from "@/components/giving/record-donation-dialog";
import { FundsManager } from "@/components/giving/funds-manager";
import { StripeConnectSetup } from "@/components/giving/stripe-connect-setup";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function GivingPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Giving</h1>
          <p className="text-muted-foreground">
            Accept donations and manage your church&apos;s finances.
          </p>
        </div>
        <RecordDonationDialog />
      </div>

      <GivingSummary />

      <Tabs defaultValue="donations">
        <TabsList>
          <TabsTrigger value="donations">Donations</TabsTrigger>
          <TabsTrigger value="funds">Funds</TabsTrigger>
          <TabsTrigger value="setup">Setup</TabsTrigger>
        </TabsList>

        <TabsContent value="donations" className="mt-4">
          <DonationsTable />
        </TabsContent>

        <TabsContent value="funds" className="mt-4">
          <FundsManager />
        </TabsContent>

        <TabsContent value="setup" className="mt-4 space-y-4">
          <StripeConnectSetup />
        </TabsContent>
      </Tabs>
    </div>
  );
}
