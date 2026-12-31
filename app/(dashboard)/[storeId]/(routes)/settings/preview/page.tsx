import { redirect } from 'next/navigation';

// The preview is part of the storefront page. Older links still work.
export default async function StorefrontPreview({ params }: { params: Promise<{ storeId: string }> }) {
  redirect(`/${(await params).storeId}/settings/storefront`);
}
