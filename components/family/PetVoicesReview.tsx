"use client";

import { useEffect, useRef, useState } from "react";

import { getLanguage, LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import { COMPANION_ITEMS, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { sayAsPet } from "@/lib/shop/petSpeech";
import { petVoice, syllables, type PetCall } from "@/lib/shop/petVoices";
import type { ShopItem } from "@/lib/shop/catalog";
import { petCall } from "@/lib/sound/interfaceSounds";
import { stopSpoken } from "@/lib/spokenWords";
import type { LiveCardStage } from "@/lib/yumi3d/liveCard";

import PiecePicture from "./PiecePicture";
import styles from "./PetVoicesReview.module.css";

/* =========================================================
   寵物嗓音試聽 (Chi, 2026-12-11: 先做試聽頁，我逐隻聽)

   Every little one with a voice of its own, before any of it is heard in
   the app: its call, then a word in its pitch and pace, its 3D self over
   its picture bouncing on each syllable. Exactly what the close-up will do
   (lib/shop/petSpeech.ts), so what is approved here is what is heard there.
   ========================================================= */

/** What each call is, in Chi's words for it. */
const CALLS: Record<PetCall, string> = {
  yawn: "打一個往下掉的哈欠",
  copy: "嗶一聲、再學一聲，吐舌頭",
  snore: "小呼嚕，再一聲迷糊的「嗯」",
  clack: "鉗子喀喀兩下，敲一下殼",
  blub: "吐兩個泡泡",
  drift: "一陣往上飄的微光聲",
  squeak: "兩聲很高的吱吱",
  whirr: "翅膀嗡嗡，再一聲啾",
  hug: "軟軟的兩聲「啵」，像抱一下",
  twinkle: "三個小鈴鐺，像燈一盞盞亮",
  slow: "一聲慢慢往上，不趕時間",
  munch: "啃三口葉子",
  puff: "噴一小口熱氣，再一小口",
  cheep: "小雞般啾兩聲，再確認一聲",
  song: "遠方一聲長長的呼喚，和回音",
  bleat: "一聲抖抖的咩",
  leaves: "踩過落葉，再一聲細細的叫",
  bubbles: "一串往上冒的泡泡",
  chatter: "七個快快的音節，像七種語言",
};

/** A word to hear in each language, and a longer one. */
const WORDS: Record<LanguageCode, readonly [string, string]> = {
  "zh-TW": ["蝴蝶", "不可思議"],
  en: ["butterfly", "serendipity"],
  es: ["mariposa", "desafortunadamente"],
  fr: ["papillon", "épanouissement"],
  it: ["farfalla", "meraviglioso"],
  ja: ["ちょうちょ", "思いやり"],
  ko: ["나비", "고맙습니다"],
};

const number = (value: number) => value.toFixed(2).replace(/0$/, "");

export default function PetVoicesReview() {
  const [language, setLanguage] = useState<LanguageCode>("es");
  const [long, setLong] = useState(false);
  const [own, setOwn] = useState("");
  const [speaking, setSpeaking] = useState<string | null>(null);
  const stage = useRef<LiveCardStage | null>(null);

  useEffect(() => () => { stopSpoken(); stage.current?.dispose(); }, []);

  const word = own.trim() || WORDS[language][long ? 1 : 0];
  const lang = getLanguage(language).speechTag;

  /* Its 3D self over its picture for as long as the word takes, made on the
     first tap (three.js is not on this page until then). */
  async function liven(host: HTMLElement | null, id: string, seconds: number) {
    if (!host) return;
    if (!stage.current) {
      const { createLiveCardStage } = await import("@/lib/yumi3d/liveCard");
      stage.current ??= createLiveCardStage();
    }
    void stage.current?.play(host, id, { seconds });
  }

  function hear(item: ShopItem, host: HTMLElement | null, how: "both" | "call" | "again") {
    const voice = petVoice(item.id);
    if (!voice) return;
    stage.current?.stop();
    setSpeaking(item.id);
    if (how === "call") {
      stopSpoken();
      // Heard in the tap; its body moves once it is drawn (a moment, the first time).
      const ms = petCall(voice.call);
      void liven(host, item.id, ms / 1000 + 1.2);
      window.setTimeout(() => stage.current?.speak(voice.bounce), 120);
      window.setTimeout(() => setSpeaking(current => (current === item.id ? null : current)), ms + 200);
      return;
    }
    const seconds = (how === "both" ? 0.8 : 0) + syllables(word) / (4.2 * voice.rate) + 1.6;
    void liven(host, item.id, seconds);
    sayAsPet(item.id, word, lang, {
      call: how === "both",
      onSyllable: strength => stage.current?.speak(strength),
      onEnd: () => setSpeaking(current => (current === item.id ? null : current)),
    });
  }

  // The companions' line holds the locket and the egg too, which have no voice.
  const row = (items: readonly ShopItem[]) => items.filter(item => petVoice(item.id)).map(item => {
    const voice = petVoice(item.id)!;
    return <Card key={item.id} item={item} call={CALLS[voice.call]} voice={voice} speaking={speaking === item.id} onHear={hear} />;
  });

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1>寵物嗓音試聽</h1>
        <p>點一隻：先聽牠的招牌叫聲，再聽牠用自己的音高和語速說字，身體會跟著每個音節彈一下。音高、語速是乘在你自己的語音設定上；iPhone 上的聲音可能和這台電腦不同。</p>
      </header>

      <section className={styles.controls} aria-label="說哪個字">
        <div className={styles.chips} role="radiogroup" aria-label="語言">
          {LANGUAGE_CODES.map(code => (
            <button key={code} type="button" role="radio" aria-checked={code === language} onClick={() => { setLanguage(code); setOwn(""); }}>
              {getLanguage(code).name["traditional-chinese"]}
            </button>
          ))}
        </div>
        <div className={styles.chips} role="radiogroup" aria-label="字的長短">
          <button type="button" role="radio" aria-checked={!long} onClick={() => setLong(false)}>短字 · {WORDS[language][0]}</button>
          <button type="button" role="radio" aria-checked={long} onClick={() => setLong(true)}>長字 · {WORDS[language][1]}</button>
        </div>
        <label className={styles.own}>
          <span>或打一個字</span>
          <input value={own} onChange={event => setOwn(event.target.value)} placeholder={WORDS[language][long ? 1 : 0]} lang={language} />
        </label>
      </section>

      <h2 className={styles.group}>十二隻夥伴</h2>
      <div className={styles.grid}>{row(COMPANION_ITEMS)}</div>
      <h2 className={styles.group}>七隻孵化寵物（叫聲和牠在蛋裡時一樣）</h2>
      <div className={styles.grid}>{row(HATCHLING_ITEMS)}</div>
    </main>
  );
}

function Card({ item, call, voice, speaking, onHear }: {
  item: ShopItem;
  call: string;
  voice: NonNullable<ReturnType<typeof petVoice>>;
  speaking: boolean;
  onHear: (item: ShopItem, host: HTMLElement | null, how: "both" | "call" | "again") => void;
}) {
  const host = useRef<HTMLSpanElement>(null);
  return (
    <article className={styles.card} data-speaking={speaking ? "true" : undefined} data-pet={item.id}>
      <button type="button" className={styles.picture} aria-label={`${item.names["traditional-chinese"]}：叫聲＋說字`} onClick={() => onHear(item, host.current, "both")}>
        <span ref={host} className={styles.thumb} data-card-picture=""><PiecePicture id={item.id} /></span>
      </button>
      <h3>{item.names["traditional-chinese"]}</h3>
      <p className={styles.call}>{call}</p>
      <p className={styles.numbers}>音高 {number(voice.pitch)} · 語速 ×{number(voice.rate)} · 音量 {number(voice.volume)} · 彈動 {number(voice.bounce)}</p>
      <div className={styles.keys}>
        <button type="button" onClick={() => onHear(item, host.current, "both")}>叫聲＋說字</button>
        <button type="button" onClick={() => onHear(item, host.current, "call")}>只聽叫聲</button>
        <button type="button" onClick={() => onHear(item, host.current, "again")}>重聽（不叫）</button>
      </div>
    </article>
  );
}
