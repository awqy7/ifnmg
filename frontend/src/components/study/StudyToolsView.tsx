"use client";

import { Layers } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/use-offline";
import { chatApi, coursesApi } from "@/lib/api";

import type { StudyStart } from "../dashboard/Dashboard";
import DailyReview from "./DailyReview";
import { grades, dailyQueue, midnight, reconcile, record, type Book } from "@/lib/sm2";

function reviewKey(storageKey: string) {
  return `reviews:v1:${location.origin}:${storageKey}`;
}

function readBook(storageKey: string): Book | null {
  const raw = localStorage.getItem(reviewKey(storageKey));
  if (raw === null) return null;
  const data: Book = JSON.parse(raw);
  if (!Array.isArray(data?.cards) || !Array.isArray(data.introduced)
    || !data.introduced.every(Number.isFinite)
    || !data.cards.every(c => typeof c?.front === "string" && typeof c.back === "string"
      && typeof c.cardId === "string" && typeof c.deckId === "string"
      && (c.lastGrade === null || grades.includes(c.lastGrade))
      && [c.nextReviewAt,c.intervalDays,c.easeFactor,c.repetitions,c.lapses].every(Number.isFinite))) {
    throw new Error("Revisão inválida");
  }
  return data;
}

const makeId = () => crypto.randomUUID();
type Card = {front:string; back:string};
type Question = {question:string; options:string[]; correct:string; explanation?:string; justification?:string};
type Library = {
  cards?: {items:Card[]; date:string; index:number};
  quiz?: {items:Question[]; date:string; answers:Record<number,string>; done:boolean};
};
type Mode = keyof Library;
const names = {cards:"flashcards", quiz:"simulado"};
const letter = (i:number) => String.fromCharCode(65+i);

export default function StudyToolsView({ initial }: { initial?: StudyStart }) {
  const {user} = useAuth();
  return user ? <Study initial={initial} key={user.id} storageKey={`study:v1:${user.id}`}/> : null;
}

