import type { YumiOutfit } from "@/lib/shop/catalog";

/* =========================================================
   What a home will want for what she wears, sent for at once

   Chi, 2026-12-19: 程式一次載完. A home used to fetch its code in turns:
   her scene's code when it mounted, the souls of what she wears once she was
   dressed (scene.ts asks for them only then), what two friends do together
   after that, and the little ones' notes, close-up and egg
   (components/family/HomeFamily) once her first frame was drawn. Each turn
   waited on the one before it, a round trip apiece, which on a phone's weak
   signal is most of a second each.

   So the homes ask for all of it the moment they know what she wears, beside
   the scene's own code (each home's `loadFamily`, and this). Nothing here is
   built or drawn: what is sent for only arrives, and scene.ts and the family
   still decide when to use it. Every fetch is the same one they make
   themselves, so it is made once.
   ========================================================= */

export function sendAheadFor(outfit: YumiOutfit): void {
  const ids = Object.values(outfit).filter((id): id is string => typeof id === "string" && id.length > 0);
  if (!ids.length) return;
  void Promise.all([import("./souls/registry"), import("./souls/friends")])
    .then(([registry, friends]) => {
      void registry.loadSouls(ids);
      if (friends.friendsAmong(ids).length) void registry.loadTogether();
    })
    .catch(() => {});
}
