"use client";

import { useEffect, useState } from "react";
import { deadlineClock } from "@/lib/activity-order";

/** O prazo absoluto continua disponível junto da disciplina. */
export function DeadlineClock({ due }: { due: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer: number;
    function update() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      const current = Date.now();
      setNow(current);
      // Acorde na próxima mudança de minuto relativa ao prazo.
      const elapsed = current - due;
      const delay = elapsed > 0 ? 60_000 - elapsed % 60_000 : (-elapsed % 60_000 || 1000);
      timer = window.setTimeout(update, delay + 10);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [due]);

  const clock = deadlineClock(due, now);
  if (!clock) return null;
  return (
    <div className="deadline-clock" role="timer" aria-label={clock.label === "Restante" ? "Tempo restante" : clock.label}>
      <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
        <circle className="dial-base" cx="120" cy="120" r="114" />
        {Array.from({ length: 120 }, (_, index) =>
          <line key={index} x1="120" x2="120" y1="14" y2={index % 10 === 0 ? 26 : 20}
            transform={`rotate(${index * 3} 120 120)`}
            stroke={index % 10 === 0 ? "#acb1ad" : "#515652"} strokeWidth="1.1" />)}
        <circle cx="120" cy="120" r="87" className="dial-track" />
        {clock.fraction > 0 && <circle cx="120" cy="120" r="87" pathLength="1"
          className="dial-progress" strokeDasharray={`${clock.fraction} 1`}
          transform="rotate(-90 120 120)" />}
      </svg>
      <div>
        <strong>{clock.value}</strong>
        <span aria-hidden="true">{clock.label}</span>
      </div>
    </div>
  );
}
