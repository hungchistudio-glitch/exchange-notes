import ShopPage from "@/components/shop/ShopPage";
import { pageTitle } from "@/lib/metadata/pageTitle";

/* The page's name in the tab, in the reader's language (lib/metadata/pageTitle.ts). */
export async function generateMetadata() {
  return pageTitle((t) => t.shop.title);
}

export default function Page() {
  return <ShopPage />;
}
