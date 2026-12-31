import { RouteSkeleton, SkeletonBlock } from "@/components/foundation/layout/RouteSkeleton";

/** The title and its bar, the card, and the three round keys. */
export default function QuickSortLoading() {
  return (
    <RouteSkeleton>
      <SkeletonBlock className="mt-1 h-9 w-40" rounded="rounded-full" />
      <SkeletonBlock className="mt-3 h-1.5 w-full" rounded="rounded-full" />
      <SkeletonBlock className="mx-auto mt-8 h-[320px] w-full max-w-[22rem]" rounded="rounded-[28px]" />
      <div className="mx-auto mt-12 flex w-full max-w-[20rem] justify-between">
        {[0, 1, 2].map((key) => <SkeletonBlock key={key} className="h-[60px] w-[60px]" rounded="rounded-full" />)}
      </div>
    </RouteSkeleton>
  );
}
