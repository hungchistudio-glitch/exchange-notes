/* What time it is for a reader, and whether they asked for quiet then: the
   reminders' (app/api/cron/yumi-reminders) and the owner's notice's
   (lib/owner/watch.ts). */

const DEFAULT_TIME_ZONE =
  "America/New_York";

export type LocalSnapshot = {
  date: string;
  minutes: number;
};

export type QuietHours = {
  quiet_hours_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
};

export function validTimeZone(
  value: string | null | undefined,
): string {
  if (!value) {
    return DEFAULT_TIME_ZONE;
  }

  try {
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: value,
      },
    ).format(new Date());

    return value;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

export function getLocalSnapshot(
  date: Date,
  timeZone: string,
): LocalSnapshot {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      },
    ).formatToParts(date);

  const values = new Map(
    parts.map((part) => [
      part.type,
      part.value,
    ]),
  );

  const year =
    values.get("year") ?? "1970";

  const month =
    values.get("month") ?? "01";

  const day =
    values.get("day") ?? "01";

  const hour = Number(
    values.get("hour") ?? "0",
  );

  const minute = Number(
    values.get("minute") ?? "0",
  );

  return {
    date: `${year}-${month}-${day}`,
    minutes: hour * 60 + minute,
  };
}

export function localDateForTimestamp(
  value: string | null,
  timeZone: string,
): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return getLocalSnapshot(
    date,
    timeZone,
  ).date;
}

function parseClockMinutes(
  value: string | null,
): number | null {
  if (!value) {
    return null;
  }

  const match = value.match(
    /^(\d{1,2}):(\d{2})/,
  );

  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return hour * 60 + minute;
}

export function isQuietTime(
  preferences: QuietHours,
  localMinutes: number,
): boolean {
  if (!preferences.quiet_hours_enabled) {
    return false;
  }

  const start = parseClockMinutes(
    preferences.quiet_hours_start,
  );

  const end = parseClockMinutes(
    preferences.quiet_hours_end,
  );

  if (
    start === null ||
    end === null ||
    start === end
  ) {
    return false;
  }

  if (start < end) {
    return (
      localMinutes >= start &&
      localMinutes < end
    );
  }

  return (
    localMinutes >= start ||
    localMinutes < end
  );
}
