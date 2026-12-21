import type { InterfaceLanguage } from "@/lib/appPreferences";

/** The words of the two error screens, written out because neither may depend on a dictionary having loaded (app/error.tsx). */
export const ROUTE_ERROR_COPY: Record<
  InterfaceLanguage,
  { title: string; body: string; retry: string }
> = {
  english: {
    title: "Something went wrong",
    body: "This is usually temporary, and you are still signed in. Try again.",
    retry: "Try again",
  },
  "traditional-chinese": {
    title: "出了一點問題",
    body: "這通常是暫時的，你仍然是登入狀態。請再試一次。",
    retry: "再試一次",
  },
  spanish: {
    title: "Algo salió mal",
    body: "Suele ser temporal y tu sesión sigue iniciada. Vuelve a intentarlo.",
    retry: "Reintentar",
  },
  french: {
    title: "Un problème est survenu",
    body: "C’est généralement temporaire et votre session est toujours ouverte. Réessayez.",
    retry: "Réessayer",
  },
  italian: {
    title: "Qualcosa è andato storto",
    body: "Di solito è temporaneo e la tua sessione è ancora attiva. Riprova.",
    retry: "Riprova",
  },
  japanese: {
    title: "問題が発生しました",
    body: "たいていは一時的なもので、サインインしたままです。もう一度お試しください。",
    retry: "もう一度試す",
  },
  korean: {
    title: "문제가 생겼어요",
    body: "대개 일시적인 문제이고, 로그인 상태는 그대로예요. 다시 시도해 주세요.",
    retry: "다시 시도",
  },
};
