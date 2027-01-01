import { spawn, type ChildProcess } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { chainDatabase } from "../helpers/chainDatabase.ts";

import { SERVICE_KEY, openBase } from "./base.ts";
import { openBrowser, sleep } from "./browser.ts";
import { FLOWS, type Place } from "./flows.ts";
import { lookAtRest, pressable, readable } from "./look.ts";
import { GOES_TO, openings, type Opening } from "./pages.ts";
import { BEGINNERS, LANGUAGES, LOOKS, NEWCOMERS, OWNER, READERS, oneOf, writeReaders, type Language } from "./readers.ts";
import { APP, APP_PORT, BASE, BASE_PORT, blanked, cookiesOf, visit, type Browser, type Visit } from "./visit.ts";

/* =========================================================
   Every page, opened (Chi, 2026-12-29: 自動走查所有頁面)

     npm run walk                    builds the app, opens every page and does
                                     what a reader does (flows.ts)
     … -- --built                    with the build that is already there
     … -- --only='/review|message'   only the pages whose address matches, and
                                     the flows whose name does
     … -- --languages                every page in all seven languages
     … -- --pictures                 keeps a picture of every page (.walk/)
     … -- --stay                     opens nothing: leaves the app up, with a
                                     way in for each reader, to look oneself
     … -- --3d                       draws in 3D, where there is a graphics card
                                     (a flow that says `solid` is always in 3D,
                                     drawn by the processor where there is none)

   The tests hold the parts; this holds the whole: the production build, over
   a database made from the migrations, opened in a real Chrome by readers who
   do not exist. A page fails when it goes somewhere else, says an error, asks
   for something that is not there, is wider than a phone, cuts its own words,
   has a key nobody can press or a colour nobody can read.

   Nothing real is touched and nothing leaves the machine. The settings in
   .env files are blanked, so a walk on a developer's machine never reaches
   the live database or spends anybody's AI.
   ========================================================= */

const { values: asked } = parseArgs({ options: {
  built: { type: "boolean", default: false }, languages: { type: "boolean", default: false }, pictures: { type: "boolean", default: false },
  stay: { type: "boolean", default: false }, "3d": { type: "boolean", default: false },
  only: { type: "string" }, lanes: { type: "string", default: "2" },
} });

const PICTURES = join(process.cwd(), ".walk");

const settings: NodeJS.ProcessEnv = {
  ...process.env,
  ...blanked,
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SUPABASE_URL: BASE,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "walk-publishable-key",
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
  NEWS_OWNER_USER_ID: OWNER.id,
};

const started: ChildProcess[] = [];
const NEXT = join(process.cwd(), "node_modules/next/dist/bin/next");

async function build() {
  const steps = [["scripts/copy-mediapipe-wasm.mjs"], [NEXT, "build"]];
  for (const step of steps) {
    const work = spawn(process.execPath, step, { env: settings, stdio: ["ignore", "inherit", "inherit"] });
    const code = await new Promise((done) => work.once("exit", done));
    if (code !== 0) throw new Error("The app does not build.");
  }
}

