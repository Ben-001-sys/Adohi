import { InvitationPage } from "@/features/tools/InvitationPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InvitationPage id={id} />;
}
