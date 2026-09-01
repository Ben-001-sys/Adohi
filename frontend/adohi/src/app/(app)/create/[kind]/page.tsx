import { CreatePage } from "@/features/complete/CompletePages";

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  return <CreatePage slug={kind} />;
}
