import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import OccupationContractTemplate from '@/components/pseo/OccupationContractTemplate';
import { getOccupationPackage } from '@/lib/pseo/occupationPackages';

export function generateStaticParams() {
  return [{ slug: 'photographer' }, { slug: 'web-developer' }];
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = getOccupationPackage(params.slug);
  if (!data) return { title: 'Not Found', robots: { index: false, follow: false } };
  return {
    title: `${data.page.metaTitle} · Draft Preview`,
    description: data.page.metaDescription,
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function OccupationDraftPreviewPage({ params }: { params: { slug: string } }) {
  const data = getOccupationPackage(params.slug);
  if (!data || data.publication.eligible) notFound();
  return <OccupationContractTemplate data={data} />;
}
