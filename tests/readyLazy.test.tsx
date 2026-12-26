import { act, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";

import { readyLazy } from "@/lib/readyLazy";

const Film = () => <p>film</p>;

describe("a lazy part fetched ahead (lib/readyLazy.ts)", () => {
  it("is drawn in the same commit, with no fallback, once its code is here", async () => {
    const from = vi.fn(async () => ({ default: Film }));
    const { Part, load } = readyLazy(from);
    await load();
    render(<Suspense fallback={<p>waiting</p>}><Part /></Suspense>);
    expect(screen.getByText("film")).toBeTruthy();
    expect(screen.queryByText("waiting")).toBeNull();
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("fetches its own when nobody did", async () => {
    const { Part } = readyLazy(async () => ({ default: Film }));
    await act(async () => { render(<Suspense fallback={<p>waiting</p>}><Part /></Suspense>); });
    expect(await screen.findByText("film")).toBeTruthy();
  });
});
