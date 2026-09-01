import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicSpaceView } from "@/features/spaces/SpacePages";
import { fetchPublicSpaceProfile, frontendPublicUrl } from "@/services/api/server";
import { mediaFileUrl } from "@/lib/media";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const profile = await fetchPublicSpaceProfile(slug);
  const url = `${frontendPublicUrl()}/space/${slug}`;
  if (!profile || profile.visibility === "private") {
    return {
      title: "Space · Adohi",
      robots: { index: false, follow: false },
    };
  }
  const title = profile.space.name;
  const description =
    profile.description?.trim() ||
    profile.content[0]?.meta?.description ||
    `A ${profile.visibility} ${profile.space.type.toLowerCase()} Space on Adohi.`;
  const image =
    mediaFileUrl(profile.content[0]?.hero) ||
    (typeof profile.content[0]?.meta?.image === "string" ? profile.content[0]?.meta?.image : null);
  const indexable = profile.visibility === "public";
  return {
    title: `${title} · Adohi`,
    description,
    alternates: { canonical: url },
    robots: { index: indexable, follow: indexable },
    openGraph: {
      title,
      description,
      url,
      ...(image ? { images: [{ url: image }] } : {}),
    },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  return (
    <Suspense fallback={<div className="page"><p>Opening…</p></div>}>
      <PublicSpaceView idOrSlug={slug} />
    </Suspense>
  );
}
