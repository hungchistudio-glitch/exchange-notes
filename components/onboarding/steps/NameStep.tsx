"use client";

import { Camera, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import Avatar from "@/components/foundation/media/Avatar";
import ClearFieldButton from "@/components/foundation/forms/ClearFieldButton";
import useTranslation from "@/hooks/i18n/useTranslation";
import { findProfileByExchangeId } from "@/lib/friends";
import { createClient } from "@/lib/supabase/client";
import { normalizeExchangeId } from "@/lib/utils";

import styles from "./NameGreeting.module.css";
import { playNameGreeting } from "./nameGreeting";
import StepFoot from "./StepFoot";

type IdStatus = "idle" | "checking" | "available" | "taken" | "error";

type NameStepProps = {
  userId: string;
  displayName: string;
  exchangeId: string;
  avatarUrl: string | null;
  initialExchangeId: string;
  saving: boolean;
  error: string;
  onChangeDisplayName: (value: string) => void;
  onChangeExchangeId: (value: string) => void;
  onChangeAvatarUrl: (value: string | null) => void;
  onContinue: () => void;
  /** The key's words: this page ends onboarding now. */
  ctaLabel?: string;
  /** A quiet line over the key. */
  note?: string;
};

// The DB trigger's fallback handle looks like "user_9f2a1c..." — not
// something worth showing as a starting point. A slug of the person's own
// name reads as a real suggestion instead, while staying fully editable.
function suggestExchangeIdFromName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);

  return slug.length >= 3 ? slug : "";
}

