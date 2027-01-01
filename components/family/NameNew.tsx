"use client";

import styles from "./PetCare.module.css";
import PetName from "./PetName";

/* Just hatched and coming home: what will it be called? (Chi, 2026-12-31:
   幫牠取名字.) On the reveal's own dark card, in place of its keys
   (components/starweaver/RelicReveal.tsx, `choose`), once; left for later, the
   pencil beside its name is always there (PieceCloseUp.tsx). */
export default function NameNew({ pet, onDone }: { pet: string; onDone: () => void }) {
  return (
    <div className={styles.naming} data-naming="">
      <PetName pet={pet} name={null} later onNamed={onDone} onBack={onDone} />
    </div>
  );
}
