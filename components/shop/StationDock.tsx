import styles from "./StationDock.module.css";

/* =========================================================
   Station 33's docking pad

   The stand Yumi is tried on in: a beam from above, a brushed-alloy pad
   with a lit rim, three running lights on its front (her three fingers) and
   a contact shadow under her. One component for the shop's stand and for
   the landing page's story, so the Station 33 a stranger sees there is the
   one they will shop in.

   Coloured by the shop's --shop-plinth-* and --shop-spot tokens where they
   are set (the shop sets them per mode); elsewhere it falls back to the
   Standard pad.
   ========================================================= */

export default function StationDock({ className, landing = false, pulse = 0 }: {
  className?: string;
  /** Yumi is beaming down (the shop's way in): the rim and lights pulse as she lands. */
  landing?: boolean;
  /** Counts up each time the rim fires the try-on scan's ring, or takes it back (ShopStage). */
  pulse?: number;
}) {
  return (
    <div className={`${styles.dock} ${className ?? ""}`} aria-hidden="true">
      <div className={styles.spotlight} data-part="spotlight" />
      <div className={styles.pedestal}>
        <span className={styles.plinthSide} />
        {/* The top face and the point she stands on, read by the shop's
            stand to lay her shadow or reflection on the stone (ShopStage). */}
        <span className={styles.plinthTop} data-dock-top="" />
        <span className={styles.contactShadow} data-dock-floor="" />
        {landing && <span className={styles.landLights} />}
        {landing && <span className={styles.landRing} />}
        {pulse > 0 && <span key={pulse} className={styles.scanPulse} />}
      </div>
    </div>
  );
}
