"use client";

import { useState } from "react";

import Avatar from "@/components/foundation/media/Avatar";
import useTranslation from "@/hooks/i18n/useTranslation";
import { unblockPerson, type FriendProfile } from "@/lib/friends";
import { createClient } from "@/lib/supabase/client";

type BlockedPeopleProps = {
  people: FriendProfile[];
  onUnblocked: (person: FriendProfile) => void;
  onFailed: () => void;
};

/** Who the reader has blocked, and the way to lift it. Nothing when it is nobody. */
export default function BlockedPeople({ people, onUnblocked, onFailed }: BlockedPeopleProps) {
  const { t } = useTranslation();
  const copy = t.friends.safety;
  const [busyId, setBusyId] = useState<string | null>(null);

  if (people.length === 0) return null;

  async function unblock(person: FriendProfile) {
    setBusyId(person.id);
    try {
      await unblockPerson(createClient(), person.id);
      onUnblocked(person);
    } catch (error) {
      console.error("Could not unblock this person:", error);
      onFailed();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-9">
      <h2 className="text-xl font-bold text-black">{copy.listTitle}</h2>
      <p className="mt-1 text-sm leading-6 text-ink-soft">{copy.listDescription}</p>
      <ul className="mt-4 space-y-3">
        {people.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-white p-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar src={person.avatarUrl} fallback={person.displayName ?? person.exchangeId} size="sm" />
              <div className="min-w-0">
                <p className="truncate font-bold text-black">{person.displayName ?? person.exchangeId}</p>
                <p className="truncate text-sm text-ink-soft">@{person.exchangeId}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={busyId === person.id}
              onClick={() => void unblock(person)}
              className="ob-key min-h-[40px] shrink-0 rounded-full border border-line bg-white px-4 text-sm font-semibold text-black disabled:opacity-40"
            >
              {copy.unblock}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
