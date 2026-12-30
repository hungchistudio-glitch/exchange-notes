import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { arrived } from "./look.ts";

/* =========================================================
   A real Chrome, driven over its own protocol

   The machine's Chrome (GitHub's runners carry one), so there is nothing to
   download. Its profile is made for the walk and thrown away after it.
   ========================================================= */

export const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const CHROMES = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const COMPUTER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";

/** 3D not at all, worked out by the processor (slowly, anywhere), or drawn by the graphics card there is. */
export type Graphics = "none" | "soft" | "card";

type Params = Record<string, unknown>;
type Heard = { method: string; params: Params };

export type Tab = Awaited<ReturnType<Awaited<ReturnType<typeof openBrowser>>["tab"]>>;

/** An iPhone's browser, or a computer's. */
export async function openBrowser({ graphics = "none" as Graphics, phone = true } = {}) {
  const path = CHROMES.find((each) => each && existsSync(each));
  if (!path) throw new Error("No Chrome here. Say where one is with CHROME=/path/to/chrome.");
  const profile = mkdtempSync(join(tmpdir(), "walk-chrome-"));
  const drawing = {
    none: ["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"],
    soft: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    card: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])],
  }[graphics];
  /* By its own name ("HeadlessChrome") it is a crawler, and gets a crawler's
     pages. Said here for the whole browser: told to one tab, the app's worker
     would not know, and it asks for every page from the second opening on. */
  const chrome = spawn(path, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `--user-agent=${phone ? IPHONE : COMPUTER}`, "--no-first-run", "--no-default-browser-check", ...drawing,
    "--hide-scrollbars", "--mute-audio", "--disable-extensions", "--disable-background-networking", ...(process.env.CI ? ["--no-sandbox"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  // However this ends, Chrome ends with it.
  const close = () => {
    chrome.kill("SIGKILL");
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  process.once("exit", close);
  const address = await new Promise<string>((found, failed) => {
    let said = "";
    chrome.stderr.on("data", (chunk) => {
      said += chunk;
      const match = /ws:\/\/[^/]+/.exec(said);
      if (match) found(match[0].replace("ws:", "http:"));
    });
    chrome.once("exit", () => failed(new Error(`Chrome did not start: ${said.slice(-400)}`)));
    setTimeout(() => failed(new Error("Chrome did not start in 30 seconds.")), 30_000).unref();
  });

  /** One tab, in a store of its own: nobody else's cookies, storage or worker. */
  async function tab({ width = phone ? 390 : 1280, height = phone ? 664 : 800 } = {}) {
    const control = await connect((await (await fetch(`${address}/json/version`)).json()).webSocketDebuggerUrl);
    const { browserContextId } = await control.send("Target.createBrowserContext") as { browserContextId: string };
    const { targetId } = await control.send("Target.createTarget", { url: "about:blank", browserContextId }) as { targetId: string };
    const page = await connect(`${address.replace("http:", "ws:")}/devtools/page/${targetId}`);
    for (const domain of ["Page", "Runtime", "Network"]) await page.send(`${domain}.enable`);
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: phone });
    /* Nothing leaves the machine: whatever asks for another address fails there. */
    await page.send("Network.setBlockedURLs", { urls: ["https://*", "wss://*"] });

    /* What the page is waiting for, since when. Of a worker's own script, and
       of what is sent with `keepalive`, Chrome never says that it has come:
       after four seconds nobody is waiting for it. */
    const asking = new Map<string, number>();
    let quietSince = Date.now();
    page.on("Network.requestWillBeSent", ({ requestId, type }) => { if (type !== "WebSocket" && type !== "EventSource") asking.set(String(requestId), Date.now()); });
    for (const end of ["Network.loadingFinished", "Network.loadingFailed"]) page.on(end, ({ requestId }) => { if (asking.delete(String(requestId))) quietSince = Date.now(); });
    const waiting = () => [...asking.values()].some((since) => Date.now() - since < 4000);

    /** Runs a function of ours in the page and brings back what it says. */
    async function run<A extends unknown[], R>(work: (...args: A) => R | Promise<R>, ...args: A): Promise<R> {
      const { result, exceptionDetails } = await page.send("Runtime.evaluate", {
        expression: `(${work.toString()})(${args.map((arg) => JSON.stringify(arg) ?? "undefined").join(", ")})`, awaitPromise: true, returnByValue: true, userGesture: true,
      }) as { result: { value: R }; exceptionDetails?: { exception?: { description?: string }; text: string } };
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    }

    return {
      send: page.send,
      on: page.on,
      run,
      async open(url: string) {
        asking.clear();
        const { errorText } = await page.send("Page.navigate", { url }) as { errorText?: string };
        if (errorText) throw new Error(`${url} did not open: ${errorText}`);
        await this.settled();
      },
      /** Until the page has asked for nothing for a moment, and has come in. */
      async settled({ least = 1000, quiet = 600, most = 15_000 } = {}) {
        const from = Date.now();
        quietSince = from;
        while (Date.now() - from < most) {
          await sleep(100);
          if (Date.now() - from >= least && !waiting() && Date.now() - quietSince >= quiet && await run(arrived)) return;
        }
      },
      /** A finger, down and up. */
      async tap(x: number, y: number) {
        for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      },
      async type(text: string) { await page.send("Input.insertText", { text }); },
      async key(key: string, code: number) {
        for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key, code: key, windowsVirtualKeyCode: code, ...(type === "keyDown" && key === "Enter" ? { text: "\r" } : {}) });
      },
      async picture(): Promise<Buffer> {
        const { data } = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 70 }) as { data: string };
        return Buffer.from(data, "base64");
      },
      async close() {
        await control.send("Target.disposeBrowserContext", { browserContextId }).catch(() => {});
        page.close();
        control.close();
      },
    };
  }

  return { tab, close };
}

async function connect(url: string) {
  const socket = new WebSocket(url);
  await new Promise((ready, failed) => { socket.onopen = ready; socket.onerror = () => failed(new Error(`Chrome does not answer at ${url}`)); });
  let last = 0;
  const waiting = new Map<number, { done: (value: unknown) => void; failed: (error: Error) => void }>();
  const hearing: { method: string; heard: (params: Params) => void }[] = [];
  socket.onmessage = ({ data }) => {
    const said = JSON.parse(String(data)) as Heard & { id?: number; result?: unknown; error?: { message: string } };
    if (said.id === undefined) return hearing.forEach(({ method, heard }) => { if (method === said.method) heard(said.params); });
    const asked = waiting.get(said.id);
    waiting.delete(said.id);
    if (said.error) asked?.failed(new Error(said.error.message));
    else asked?.done(said.result);
  };
  socket.onclose = () => waiting.forEach(({ failed }) => failed(new Error("The tab is gone.")));
  return {
    send: (method: string, params: Params = {}) => new Promise<unknown>((done, failed) => {
      const id = ++last;
      waiting.set(id, { done, failed });
      socket.send(JSON.stringify({ id, method, params }));
    }),
    on: (method: string, heard: (params: Params) => void) => void hearing.push({ method, heard }),
    close: () => socket.close(),
  };
}