function Study({storageKey, initial}:{storageKey:string; initial?: StudyStart}) {
  const offline = useOffline();
  const [library, setLibrary] = useState<Library>({});
  const [storageError, setStorageError] = useState("");
  const [courses,setCourses] = useState<{id:string;name:string}[]>([]);
  const [course,setCourse] = useState("");
  const [materials,setMaterials] = useState<{id:string;title:string}[]>([]);
  const [material,setMaterial] = useState("");
  const [reload,setReload] = useState(0);
  const [listState,setListState] = useState("loading");
  const [text,setText] = useState(initial?.text ?? "");
  const initialCourse = useRef(initial?.courseId);
  const [mode,setMode] = useState<Mode>("cards");
  const [review,setReview] = useState<Mode | "daily">();
  const [back,setBack] = useState(false);
  const [busy,setBusy] = useState("");
  const [error,setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  const [book, setBook] = useState<Book>({cards:[], introduced:[]});
  const [now, setNow] = useState(() => Date.now());
  const [reviewError, setReviewError] = useState("");
  const queue = dailyQueue(book, now);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setTimeout(update, midnight(now, 1) - Date.now() + 50);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", update);
    };
  }, [now]);

  function persistBook(next: Book) {
    localStorage.setItem(reviewKey(storageKey), JSON.stringify(next));
    setBook(next);
    setNow(Date.now());
    setReviewError("");
  }

  useEffect(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      if (!saved || (saved.cards && !saved.cards.items?.[saved.cards.index]?.front)
        || (saved.quiz && (!saved.quiz.items?.length || !saved.quiz.answers))) throw new Error();
      setLibrary(saved);
      try {
        const data = readBook(storageKey);
        if (data) {
          setBook(data);
        } else if (saved.cards) {
          const migrated = reconcile({cards:[], introduced:[]}, "legacy", saved.cards.items, Date.now(), makeId);
          localStorage.setItem(reviewKey(storageKey), JSON.stringify(migrated));
          setBook(migrated);
        }
      } catch { setReviewError("Não foi possível abrir a revisão diária neste aparelho."); }
    } catch { setStorageError("Não foi possível abrir a cópia local."); }
  },[storageKey]);

  function save(next:Library) {
    setLibrary(next);
    try {
      localStorage.setItem(storageKey,JSON.stringify(next));
      setStorageError("");
    } catch { setStorageError("Progresso disponível só nesta tela. Falha ao salvar neste aparelho."); }
  }

  useEffect(()=>{
    if(offline) return;
    let live = true;
    setListState("loading");
    const request = course ? coursesApi.getMaterials(course) : coursesApi.list();
    request.then(rows=>{
      if(!live) return;
      if(course) setMaterials(rows);
      else {
        setCourses(rows);
        const selected = initialCourse.current;
        if (selected && rows.some(row => row.id === selected)) setCourse(selected);
        initialCourse.current = undefined;
      }
      setListState(rows.length ? "ready" : "empty");
    }).catch(()=>{if(live) setListState("error");});
    return ()=>{live=false;};
  },[course,reload,offline]);

  useEffect(()=>{ if (review !== "daily") heading.current?.focus(); },[review,library.quiz?.done]);

  async function extract() {
    if(text && !confirm("Substituir o texto do editor pelo conteúdo do arquivo? O rascunho atual será perdido.")) return;
    setBusy("Extraindo texto…");
    setError("");
    try {
      const {blob, filename} = await coursesApi.downloadMaterial(course,material);
      if(!blob.type.startsWith("text/plain") && !/\.(txt|md)$/i.test(filename)) throw new Error();
      const content = await blob.text();
      if(!content.trim()) throw new Error();
      setText(content);
    } catch { setError("Não foi possível ler o arquivo como texto. Cole o trecho que deseja estudar."); }
    finally { setBusy(""); }
  }

  async function generate() {
    setBusy(`Gerando ${names[mode]}…`);
    setError("");
    try {
      const date = new Date().toLocaleString("pt-BR");
      const source = text.trim() || undefined;
      if(mode==="cards"){
        const {flashcards:items} = await chatApi.generateFlashcards(course || undefined,source,8);
        if(!items?.length || !items.every((c:Card)=>c.front && c.back)) throw new Error();
        try {
          const deckId = new TextEncoder().encode(course).length + ":" + course + material;
          persistBook(reconcile(readBook(storageKey) ?? {cards:[], introduced:[]}, deckId, items, Date.now(), makeId));
        } catch { setReviewError("Não foi possível incluir os cartões na revisão diária."); }
        save({...library,cards:{date,items,index:0}});
      } else {
        const {questions:items} = await chatApi.generateQuiz(course || undefined,source,5);
        if(!items?.length || !items.every((q:Question)=>q.question && q.options?.some((_,i)=>letter(i)===q.correct))) throw new Error();
        save({...library,quiz:{date,items,answers:{},done:false}});
      }
      setBack(false);
      setReview(mode);
    } catch(err) {
      setError(/quota|limite|cota|429/i.test(String(err)) ? "Cota de IA esgotada. Tente após a renovação." : "Falha ao gerar. Confira o texto e tente novamente.");
    } finally { setBusy(""); }
  }

  const {cards,quiz} = library;
  const count = Object.keys(quiz?.answers || {}).length;
  const score = quiz?.items.filter((q,i)=>q.correct===quiz.answers[i]).length;
  function move(index:number) {
    if(cards) save({...library,cards:{...cards,index}});
    setBack(false);
    heading.current?.focus();
  }

  return <div className="journal space-y-4">
    <h1 ref={heading} tabIndex={-1}>{review==="quiz" ? "Simulado" : review==="daily" ? "Revisar hoje" : review ? "Flashcards" : "Estudos"}</h1>
    {offline && <p role="status">Sem conexão. Você pode revisar o que já foi salvo neste aparelho.</p>}
    {storageError && <p role="alert">{storageError}</p>}
    {review && <button className="action" onClick={()=>setReview(undefined)}>Voltar aos estudos</button>}
    {reviewError && <p role="alert">{reviewError}</p>}
    {review==="daily" && <DailyReview queue={queue} submit={(id,grade)=>{
      try {
        persistBook(record(readBook(storageKey) ?? {cards:[], introduced:[]}, id, grade, Date.now()));
        return true;
      } catch {
        setReviewError("Nota não salva. Reabra Estudos para atualizar a fila ou confira o espaço disponível.");
        return false;
      }
    }}/>}
    {review==="cards" && cards && <>
      <p role="status">Cartão {cards.index+1} de {cards.items.length}</p>
      <progress aria-label="Revisão" value={cards.index+1} max={cards.items.length}/>
      <article aria-live="polite" className="study-note">
        <h2>{back ? "Resposta" : "Pergunta"}</h2>
        <p className="whitespace-pre-wrap text-lg">{cards.items[cards.index][back?"back":"front"]}</p>
      </article>
      <div className="flex flex-wrap justify-between gap-2">
        <button className="action" disabled={!cards.index} onClick={()=>move(cards.index-1)}>Anterior</button>
        <button className={back?"action":"primary"} onClick={()=>setBack(!back)}>{back?"Mostrar pergunta":"Revelar resposta"}</button>
        {cards.index+1===cards.items.length
          ? <button className="action" onClick={()=>move(0)}>Recomeçar</button>
          : <button className={back?"primary":"action"} onClick={()=>move(cards.index+1)}>Próximo</button>}
      </div>
    </>}
    {review==="quiz" && quiz && <>
      <p role="status">{quiz.done ? `Gabarito · ${score} de ${quiz.items.length} acertos` : `${count} de ${quiz.items.length} respondidas`}</p>
      <progress aria-label="Questões respondidas" value={count} max={quiz.items.length}/>
      {quiz.items.map((q,i)=><fieldset key={i} className="min-w-0 border-b border-linha pb-4">
        <legend className="font-bold">{i+1}. {q.question}</legend>
        {q.options.map((option,j)=><label key={j} className="flex min-h-11 items-center gap-3 py-2 has-[:checked]:text-campus">
          <input type="radio" name={String(i)} disabled={quiz.done} checked={quiz.answers[i]===letter(j)}
            onChange={()=>save({...library,quiz:{...quiz,answers:{...quiz.answers,[i]:letter(j)}}})}/>
          {letter(j)}. {option}
        </label>)}
        {quiz.done && <div className="mt-2 bg-folha p-4">
          <strong>{quiz.answers[i]===q.correct?"Correta.":"Incorreta."} Você marcou {quiz.answers[i]}. Gabarito {q.correct}.</strong>
          <p>{q.explanation || q.justification || "O tutor não forneceu justificativa."}</p>
        </div>}
      </fieldset>)}
      {quiz.done ? <button className="primary" onClick={()=>save({...library,quiz:{...quiz,answers:{},done:false}})}>Refazer simulado</button>
        : <>
          {count<quiz.items.length && <p>Responda todas as questões para conferir o gabarito.</p>}
          <button className="primary" disabled={count!==quiz.items.length} onClick={()=>save({...library,quiz:{...quiz,done:true}})}>Enviar respostas</button>
        </>}
    </>}
    {!review && <>
      {!initial && <section className="study-intro flex flex-wrap items-center justify-between gap-3">
        <div><Layers aria-hidden/><div>
          <h2>{!queue.length ? (cards ? "Revisão em dia" : "Sua primeira revisão") : queue.length === 1 ? "1 cartão para hoje" : queue.length + " cartões para hoje"}</h2>
          {!queue.length && <p className="text-grafite">{cards ? "Nenhum cartão para revisar hoje." : "Crie cartões com suas anotações para começar a revisar."}</p>}
        </div></div>
        {!!queue.length && <button className="primary" disabled={!!busy} onClick={()=>setReview("daily")}>Revisar hoje</button>}
      </section>}
      {!initial && (cards || quiz) && <section><h2>Retomar</h2>
        {(["cards","quiz"] as const).map(k=>library[k] && <button key={k} disabled={!!busy} className="action w-full flex-wrap justify-between border-b border-linha text-left"
          onClick={()=>{setBack(false);setReview(k);}}>Abrir {names[k]} <span className="text-sm text-grafite">{library[k].date}</span></button>)}
      </section>}
      <section><h2>Preparar material</h2>
        <fieldset className="min-w-0 space-y-3" disabled={!!busy}>
          <label className="block">Disciplina
            <select value={course} onChange={e=>{
              if(text && !confirm("Trocar de disciplina apaga o texto do editor. Continuar?")) return;
              setCourse(e.target.value); setMaterial(""); setMaterials([]); setText(""); setError("");
            }}>
              <option value="">Usar apenas o texto abaixo</option>
              {courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {!offline && listState!=="ready" && <div role={listState==="error"?"alert":"status"}>
            {listState==="loading"?"Carregando":listState==="error"?"Falha ao carregar":"Nenhum resultado em"} {course?"materiais":"disciplinas"}.
            {listState!=="loading" && <button className="action ml-2" onClick={()=>setReload(reload+1)}>Atualizar</button>}
          </div>}
          {course && materials.length>0 && <>
            <label className="block">Material
              <select value={material} onChange={e=>{setMaterial(e.target.value);setError("");}}>
                <option value="">{text.trim() ? "Usar o texto abaixo" : "Usar a disciplina inteira"}</option>
                {materials.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            </label>
            {material && <button className="action" disabled={offline} onClick={extract}>Importar texto do arquivo (.txt ou .md)</button>}
          </>}
          <label className="block">Texto ou assunto
            <textarea rows={initial ? 7 : 5} value={text} onChange={e=>setText(e.target.value)} aria-invalid={text.length>30000}/>
          </label>
          <p className="text-sm text-grafite"><span className="tabular-nums">{text.length.toLocaleString("pt-BR")} / 30.000</span> caracteres. Para usar um PDF, cole o trecho aqui. Evite dados pessoais, pois o texto será enviado à IA.</p>
          {text.length>30000 && <p role="alert">Remova {text.length-30000} caracteres para gerar.</p>}
          <label className="block">Formato
            <select value={mode} onChange={e=>setMode(e.target.value as Mode)}>
              <option value="cards">Flashcards</option><option value="quiz">Simulado</option>
            </select>
          </label>
          {library[mode] && <p>Ao gerar, você substituirá {mode==="cards"?"os últimos flashcards":"o último simulado"} {mode==="cards" ? "na leitura livre. A revisão atualiza o baralho da mesma disciplina e material." : "e perderá o progresso anterior."}</p>}
          {(!course || material) && !text.trim() && <p>{material?"Importe ou cole o texto do material.":"Escolha uma disciplina ou escreva um assunto."}</p>}
          <button className="primary" disabled={offline || text.length>30000 || (!!material || !course) && !text.trim()} onClick={generate}>Gerar {names[mode]}</button>
        </fieldset>
        <p role="status">{busy}</p>
        {error && <p role="alert">{error}</p>}
      </section>
    </>}
  </div>;
}
