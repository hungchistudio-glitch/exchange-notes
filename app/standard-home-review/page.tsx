import StandardHomeReview from "@/components/home/StandardHomeReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

export const metadata = {
  title: "Precision dial review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: {
  searchParams: Promise<{ frame?: string; opening?: string; mode?: string; notice?: string }>;
}) {
  reviewRouteOnly();
  const params = await searchParams;
  return <StandardHomeReview frame={params.frame === "1"} opening={params.opening === "1"} cosmic={params.mode === "cosmic"} notice={params.notice === "1"} />;
}
