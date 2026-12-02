import LookupArrivalReview from "@/components/lexicon/LookupArrivalReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

export const metadata = {
  title: "Lookup arrival review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  reviewRouteOnly();
  return <LookupArrivalReview cosmic={(await searchParams).mode === "cosmic"} />;
}
