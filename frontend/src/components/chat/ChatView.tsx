"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { chatApi } from "@/lib/api";
import { useOffline } from "@/hooks/use-offline";
import { ArrowUpRight } from "lucide-react";
import Markdown from "@/components/Markdown";

type Session = { id: string; title: string };
type Message = { role: string; content: string; interrupted?: boolean };
const clean = (text: string) => text.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();

export default function ChatView({initialPrompt, initialCourseId}: {
  initialPrompt?: string; initialCourseId?: string;
}) {
  const offline = useOffline();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [id, setId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(initialPrompt || "");
  const [busy, setBusy] = useState("Carregando conversas…");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<"list"|"history"|"check"|null>(null);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState(false);
  const [away, setAway] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const stream = useRef<AbortController | null>(null);
  const run = useRef(0);
  const streaming = busy === "Tutor respondendo…";
  const blocked = !!busy || offline || retry === "check";

  useLayoutEffect(() => {
    if (!away && pane.current) pane.current.scrollTop = pane.current.scrollHeight;
  }, [messages, away, history]);

  const [reload,setReload] = useState(0);
  const open = useCallback(async (session: string, check?: {offset:number; question:string}) => {
    setHistory(false);
    setId(session);
    setBusy("Carregando histórico…");
    setError("");
    setNotice("");
    setAway(false);
    if (!check) setMessages([]);
    try {
      const rows: Message[] = await chatApi.getMessages(session);
      if (check) {
        const received = rows.slice(check.offset).some(m => m.role === "user" && m.content.trim() === check.question);
        if (received) setInput("");
        setNotice(received ? "Pergunta registrada no histórico." : "Pergunta ausente do histórico. Confira antes de reenviar.");
      }
      setMessages(rows);
      setRetry(null);
    } catch {
      setRetry(check ? "check" : "history");
      setError("Não foi possível verificar o histórico.");
    } finally { setBusy(""); }
  }, []);

  useEffect(() => {
    setBusy("Carregando conversas…");
    setRetry(null);
    setError("");
    let live = true;
    const invalidate = () => { run.current++; stream.current?.abort(); };
    chatApi.getSessions(initialCourseId).then(list => {
      if (!live) return;
      setSessions(list);
      if (list.length) void open(list[0].id);
      else setBusy("");
    }).catch(() => {
      if (!live) return;
      setError("Não foi possível carregar as conversas.");
      setRetry("list");
      setBusy("");
    });
    return () => { live = false; invalidate(); };
  }, [initialCourseId,reload,open]);

  async function create(title: string, token = ++run.current) {
    setBusy("Criando conversa…");
    setError("");
    setNotice("");
    setHistory(false);
    try {
      const session = await chatApi.createSession(initialCourseId, title);
      if (token !== run.current) return;
      setSessions(prev => [session, ...prev]);
      setId(session.id);
      setMessages([]);
      setRetry(null);
      return session.id;
    } catch {
      if (token !== run.current) return;
      setError("Não foi possível criar a conversa. Tente novamente.");
    } finally { if (token === run.current) setBusy(""); }
  }

  function interrupt() {
    stream.current?.abort();
    run.current++;
    setMessages(prev => prev.map((m,i) => i === prev.length-1 ? {...m, interrupted:true} : m));
    setBusy("");
  }

  async function send() {
    const question = input.trim();
    if (!question || blocked || retry) return;
    const beforeCreate = ++run.current;
    const session = id || await create(question.slice(0, 30), beforeCreate);
    if (!session || beforeCreate !== run.current) return;
    const controller = new AbortController();
    stream.current = controller;
    const token = ++run.current;
    const base = [...messages, {role:"user", content:question}];
    let answer = "";
    const display = () => setMessages([...base, {role:"assistant", content:answer}]);
    display();
    setInput("");
    setError("");
    setNotice("");
    setBusy("Tutor respondendo…");
    try {
      for await (const part of chatApi.streamMessage(question, session, initialCourseId, controller.signal)) {
        if (token !== run.current) return;
        answer += part;
        display();
      }
      if (token !== run.current) return;
      if (!clean(answer)) throw new Error();
      setNotice("Resposta concluída.");
      setBusy("");
    } catch (err) {
      if (token !== run.current) return;
      interrupt();
      setInput(question);
      setRetry("check");
      setError(/quota|cota|limite|429|rate limit/i.test(String(err))
        ? "Limite de IA atingido. Aguarde a renovação da cota antes de tentar novamente."
        : "Envio sem confirmação. Confira o histórico antes de reenviar.");
    }
  }

  const newButton = <button className="primary" disabled={blocked || retry==="list"} onClick={() => create("Nova conversa")}>Nova conversa</button>;
  return <div className="journal tutor flex h-full">
    <aside className={`${history ? "flex" : "hidden"} w-full flex-col gap-3 overflow-auto border-r border-linha p-4 lg:flex lg:w-64`}>
      <button className="action lg:!hidden" onClick={()=>setHistory(false)}>Voltar ao tutor</button>
      <h2>Conversas</h2>
      {newButton}
      {!busy && !retry && !sessions.length && <p>Nenhuma conversa anterior.</p>}
      {sessions.map(s => <button key={s.id} disabled={blocked} aria-current={id===s.id}
        className="border-b border-linha py-2 text-left aria-[current=true]:font-bold aria-[current=true]:text-campus"
        onClick={()=>open(s.id)}>{s.title || "Conversa acadêmica"}</button>)}
    </aside>
    <div className={`${history ? "hidden" : "flex"} min-w-0 flex-1 flex-col lg:flex`}>
      <header className="flex flex-wrap items-center justify-between border-b border-linha px-4 py-2">
        <h1>Tutor</h1>
        <button className="action lg:!hidden" onClick={()=>setHistory(true)}>Conversas</button>
      </header>
      <div ref={pane} tabIndex={0} aria-label="Histórico da conversa" role="region"
        onScroll={({currentTarget:c})=>setAway(c.scrollHeight-c.clientHeight-c.scrollTop>12)}
        className="min-h-24 flex-1 space-y-4 overflow-auto p-4">
        {!messages.length && !busy && !error && <div className="suggestions mx-auto max-w-md">
          <h2>Qual é sua dúvida?</h2>
          {!id && newButton}
          {["Quais são minhas próximas entregas?", "Crie um roteiro de estudos para esta semana"].map(q =>
            <button key={q} className="action block w-full text-left" onClick={()=>setInput(q)}>{q}<ArrowUpRight size={16}/></button>)}
        </div>}
        {messages.map((m,i)=>{
          const mine = m.role==="user";
          const text = mine ? m.content : clean(m.content);
          return <article key={i} className={`reading w-fit !max-w-[min(92%,70ch)] rounded-2xl p-4 leading-relaxed ${mine ? "ml-auto bg-campus text-sobre-campus" : "bg-folha"}`}>
            <strong>{mine ? "Você" : "Tutor"}</strong>
            {mine ? <p className="whitespace-pre-wrap">{text}</p> : <Markdown content={text}/>}
            {m.interrupted && <p>Resposta interrompida.</p>}
            {!mine && text && <button className="action" onClick={async()=>{
              try { await navigator.clipboard.writeText(text); setNotice("Resposta copiada."); }
              catch { setNotice("Selecione o texto para copiar."); }
            }}>Copiar resposta</button>}
          </article>;
        })}
      </div>
      <form className="border-t border-linha p-3" onSubmit={e=>{e.preventDefault(); void send();}}>
        {away && <button type="button" className="action" onClick={()=>setAway(false)}>Ir para a resposta</button>}
        <p role="status">{busy || notice}</p>
        {offline && <p role="status">Sem conexão. Reconecte para enviar.</p>}
        {error && <p role="alert">{error}</p>}
        {retry && <button type="button" className="action" disabled={offline || !!busy}
          onClick={()=> retry==="list" ? setReload(reload+1) : open(id,retry==="check" ? {offset:messages.length-2,question:input.trim()} : undefined)}>
          {retry==="list" ? "Recarregar conversas" : "Verificar histórico"}</button>}
        <div className="flex items-end gap-2">
          <label className="flex-1">Mensagem
            <textarea rows={1} value={input} readOnly={!!busy || retry==="check"} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault(); void send();}}}/>
          </label>
          {streaming ? <button type="button" className="action" onClick={interrupt}>Cancelar</button>
            : <button type="submit" className="primary" disabled={blocked || !!retry || !input.trim()}>Enviar</button>}
        </div>
      </form>
    </div>
  </div>;
}
