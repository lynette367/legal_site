import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import OccupationContractTemplate from '@/components/pseo/OccupationContractTemplate';
import { getAiPublishedOccupation } from '@/lib/pseo/publishedOccupationPage';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getAiPublishedOccupation('photographer');
  if (!data) return { title: 'Photographer Contract Template', robots: { index: false, follow: false, nocache: true } };
  return {
    title: data.page.metaTitle,
    description: data.page.metaDescription,
    alternates: { canonical: '/contracts/photographer-contract-template' },
    robots: { index: true, follow: true },
  };
}

export default async function PhotographerContractTemplatePage() {
  const data = await getAiPublishedOccupation('photographer');
  if (!data) notFound();
  return <OccupationContractTemplate data={data} isPublished />;
}
