"use client";

import { Gift } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";

import SettingsRow from "@/components/foundation/rows/SettingsRow";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { useJourney } from "@/lib/journey/journey";

const JourneySheet = dynamic(() => import("@/components/stay/JourneySheet"), { ssr: false });
const JourneyGift = dynamic(() => import("@/components/stay/JourneyGift"), { ssr: false });

/** Settings › Your first seven days: only while they last, and until the gift is opened. */
export default function JourneySettingsRow() {
  const { t } = useTranslation();
  const copy = t.stay.journey;
  const { journey } = useJourney();
  const [open, setOpen] = useState(false);
  const [built, setBuilt] = useState(false);
  const [gift, setGift] = useState(false);

  const row = journey && !journey.opened;
  return (
    <>
      {row ? (
        <SettingsRow
          title={copy.rowTitle}
          description={journey.finished ? copy.rowGift : fill(copy.rowDescription, { count: journey.done })}
          icon={<Gift size={16} strokeWidth={1.8} />}
          onClick={() => { setBuilt(true); setOpen(true); }}
        />
      ) : null}
      {built ? <JourneySheet open={open} onClose={() => setOpen(false)} onGift={() => { setOpen(false); setGift(true); }} /> : null}
      {gift ? <JourneyGift onOver={() => setGift(false)} /> : null}
    </>
  );
}