export default function NameStep({
  userId,
  displayName,
  exchangeId,
  avatarUrl,
  initialExchangeId,
  saving,
  error,
  onChangeDisplayName,
  onChangeExchangeId,
  onChangeAvatarUrl,
  onContinue,
  ctaLabel,
  note,
}: NameStepProps) {
  const { t } = useTranslation();
  const copy = t.onboarding.name;

  /*
   * The answer is stored with the handle it was an answer to.
   *
   * A bare status could not tell which keystroke it belonged to. The debounce
   * clears the pending timer, but a check already in flight cannot be called
   * back, so two overlapping lookups could resolve in either order and the
   * screen would show whichever landed last — an ID reported free when it was
   * taken, or taken when it was free, for a handle the reader had already
   * edited. Since `canContinue` gates on this, that was a real chance of
   * walking out of onboarding with a handle somebody else owns.
   *
   * Keying the result to its input makes a stale answer unusable rather than
   * merely unlikely: it no longer matches, so it reads as "still checking",
   * which is exactly what it is. Same shape EditProfileSheet already uses for
   * the same lookup.
   */
  const [idCheck, setIdCheck] = useState<
    { exchangeId: string; status: Exclude<IdStatus, "idle" | "checking"> } | null
  >(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  /* The page's opening, once (nameGreeting.ts). */
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    return playNameGreeting(stage);
  }, []);

  /*
   * The username is filled in for them and follows the name as they type it
   * (Chi, 2026-11-30: 自動產生，可改), until they edit the username
   * themself. Only while it is still the trigger's generated "user_…"
   * fallback: a handle they chose in an earlier visit is theirs. A name with
   * no Latin letters (陳, 지민) gets a short "yumi_" handle instead.
   */
  const idEdited = useRef(false);
  const [fallbackId] = useState(
    () => `yumi_${Math.random().toString(36).slice(2, 7)}`,
  );

  useEffect(() => {
    if (idEdited.current) return;
    if (!initialExchangeId.startsWith("user_")) return;

    const suggestion = suggestExchangeIdFromName(displayName) || fallbackId;
    if (suggestion !== exchangeId) onChangeExchangeId(suggestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayName, initialExchangeId]);

  function editExchangeId(value: string) {
    idEdited.current = true;
    onChangeExchangeId(value);
  }

  const needsIdCheck =
    exchangeId.length >= 3 && exchangeId !== initialExchangeId;

  // Derived rather than stored: "idle" and "checking" follow from the current
  // input, so only the asynchronous outcome is real state — and an outcome
  // for a handle that has since been edited simply does not match.
  const idStatus: IdStatus = !needsIdCheck
    ? "idle"
    : idCheck?.exchangeId === exchangeId
      ? idCheck.status
      : "checking";

  /*
   * Cancelled as well as keyed, and it needs to be both.
   *
   * Keying alone stops a stale answer being believed, but not from being
   * stored — and storing it overwrites the answer for the handle actually in
   * the field, which then has no request outstanding to replace it. The
   * screen sits on "checking" and Continue never enables again. Dropping a
   * resolution whose effect has already been torn down means the good answer
   * is the one that survives.
   */
  useEffect(() => {
    if (!needsIdCheck) return;

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        const supabase = createClient();
        const match = await findProfileByExchangeId(supabase, exchangeId);

        if (cancelled) return;

        setIdCheck({
          exchangeId,
          status: !match || match.id === userId ? "available" : "taken",
        });
      } catch {
        if (cancelled) return;

        setIdCheck({ exchangeId, status: "error" });
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [exchangeId, needsIdCheck, userId]);

  async function handlePhotoSelected(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file || uploadingPhoto) return;

    if (!file.type.startsWith("image/")) {
      setPhotoError(copy.photoImageError);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(copy.photoSizeError);
      return;
    }

    setUploadingPhoto(true);
    setPhotoError("");

    try {
      const supabase = createClient();
      const extension =
        file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const storagePath = `${userId}/profile.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(storagePath, file, { upsert: true, cacheControl: "3600", contentType: file.type });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(storagePath);

      onChangeAvatarUrl(`${publicUrl}?v=${Date.now()}`);
    } catch (uploadError) {
      console.error(uploadError);
      setPhotoError(copy.photoUploadError);
    } finally {
      setUploadingPhoto(false);
    }
  }

  const idHint =
    idStatus === "checking"
      ? copy.checkingAvailability
      : idStatus === "available"
        ? copy.idAvailable
        : idStatus === "taken"
          ? copy.idTaken
          : idStatus === "error"
            ? copy.idCheckError
            : copy.usernameHint;

  const idHintTone =
    idStatus === "available"
      ? "text-emerald-600"
      : idStatus === "taken" || idStatus === "error"
        ? "text-red-600"
        : "text-ink-soft";

  const canContinue =
    displayName.trim().length > 0 &&
    exchangeId.length >= 3 &&
    idStatus !== "checking" &&
    idStatus !== "taken" &&
    !saving;

  return (
    <div ref={stageRef} className={`flex flex-1 flex-col ${styles.stage}`} data-name-greet="wait">
      <div className="flex-1">
        <h1 className="text-[1.5rem] font-bold tracking-[-0.03em] text-black" data-ng-title="">
          {copy.title}
        </h1>

        <div className="mt-6 flex flex-col items-center">
          <div className="relative" data-ng-avatar="">
            <span className={styles.orbit} aria-hidden="true">
              <i className={styles.star} />
            </span>
            <Avatar src={avatarUrl} fallback={displayName} size="xl" loading={uploadingPhoto} />

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              aria-label={avatarUrl ? copy.changePhoto : copy.addPhoto}
              className="hit-44 absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white ring-[3px] ring-surface transition-transform active:scale-90 disabled:opacity-50"
            >
              <Camera size={13} strokeWidth={2} />
            </button>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            className="hidden"
            onChange={(event) => void handlePhotoSelected(event.target.files)}
          />

          {photoError ? (
            <p className="mt-2 text-xs text-red-600">{photoError}</p>
          ) : null}
        </div>

        <label className="mt-7 block" data-ng-field="" style={{ "--ng-i": 0 } as React.CSSProperties}>
          <span className="mb-1.5 block text-[0.8125rem] font-medium text-ink-soft">
            {copy.displayNameLabel}
          </span>

          <div className="relative">
            <input
              required
              value={displayName}
              onChange={(event) => onChangeDisplayName(event.target.value)}
              placeholder={copy.displayNamePlaceholder}
              autoComplete="name"
              className="w-full rounded-2xl border border-transparent bg-black/[0.035] py-3.5 pl-4 pr-12 text-base text-black outline-none transition-colors placeholder:text-ink-faint focus:border-black focus:bg-white"
            />
            {displayName && (
              <ClearFieldButton floating onClear={() => onChangeDisplayName("")} />
            )}
            <span data-ng-line="" aria-hidden="true" />
          </div>
        </label>

        <label className="mt-4 block" data-ng-field="" style={{ "--ng-i": 1 } as React.CSSProperties}>
          <span className="mb-1.5 block text-[0.8125rem] font-medium text-ink-soft">
            {copy.usernameLabel}
          </span>

          <div className="relative flex items-center rounded-2xl border border-transparent bg-black/[0.035] pl-1.5 pr-4 transition-colors focus-within:border-black focus-within:bg-white">
            <span className="mr-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/[0.05] text-sm font-bold text-ink-soft">
              @
            </span>

            <input
              required
              minLength={3}
              maxLength={24}
              value={exchangeId}
              onChange={(event) => editExchangeId(normalizeExchangeId(event.target.value))}
              placeholder={copy.usernamePlaceholder}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full bg-transparent py-3.5 text-base text-black outline-none placeholder:text-ink-faint"
            />

            {exchangeId && (
              <ClearFieldButton onClear={() => editExchangeId("")} />
            )}

            {idStatus === "checking" ? (
              <LoaderCircle size={15} className="shrink-0 animate-spin text-ink-faint" />
            ) : null}
            <span data-ng-line="" aria-hidden="true" />
          </div>

          <p className={`mt-2 text-xs leading-5 ${idHintTone}`}>{idHint}</p>
        </label>

        {error ? <p className="mt-4 text-xs leading-5 text-red-600">{error}</p> : null}
      </div>

      {note ? <p className="mt-6 text-center text-xs leading-5 text-ink-faint">{note}</p> : null}

      <StepFoot>
        <button
          type="button"
          onClick={onContinue}
          disabled={!canContinue}
          data-ng-key=""
          className="flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-full bg-black px-6 text-[0.9375rem] font-semibold text-white transition active:scale-[0.98] disabled:opacity-40"
        >
          {saving ? <LoaderCircle size={16} className="animate-spin" /> : null}
          {ctaLabel ?? t.onboarding.continue}
        </button>
      </StepFoot>
    </div>
  );
}
