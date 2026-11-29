import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forgetDevicePreferenceReads } from "@/contexts/DevicePreferencesContext";
import useInterfaceLanguage from "@/hooks/preferences/useInterfaceLanguage";
import useAppFontSize from "@/hooks/preferences/useAppFontSize";
import { INTERFACE_LANGUAGE_COOKIE, setInterfaceLanguage } from "@/lib/appPreferences";

/*
 * The device's preferences are read once a task (2026-11-29): every
 * useTranslation asked for the interface language on every render, and each
 * ask read document.cookie, which a signed-in page makes long. On the
 * library the cookie's getter filled 90–140 ms of a long task on a phone
 * slowed four times.
 */

const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
let reads = 0;

beforeEach(() => {
  reads = 0;
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get() {
      reads += 1;
      return descriptor.get!.call(document);
    },
    set(value: string) {
      descriptor.set!.call(document, value);
    },
  });
  document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=english; path=/`;
  forgetDevicePreferenceReads();
});

afterEach(() => {
  delete (document as unknown as { cookie?: string }).cookie;
  document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=; path=/; max-age=0`;
  window.localStorage.clear();
});

function Language({ n }: { n: number }) {
  const language = useInterfaceLanguage();
  const size = useAppFontSize();
  return <span data-testid={`l${n}`}>{language}:{size}</span>;
}

describe("the device's preferences, read once a task", () => {
  it("reads the cookie once for many components in one render", () => {
    reads = 0;
    render(<>{Array.from({ length: 50 }, (_, n) => <Language key={n} n={n} />)}</>);
    expect(screen.getByTestId("l49").textContent).toBe("english:medium");
    // One read for the language and one for the size, not one per component and check.
    expect(reads).toBeLessThanOrEqual(4);
  });

  it("sees the app's own change in the same task", () => {
    render(<Language n={0} />);
    act(() => setInterfaceLanguage("french"));
    expect(screen.getByTestId("l0").textContent).toBe("french:medium");
  });

  it("reads the device again in the next task", async () => {
    render(<Language n={0} />);
    await Promise.resolve();
    document.cookie = `${INTERFACE_LANGUAGE_COOKIE}=italian; path=/`;
    const { getByTestId } = render(<Language n={1} />);
    expect(getByTestId("l1").textContent).toBe("italian:medium");
  });
});
