import type { InterfaceLanguage } from "@/lib/appPreferences";

type Copy = { pause: string; resume: string; gather: string };
export const floatingCopy: Record<InterfaceLanguage, Copy> = {
  english: { pause: "Pause floating capsules", resume: "Resume floating capsules", gather: "Gather and scatter capsules" },
  "traditional-chinese": { pause: "暫停漂浮膠囊", resume: "繼續漂浮膠囊", gather: "聚集並散開膠囊" },
  spanish: { pause: "Pausar cápsulas", resume: "Reanudar cápsulas", gather: "Reunir y dispersar cápsulas" },
  french: { pause: "Suspendre les capsules", resume: "Animer les capsules", gather: "Rassembler et disperser les capsules" },
  italian: { pause: "Ferma le capsule", resume: "Anima le capsule", gather: "Riunisci e spargi le capsule" },
  japanese: { pause: "浮かぶカプセルを止める", resume: "浮かぶカプセルを動かす", gather: "カプセルを集める・散らす" },
  korean: { pause: "떠다니는 캡슐 멈추기", resume: "떠다니는 캡슐 다시 움직이기", gather: "캡슐 모으기와 흩뜨리기" },
};
