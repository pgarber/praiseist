import { MemberDetail } from "@/components/people/member-detail";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function MemberPage({ params }: PageProps) {
  const { id } = await params;

  return <MemberDetail memberId={id} />;
}
