"use client";

import { memo, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { journalKey, readJournal, saveJournal, toggle, type Journal } from "@/lib/daily";

interface JournalProps {
  id: string;
  compact?: boolean;
  nextStep?: boolean;
}

export const ActivityJournal = memo(function ActivityJournal({ id, compact, nextStep }: JournalProps) {
  const { user } = useAuth();
  if (!user || typeof window === "undefined") return null;
  const storageKey = journalKey(location.origin, user.id, id);
  return <Content key={storageKey} storageKey={storageKey} compact={compact} nextStep={nextStep} />;
});

function Content({ storageKey, compact, nextStep }: Omit<JournalProps, "id"> & { storageKey: string }) {
  const [data, setData] = useState(() => readJournal(storageKey));
  const [failed, setFailed] = useState(false);
  const { items, note } = data;
  useEffect(() => {
    if (!compact && !nextStep) return;
    const refresh = () => setData(readJournal(storageKey));
    window.addEventListener(storageKey, refresh);
    return () => window.removeEventListener(storageKey, refresh);
  }, [compact, nextStep, storageKey]);

  function update(next: Journal) {
    setData(next);
    const saved = saveJournal(storageKey, next);
    setFailed(!saved);
    if (saved) window.dispatchEvent(new Event(storageKey));
  }

  if (nextStep) {
    const step = items.find(item => !item.done);
    return step ? <p className="next-step"><strong>Próximo passo</strong> {step.text}</p> : null;
  }

  if (compact) return <small className="text-campus tabular-nums">
    {note.trim() && "Notas "}{items.length > 0 && `${items.filter(i => i.done).length}/${items.length}`}
  </small>;

  return <section className="grid gap-3">
    <label className="min-w-0 grid gap-2 font-semibold">Minhas notas
      <textarea className="w-full min-w-0 rounded-campo border border-grafite bg-papel p-2 font-normal" rows={3}
        value={note} onChange={e => update({ ...data, note: e.target.value })} />
    </label>
    <p role="status" className="text-sm text-grafite">{failed ? "Não foi possível salvar. Copie suas anotações antes de fechar." : "Salvo apenas neste aparelho."}</p>
    <h3 className="font-semibold">Checklist</h3>
    {items.map((item, i) => <div key={i} className="flex items-center justify-between gap-3">
      <label className="flex min-w-0 items-center gap-2">
        <input type="checkbox" checked={item.done} onChange={() => update(toggle(data, i))} />
        <span className={item.done ? "break-all line-through" : "break-all"}>{item.text}</span>
      </label>
      <button type="button" className="text-campus underline" aria-label={"Remover " + item.text}
        onClick={() => update({ ...data, items: items.filter((_, j) => i !== j) })}>Remover</button>
    </div>)}
    <form className="flex min-w-0 gap-2" onSubmit={e => {
      e.preventDefault();
      const input = e.currentTarget.elements.namedItem("step") as HTMLInputElement;
      const text = input.value.trim();
      if (text) update({ ...data, items: [...items, { text, done: false }] });
      input.value = "";
      input.focus();
    }}>
      <input name="step" className="min-w-0 flex-1 rounded-campo border border-grafite bg-papel p-2" aria-label="Novo item" placeholder="Novo item" />
      <button className="font-semibold text-campus">Adicionar</button>
    </form>
  </section>;
}
