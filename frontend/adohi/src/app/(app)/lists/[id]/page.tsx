import { ListDetailPage } from "@/features/tools/ToolPages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ListDetailPage id={id} />;
}
