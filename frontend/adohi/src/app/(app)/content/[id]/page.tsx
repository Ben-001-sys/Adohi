import { ContentDetailPage } from "@/features/complete/CompletePages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ContentDetailPage id={id} />;
}
