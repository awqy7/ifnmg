import { useEffect, useRef, useState } from "react";
import { graded, grades, type Grade, type ScheduledCard } from "@/lib/sm2";

export default function DailyReview({ queue, submit }: {
  queue: ScheduledCard[];
  submit: (id: string, grade: Grade) => boolean;
}) {
  const [initial] = useState(queue);
  const [index, setIndex] = useState(0);
  const [lapses, setLapses] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const focus = useRef<HTMLHeadingElement>(null);
  const card = initial[index];

  useEffect(() => { focus.current?.focus(); }, [index, revealed]);

  function rate(grade: Grade) {
    if (!revealed || !submit(card.cardId, grade)) return;
    if (grade === "Errei") setLapses(lapses + 1);
    setIndex(index + 1);
    setRevealed(false);
  }

  if (!card) return <section role="status">
    <h2 ref={focus} tabIndex={-1}>Revisão concluída</h2>
    <p>Revisados: {index} · Acertos: {index - lapses} · Lapsos: {lapses}</p>
  </section>;

  return <section className="space-y-4" onKeyDown={event => {
    if (!revealed || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const grade = grades[Number(event.key) - 1];
    if (grade) {
      event.preventDefault();
      rate(grade);
    }
  }}>
    <p role="status">Cartão {index + 1} de {initial.length}</p>
    <progress aria-label="Cartões revisados" value={index} max={initial.length}/>
    <article className="rounded-2xl bg-folha p-6 whitespace-pre-wrap break-words">
      <h2 ref={revealed ? null : focus} tabIndex={-1}>Pergunta</h2>
      <p className="text-lg">{card.front}</p>
      {revealed && <>
        <h2 ref={focus} tabIndex={-1} className="mt-4 border-t border-linha pt-4">Resposta</h2>
        <p className="text-lg">{card.back}</p>
      </>}
    </article>
    {!revealed ? <button className="primary" onClick={() => setRevealed(true)}>Revelar resposta</button> :
      <fieldset>
        <legend>Quando revisar de novo? Use as teclas 1 a 4.</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          {grades.map((grade, i) => {
            const days = graded(card, grade, card.nextReviewAt).intervalDays;
            const label = days === 1 ? "1 dia" : days + " dias";
            return <button key={grade} className="action flex-col rounded-xl border border-linha py-3"
              aria-label={grade + ", revisar em " + label} aria-keyshortcuts={String(i+1)}
              onClick={() => rate(grade)}>
              {i+1} · {grade}<span className="text-sm text-grafite">{label}</span>
            </button>;
          })}
        </div>
      </fieldset>}
  </section>;
}
