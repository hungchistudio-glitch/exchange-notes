import { JOURNEY_STEPS } from "@/lib/journey/steps";

import styles from "./Stay.module.css";

/** Seven dots: done, today's, still to come. `fresh` is the one just done. */
export default function JourneyDays({ done, today, fresh = false }: { done: number; today: boolean; fresh?: boolean }) {
  return (
    <span className={styles.days} aria-hidden="true">
      {JOURNEY_STEPS.map((step, at) => (
        <span
          key={step}
          className={styles.day}
          data-state={at < done ? (fresh && at === done - 1 ? "new" : "done") : at === done && today ? "today" : undefined}
        />
      ))}
    </span>
  );
}
