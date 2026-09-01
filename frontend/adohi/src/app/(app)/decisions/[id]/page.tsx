import { DecisionDetailPage } from "@/features/tools/ToolPages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DecisionDetailPage id={id} />;
}
