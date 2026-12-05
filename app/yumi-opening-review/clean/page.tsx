import YumiMaterialLaunch from "@/components/launch/YumiMaterialLaunch";
import { reviewRouteOnly } from "@/lib/reviewRoutes";

export const metadata = {
  title: "Yumi Material opening — clean review",
  robots: { index: false, follow: false },
};

/** Real compositor playback, without the review tool's JavaScript clock. */
export default function CleanYumiOpeningReviewPage() {
  reviewRouteOnly();

  return (
    <main>
      <YumiMaterialLaunch
        launchId="yumi-material-v1-clean"
        showHandoffPreview
        showReviewControls={false}
      />
    </main>
  );
}