async function start() {
  const server = spawn(process.execPath, [NEXT, "start", "-p", String(APP_PORT), "-H", "localhost"], { env: settings, stdio: ["ignore", "pipe", "pipe"] });
  started.push(server);
  const said: string[] = [];
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => said.push(String(chunk)));
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${APP}/api/version`).then((answer) => answer.ok, () => false)) return said;
    if (server.exitCode !== null) break;
    await sleep(250);
  }
  throw new Error(`The app did not start: ${said.join("").slice(-800)}`);
}

/** http://localhost:54377/as/ja?look=yumi-cosmic&to=/review: signed in as that language's reader, on that page. */
function wayIn(url: URL, response: ServerResponse): boolean {
  const [, as, name] = url.pathname.split("/");
  if (as !== "as") return false;
  const look = LOOKS.find((each) => each === url.searchParams.get("look")) ?? "standard";
  const who = name === "beginner" ? oneOf(BEGINNERS, "zh-TW", look) : name === "newcomer" ? oneOf(NEWCOMERS, "zh-TW", look) : oneOf(READERS, name as Language, look);
  if (!who) return false;
  const cookies = cookiesOf(who, who.language, look).map(([key, value]) => `${key}=${value}; Path=/`);
  response.writeHead(302, { "set-cookie": cookies, location: `${APP}${url.searchParams.get("to") ?? "/home"}` }).end();
  return true;
}

const AXE = readFileSync(join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8");

async function walkTo(browser: Browser, { path, follow, page, who, language, look }: Opening, name: string) {
  const wrong: string[] = [];
  let tab: Visit | null = null;
  try {
    tab = await visit(browser, who, { language, look }, path);
    let there = path.replace(/\?.*/, "");
    if (follow) {
      const next = await tab.run((start) => document.querySelector<HTMLAnchorElement>(`a[href^="${start}"]`)?.getAttribute("href") ?? null, follow);
      if (!next) return [`nothing on it leads to ${follow}…`];
      await tab.open(APP + next);
      there = next;
    }
    const at = await tab.run(() => location.pathname);
    if (GOES_TO[page] ? !GOES_TO[page].test(at) : at !== there) wrong.push(`it goes to ${at}`);
    wrong.push(...await tab.run(lookAtRest));
    const picture = await tab.picture();
    wrong.push(...await tab.run(pressable, 60));
    await tab.send("Runtime.evaluate", { expression: `${AXE};0` });
    wrong.push(...await tab.run(readable));
    wrong.push(...new Set(tab.heard));
    if (asked.pictures || wrong.length) writeFileSync(join(PICTURES, `${name}.jpg`), picture);
  } catch (error) {
    wrong.push(`the walk could not go on: ${(error as Error).message.slice(0, 200)}`);
  } finally {
    await tab?.close().catch(() => {});
  }
  return wrong;
}

const title = ({ page, language, look }: Opening) => `${page} · ${language} · ${look === "standard" ? "Standard" : "Cosmic"}`;
/** /home is "home", and the landing at /[home], one address a language, "each-home". */
const fileName = ({ page, language, look }: Opening) =>
  `${page.replaceAll("[", "each-").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "landing"}-${language}-${look === "standard" ? "s" : "c"}`;

async function main() {
  const from = Date.now();
  const since = () => `${Math.round((Date.now() - from) / 1000)}s`;
  if (!asked.built) await build();
  rmSync(PICTURES, { recursive: true, force: true });
  mkdirSync(PICTURES, { recursive: true });

  const db = await chainDatabase();
  await writeReaders(db, BASE);
  const base = await openBase(db, BASE_PORT, asked.stay ? wayIn : undefined);
  const server = await start();
  console.log(`${since()} the app is up at ${APP}`);
  if (asked.stay) {
    console.log(`Come in with http://localhost:${BASE_PORT}/as/<${LANGUAGES.join("|")}|beginner|newcomer>?look=<${LOOKS.join("|")}>&to=/home`);
    await new Promise(() => {});
  }
  const graphics = asked["3d"] ? "card" : "none";
  const browser = await openBrowser({ graphics });
  let aComputer: Browser | undefined, inTheRound: Browser | undefined;

  const wanted = (name: string) => !asked.only || new RegExp(asked.only).test(name);
  const all = openings(asked.languages).filter(({ page }) => wanted(page));
  const queue = [...all];
  const doubtful: [Opening, string[]][] = [];
  await Promise.all(Array.from({ length: Number(asked.lanes) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const wrong = await walkTo(browser, next, fileName(next));
      if (wrong.length) doubtful.push([next, wrong]);
    }
  }));

  /* Once more, alone: a busy machine's hiccup is not a broken page, and a
     check that cries wolf would soon be ignored. */
  const broken: [Opening, string[]][] = [];
  for (const [next, before] of doubtful) {
    const wrong = await walkTo(browser, next, fileName(next));
    if (wrong.length) broken.push([next, wrong]);
    else console.log(`  once only: ${title(next)}\n${before.map((each) => `    ${each}`).join("\n")}`);
  }

  const flows = FLOWS.filter(({ name }) => wanted(name));
  const failed: [string, string[]][] = [];
  for (const [i, { name, play }] of flows.entries()) {
    const tabs: Visit[] = [];
    const comeIn: Place["visit"] = async (who, path, { computer = false, solid = false, ...manner } = {}) => {
      const from = solid && graphics === "none" ? (inTheRound ??= await openBrowser({ graphics: "soft" }))
        : computer ? (aComputer ??= await openBrowser({ graphics, phone: false })) : browser;
      const tab = await visit(from, who, who, path, from === inTheRound ? { density: 1, ...manner } : manner);
      tabs.push(tab);
      return tab;
    };
    const wrong = await play({ db, visit: comeIn }).catch((error: Error) => [`it could not go on: ${error.message.slice(0, 200)}`]);
    for (const tab of tabs) {
      wrong.push(...new Set(tab.heard));
      if (asked.pictures || wrong.length) writeFileSync(join(PICTURES, `flow-${i + 1}.jpg`), await tab.picture());
      await tab.close().catch(() => {});
    }
    if (wrong.length) failed.push([`${name} (flow-${i + 1})`, wrong]);
  }

  const wrongs = [...broken.map(([next, wrong]) => [title(next), wrong] as const), ...failed];
  const report = [
    `${all.length} openings of ${new Set(all.map(({ page }) => page)).size} pages and ${flows.length} things done, in ${since()}: ${wrongs.length ? `${wrongs.length} with something wrong` : "all good"}`,
    ...wrongs.map(([name, wrong]) => `\n✗ ${name}\n${wrong.map((each) => `    ${each}`).join("\n")}`),
    ...(base.unknown.size ? [`\n✗ asked for what the database does not have:\n${[...base.unknown].map((each) => `    ${each}`).join("\n")}`] : []),
  ].join("\n");
  console.log(report);
  if (wrongs.length && base.refused.length) console.log(`\nWhat the database refused:\n    ${[...new Set(base.refused)].join("\n    ")}`);
  if (wrongs.length) console.log(`\nWhat the server said:\n${server.join("").split("\n").slice(-40).join("\n")}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Every page, opened\n\n\`\`\`\n${report}\n\`\`\`\n`);

  base.close();
  return wrongs.length || base.unknown.size ? 1 : 0;
}

const stop = (code: number) => {
  for (const each of started) each.kill("SIGKILL");
  process.exit(code);
};
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => stop(130));
main().then(stop, (error) => {
  console.error(error);
  stop(1);
});
