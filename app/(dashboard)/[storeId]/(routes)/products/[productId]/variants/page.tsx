import { redirect } from 'next/navigation';

// Variants are managed on the product page. Older links still work.
export default async function VariantsPage({ params }: { params: Promise<{ storeId: string; productId: string }> }) {
  const { storeId, productId } = await params;
  redirect(`/${storeId}/products/${productId}#variants`);
}
