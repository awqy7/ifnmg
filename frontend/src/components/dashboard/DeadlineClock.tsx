import { deadlineClock } from "@/lib/activity-order";

export function DeadlineClock({ due, now }: { due: number; now: number }) {
  const clock = deadlineClock(due, now);
  if (!clock) return null;
  return (
    <div className="deadline-clock" role="timer" aria-label={clock.label === "Restante" ? "Tempo restante" : clock.label}>
      <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
        <circle cx="100" cy="100" r="92" className="dial-track" />
        {clock.fraction > 0 && <circle cx="100" cy="100" r="92" pathLength="1"
          className="dial-progress" strokeDasharray={`${clock.fraction} 1`}
          transform="rotate(-90 100 100)" />}
      </svg>
      <div>
        <strong>{clock.value}</strong>
        <span aria-hidden="true">{clock.label}</span>
      </div>
    </div>
  );
}
