import { notFound } from "next/navigation";

import ReportsReview from "@/components/reports/ReportsReview";
import { howThingsStand } from "@/lib/owner/watch";
import { isAppOwner } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

type ReportsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/* Readers' reports, for the app's owner only (Chi, 2026-11-16: 回報問題);
   anyone else is shown the page that is not there. A notice of something
   wrong leads to one of its tabs (`?tab=`). */
export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAppOwner(user.id)) notFound();

  const [{ tab }, watch] = await Promise.all([
    searchParams,
    howThingsStand(createServiceClient(), user.id).catch((error) => {
      console.error("The owner's page could not say how things stand:", error);
      return null;
    }),
  ]);
  return <ReportsReview start={tab} watch={watch} />;
}
