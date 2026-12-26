import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { coach, type Contract } from "@/lib/coach";

type Saved = { at: number; data: Contract };
const sections = { rubric: "Rubrica", checklist: "Checklist", tips: "Dicas" } as const;

function read(key: string): Saved | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const data = saved?.data;
    if (Number.isFinite(saved?.at) && typeof data?.deliverable === "string"
      && typeof data.format === "string" && (data.weight === null || Number.isFinite(data.weight))
      && ["leve", "medio", "pesado"].includes(data.estimated_effort)
      && Object.keys(sections).every(k => Array.isArray(data[k])
        && data[k].every((text: unknown) => typeof text === "string"))) return saved;
  } catch { /* Armazenamento indisponível ou inválido. */ }
}

export default function ContractPanel({ id }: { id: string }) {
  const { user } = useAuth();
  if (!user) return null;
  const storageKey = "coach:v1:" + JSON.stringify([user.id, id]);
  return <ContractContent key={storageKey} storageKey={storageKey} id={id} />;
}

function ContractContent({ id, storageKey }: { id: string; storageKey: string }) {
  const [saved, setSaved] = useState(() => read(storageKey));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  const data = saved?.data;

  useEffect(() => {
    if (requested.current && !busy) result.current?.focus();
  }, [busy]);

  async function generate() {
    requested.current = true;
    setBusy(true);
    setError("");
    try {
      const next = { at: Date.now(), data: await coach.contract(id) };
      setSaved(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        setError("Contrato gerado, mas não foi possível salvá-lo neste navegador.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border-y border-linha py-3">
      <button type="button" className="action" disabled={busy} onClick={generate}>
        {data ? "Atualizar contrato" : "Entender este trabalho"}
      </button>
      <p className="text-sm text-grafite" role="status">
        {busy ? "Lendo o enunciado…" : "Cada geração usa uma solicitação de IA."}
      </p>
      <div ref={result} tabIndex={-1} className="space-y-2 break-words">
        {error && <p role="alert">{error}</p>}
        {saved && data && <>
          <h3 className="mt-3 font-bold">Contrato do trabalho</h3>
          <p className="text-sm text-grafite">Gerado em {new Date(saved.at).toLocaleString("pt-BR")}</p>
          {data.truncado && <p className="font-semibold text-prazo">Leitura parcial. Confira o enunciado completo antes de entregar.</p>}
          <p><strong>Entregável</strong> · {data.deliverable}</p>
          <p><strong>Formato</strong> · {data.format}</p>
          <p><strong>Peso</strong> · {data.weight ?? "Não informado"}</p>
          <p><strong>Esforço</strong> · {data.estimated_effort === "medio" ? "médio" : data.estimated_effort}</p>
          {(Object.keys(sections) as (keyof typeof sections)[]).map(key => (
            <div key={key}>
              <h4 className="font-semibold">{sections[key]}</h4>
              {!data[key].length && <p>Sem itens.</p>}
              <ul className="list-disc pl-5">
                {data[key].map((text, index) => (
                  <li key={index}>
                    {text.startsWith("[Inferido] ") && <strong className="mr-2 text-sm text-registro">Inferido</strong>}
                    {text.replace(/^\[Inferido\] /, "")}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>}
      </div>
    </section>
  );
}
