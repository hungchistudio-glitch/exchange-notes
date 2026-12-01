"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type MouseEvent } from "react";
import {
  BookOpen,
  Compass,
  FileText,
  GraduationCap,
  Mic,
  ShoppingBag,
  Smartphone,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useTranslation from "@/hooks/i18n/useTranslation";
import { mayRowAct, playRowAct, ROW_ACT_MS, type RowAct } from "@/lib/motion/keyActs";

/*
 * Everything the dock's four fixed keys are not.
 *
 * The dock went from six icon-only keys to five — home, search, messages,
 * settings, and this. That buys every key more room, but it puts vocabulary
 * and discover one tap further away, so the order here is by how often a
 * reader wants each one rather than by category tidiness: vocabulary is the
 * first row of the first group, visible the moment the sheet opens, without
 * a scroll.
 *
 * The four destinations already on the dock are deliberately absent. The
 * same place offered twice on one screen teaches the reader that the layout
 * does not mean anything — which is exactly why the home screen's ten
 * modules came off. Settings' own sub-pages are here because they are not
 * Settings: progress, help and devices are three separate destinations that
 * the Settings key alone does not reach in one tap.
 *
 * It is a sheet, not a route. Closing it returns the reader to the page and
 * the scroll position they were on, and nothing about it appears in history.
 */

type Row = {
  key: string;
  href: string;
  label: string;
  Icon: typeof BookOpen;
};

type Group = {
  key: string;
  label: string;
  rows: Row[];
};

export type AllFeaturesSheetProps = {
  open: boolean;
  onClose: () => void;
};

export default function AllFeaturesSheet({
  open,
  onClose,
}: AllFeaturesSheetProps) {
  const { t } = useTranslation();
  const router = useRouter();
  /* Where the finger landed, for the wash to spread from. */
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const leaving = useRef(false);

  /*
   * The row acts out where it goes before it goes (lib/motion/keyActs.ts,
   * playRowAct): the sheet stays up for ROW_ACT_MS so the reaction is seen.
   * Both looks (Cosmic washes in ice light). A new tab or window, and
   * reduced motion, go at once, as before.
   */
  const go = (event: MouseEvent<HTMLAnchorElement>, row: Row) => {
    const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    const row_ = event.currentTarget;
    if (!plain || !mayRowAct()) {
      onClose();
      return;
    }
    event.preventDefault();
    if (leaving.current) return;
    leaving.current = true;
    playRowAct(row_, row.key as RowAct, pressed.current ?? undefined);
    window.setTimeout(() => {
      leaving.current = false;
      onClose();
      router.push(row.href);
    }, ROW_ACT_MS);
  };

  const groups: Group[] = [
    {
      key: "learning",
      label: t.home.panelLearning,
      rows: [
        {
          key: "vocabulary",
          href: "/vocabulary",
          label: t.navigation.vocabulary,
          Icon: BookOpen,
        },
        {
          key: "review",
          href: "/review",
          label: t.navigation.review,
          Icon: GraduationCap,
        },
        {
          key: "notes",
          href: "/notes",
          label: t.navigation.notes,
          Icon: FileText,
        },
        {
          key: "pronunciation",
          href: "/pronunciation",
          label: t.navigation.pronunciation,
          Icon: Mic,
        },
      ],
    },
    {
      key: "discover",
      label: t.home.panelDiscover,
      rows: [
        {
          key: "discover",
          href: "/discover",
          label: t.navigation.discover,
          Icon: Compass,
        },
        /*
         * One camera row, where there used to be two.
         *
         * The argument for two was that they are different things rather
         * than one implementation — name an object, or read a whole menu —
         * and that half still holds, which is why the menu is still here.
         *
         * What changed is the other half. Naming an object is now the camera
         * key on the home screen's search field: it identifies in place,
         * hands back the same result card that typing and speaking do, and
         * keeps the photograph with the word it saves. A row here pointing
         * at /capture is a second, worse door to that — and /capture is not
         * really the same errand anyway. It carries `source`, `with` and
         * `returnTo`, because it exists to bring a word into a conversation
         * you came from, and it is reached from that conversation and from
         * the iOS widget. It is not a general "identify a thing" screen, and
         * listing it as one sent readers the long way round to a version
         * that cannot send the word where they meant it to go.
         */
        {
          key: "menu",
          href: "/scanner/menu",
          label: t.home.toolMenu,
          Icon: UtensilsCrossed,
        },
      ],
    },
    {
      key: "people",
      label: t.home.panelPeople,
      rows: [
        {
          key: "friends",
          href: "/friends",
          label: t.navigation.friends,
          Icon: UsersRound,
        },
      ],
    },
    {
      key: "mine",
      label: t.home.panelMine,
      rows: [
        {
          key: "shop",
          href: "/shop",
          label: t.shop.title,
          Icon: ShoppingBag,
        },
        {
          key: "help",
          href: "/profile/help",
          label: t.tutorial.rowValue,
          Icon: GraduationCap,
        },
        {
          key: "devices",
          href: "/profile/devices",
          label: t.settings.devices.rowTitle,
          Icon: Smartphone,
        },
      ],
    },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.home.panelTitle}
      maxHeight="calc(100dvh - max(6rem, env(safe-area-inset-top)))"
    >
      <div className="flex flex-col gap-6 pb-2">
        {groups.map(group => (
          <section key={group.key} className="flex flex-col gap-2">
            <h3 className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              {group.label}
            </h3>

            <div className="flex flex-col">
              {group.rows.map(row => (
                <Link
                  key={row.key}
                  href={row.href}
                  onPointerDown={event => {
                    pressed.current = { x: event.clientX, y: event.clientY };
                  }}
                  onClick={event => go(event, row)}
                  className="flex min-h-[44px] items-center gap-3 rounded-2xl px-2 py-2.5 transition active:scale-[0.99]"
                >
                  <span
                    data-act-tile=""
                    className="relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white"
                  >
                    <row.Icon size={17} strokeWidth={1.8} aria-hidden="true" data-act-icon="" />
                  </span>
                  <span className="relative z-[1] text-[0.9375rem] font-medium">
                    {row.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </BottomSheet>
  );
}
