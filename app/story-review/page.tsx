import StoryReview from "@/components/story/StoryReview";
import { reviewRouteOnly } from "@/lib/reviewRoutes";
import { isStorySample } from "@/lib/story/samples";

/*
 * Today's short story, without an account (Chi, 2026-12-31: 今天的小故事): the
 * real page over a story written by hand. ?mode=cosmic for Yumi Cosmic,
 * ?story=en|ja|zh-TW, ?writing=1 for the wait before one.
 */
export const metadata = {
  title: "Story review",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; story?: string; writing?: string }> }) {
  reviewRouteOnly();
  const { mode, story, writing } = await searchParams;
  return <StoryReview cosmic={mode === "cosmic"} sample={isStorySample(story) ? story : "en"} writing={writing === "1"} />;
}
