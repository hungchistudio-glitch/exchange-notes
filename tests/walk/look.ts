/* =========================================================
   What is looked at on every page

   These run inside the page, so each is whole in itself: nothing from this
   file's scope but its own arguments. They say what is wrong in words a
   person can find on the screen, and an empty list is a good page.
   ========================================================= */

/** Has the page come in? What plays once is over, and the wind has let go of the news. */
export function arrived() {
  const playing = document.getAnimations().some(({ playState, timeline, effect }) => playState === "running" && timeline instanceof DocumentTimeline && effect?.getComputedTiming().endTime !== Infinity);
  const blowing = [...document.querySelectorAll("[data-wind-content]")].some((each) => getComputedStyle(each).clipPath !== "none");
  return !playing && !blowing;
}

/** Words off the screen's edge or cut by their own box, and keys on the title. At rest, before anything is touched. */
export function lookAtRest() {
  const [wide, wrong] = [window.innerWidth, [] as string[]];
  const seen = (element: Element) => {
    const box = element.getBoundingClientRect();
    return box.width > 3 && box.height > 3 && element.checkVisibility({ visibilityProperty: true }) && Number(getComputedStyle(element).opacity) > 0.05 && !element.closest("[aria-hidden=true], [inert], .sr-only");
  };
  const said = (text: string) => `“${text.replace(/\s+/g, " ").trim().slice(0, 40)}”`;

  const sideways = document.scrollingElement!.scrollWidth - wide;
  if (sideways > 1) wrong.push(`the page is ${sideways}px wider than the screen`);
  if (document.body.innerText.trim().length < 12) wrong.push("the page is empty");

  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (words.nextNode()) {
    const node = words.currentNode;
    const owner = node.parentElement;
    if (!node.textContent?.trim() || !owner || !seen(owner) || owner.closest("script, style, noscript, svg")) continue;
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter((box) => box.width > 1);
    if (!boxes.length) continue;
    const [left, right] = [Math.min(...boxes.map((box) => box.left)), Math.max(...boxes.map((box) => box.right))];
    // The nearest thing that would cut it: a row that scrolls sideways may; so may one line that ends in "…".
    let holder: Element | null = owner;
    let style = getComputedStyle(holder);
    while (holder && style.overflowX === "visible" && style.position !== "fixed") {
      holder = holder.parentElement;
      if (holder) style = getComputedStyle(holder);
    }
    const cuts = holder && holder !== document.body && holder !== document.documentElement && style.overflowX !== "visible";
    if (cuts && holder!.getBoundingClientRect().width < 3) continue; // Only for a screen reader.
    if (cuts && (/auto|scroll/.test(style.overflowX) || style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none")) continue;
    const box = cuts ? holder!.getBoundingClientRect() : { left: 0, right: wide };
    if (right > box.right + 2 || left < box.left - 2) wrong.push(`${said(node.textContent)} is cut ${cuts ? "by its own box" : "by the edge of the screen"}`);
  }

  const title = [...document.querySelectorAll("h1")].find(seen);
  const keys = [...document.querySelectorAll("button, a[href], [role=button]")].filter(seen);
  /* What shows of a key, not where it would stand. A conversation opens at its
     newest message, and the older ones' keys have gone by behind the title,
     out of sight. Which of them is there goes by the hour ("Today" stands
     between two of them) and by how far the list has come: all good on the
     pull request, an alarm on main ten minutes later (2026-12-30). What holds
     the title too cuts nothing: in there the two move together. */
  const showing = (key: Element) => {
    const { left, top, right, bottom } = key.getBoundingClientRect();
    const box = { left, top, right, bottom };
    for (let inner: Element | null = key; inner; ) {
      const { position } = getComputedStyle(inner);
      const holder: Element | null = position === "fixed" ? null : position === "absolute" ? (inner as HTMLElement).offsetParent : inner.parentElement;
      if (!holder || holder.contains(title!)) break;
      const [{ overflowX, overflowY }, edge] = [getComputedStyle(holder), holder.getBoundingClientRect()];
      if (overflowX !== "visible") Object.assign(box, { left: Math.max(box.left, edge.left), right: Math.min(box.right, edge.right) });
      if (overflowY !== "visible") Object.assign(box, { top: Math.max(box.top, edge.top), bottom: Math.min(box.bottom, edge.bottom) });
      inner = holder;
    }
    return box;
  };
  if (title) {
    range.selectNodeContents(title);
    for (const letters of range.getClientRects()) for (const key of keys) {
      const box = showing(key);
      if (key.contains(title) || title.contains(key)) continue;
      // A row that is one large key, its title inside it.
      if (box.left <= letters.left && box.right >= letters.right && box.top <= letters.top && box.bottom >= letters.bottom) continue;
      const over = Math.min(letters.right, box.right) - Math.max(letters.left, box.left);
      const down = Math.min(letters.bottom, box.bottom) - Math.max(letters.top, box.top);
      if (over > 2 && down > 4) wrong.push(`the key ${said(key.getAttribute("aria-label") ?? key.textContent ?? "")} lies on the title ${said(title.textContent ?? "")}`);
    }
  }
  return [...new Set(wrong)];
}

/** Every key, brought into view: is it the one under the finger, or does something lie over it? */
export async function pressable(most: number) {
  const wrong: string[] = [];
  const named = (element: Element) => `“${(element.getAttribute("aria-label") ?? (element as HTMLElement).innerText ?? element.tagName).replace(/\s+/g, " ").trim().slice(0, 40)}”`;
  const KEYS = "button, a[href], input:not([type=hidden]), textarea, select, [role=button], [role=tab], [role=switch]";
  const keys = [...document.querySelectorAll<HTMLElement>(KEYS)].filter((key) => {
    const [style, box] = [getComputedStyle(key), key.getBoundingClientRect()];
    // checkVisibility: what a closed <details> holds has a box too.
    return box.width > 3 && box.height > 3 && key.checkVisibility({ visibilityProperty: true }) && style.pointerEvents !== "none" && Number(style.opacity) > 0.05
      && !(key as HTMLButtonElement).disabled && !key.closest("[inert], [aria-hidden=true], .sr-only");
  });
  /* A tool that takes the whole screen (the camera) lies over the dock, whose
     keys are nobody's until it is put away. */
  const behindAll = (key: Element, over: Element | null) => {
    for (let layer = over; layer; layer = layer.parentElement) {
      const box = layer.getBoundingClientRect();
      if (getComputedStyle(layer).position === "fixed" && box.width >= innerWidth && box.height >= innerHeight) return !layer.contains(key);
    }
    return false;
  };
  for (const key of keys.slice(0, most)) {
    key.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    // What floats by her goes when the page has carried her off, and is back with her.
    if (!key.checkVisibility({ visibilityProperty: true })) {
      for (const each of document.querySelectorAll("*")) if (each.scrollTop) each.scrollTo({ top: 0, behavior: "instant" });
      await new Promise((next) => setTimeout(next, 400));
    }
    /* Twice: some keys come to rest a moment after the page has moved under
       them, and a skip link stands off the screen until it has the focus. */
    for (let ask = 0; ask < 2; ask++) {
      if (ask) key.focus({ preventScroll: true });
      // A tab that Chrome takes for hidden draws no frame: not waited for past a moment.
      await new Promise((next) => { for (const later of [requestAnimationFrame, (then: () => void) => setTimeout(then, 250)]) later(() => setTimeout(next, ask * 350)); });
      const box = key.getClientRects()[0];
      if (!box) break;
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const under = document.elementFromPoint(x, y);
      const label = under?.closest("label");
      const free = !!under && (key.contains(under) || under.contains(key) && !under.matches("body, html, main") || !!label && (label.contains(key) || label.control === key));
      if (free || behindAll(key, under)) break;
      if (ask) wrong.push(x < 0 || x > innerWidth || y < 0 || y > innerHeight ? `the key ${named(key)} cannot be brought onto the screen` : `the key ${named(key)} is under ${under ? named(under).slice(0, 30) + ` (${under.tagName.toLowerCase()}.${String(under.getAttribute("class") ?? "").split(" ")[0]})` : "nothing"}`);
    }
  }
  (document.activeElement as HTMLElement | null)?.blur();
  window.scrollTo(0, 0);
  return [...new Set(wrong)];
}

/**
 * These keys just where they stand, nothing scrolled: is each whole on the
 * screen, with nothing over it? Of a card that is one large key, its middle.
 */
export function atHand(selector: string) {
  const keys = [...document.querySelectorAll<HTMLElement>(selector)].filter((key) => key.checkVisibility({ visibilityProperty: true }));
  if (!keys.length) return [`there is no ${selector}`];
  return keys.flatMap((key) => {
    const box = key.getBoundingClientRect();
    const name = `the key “${(key.getAttribute("aria-label") ?? key.innerText).replace(/\s+/g, " ").trim().slice(0, 40)}”`;
    const [top, bottom] = box.height > 120 ? [box.top + box.height / 2, box.top + box.height / 2] : [box.top, box.bottom];
    if (top < 0 || box.left < 0 || bottom > innerHeight || box.right > innerWidth) return [`${name} stands at ${Math.round(box.top)} to ${Math.round(box.bottom)} on a screen of ${innerHeight}`];
    const under = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return under && (key.contains(under) || under.contains(key)) ? [] : [`${name} is under ${under ? `${under.tagName.toLowerCase()}.${String(under.getAttribute("class") ?? "").split(" ")[0]}` : "nothing"}`];
  });
}

type Finding = { id: string; impact: string; nodes: { target: string[]; any: { message: string }[]; all: { message: string }[]; none: { message: string }[] }[] };

/** What a screen reader, or anyone in the sun, would stumble on. The page already holds axe. */
export async function readable() {
  const axe = (window as unknown as { axe: { run: (root: Document, options: object) => Promise<{ violations: Finding[] }> } }).axe;
  /* Not asked: that a key's spoken name holds every word written on it. Ours
     say what the key does with them ("Listen: farmacia"; "Open the chat with
     Mia") and leave out what is only shown, a date or a count. */
  const look = async () => {
    const { violations } = await axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, rules: { "label-content-name-mismatch": { enabled: false } } });
    return violations.filter(({ impact }) => impact === "critical" || impact === "serious").flatMap(({ id, nodes }) => nodes
      .map(({ target, any, all, none }) => ({ target, says: [...any, ...all, ...none][0]?.message ?? "" }))
      // Halfway under a foot that the page passes beneath: `pressable` brings each out from under it.
      .filter(({ says }) => !(id === "target-size" && says.includes("partially obscured")))
      .slice(0, 3).map(({ target, says }) => `${id}: ${target.join(" ").slice(-90)}, ${says.slice(0, 160)}`));
  };
  const wrong = await look();
  if (!wrong.length) return wrong;

  /* Words on their way in or out are pale for a moment: the quick sort's first
     card shows its two stamps by itself, and half the time one was measured as
     it faded (2027-01-01). So what was found is looked at once more when
     nothing with an end is moving; what is wrong at rest is still there. */
  const moving = () => document.getAnimations().some((each) => {
    const end = each.effect?.getComputedTiming().endTime;
    return each.playState === "running" && typeof end === "number" && Number.isFinite(end);
  });
  for (const from = Date.now(); moving() && Date.now() - from < 5_000;) await new Promise((next) => setTimeout(next, 100));
  return look();
}
