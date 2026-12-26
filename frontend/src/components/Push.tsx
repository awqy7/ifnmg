"use client";

import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from "react";
import {notificationsApi, sessionGeneration} from "@/lib/api";
import {bootAction, connect, matches} from "@/lib/push";
import {installation} from "./PwaRegistrar";

type Device = {manager: PushManager; key?: Uint8Array<ArrayBuffer>; sub: PushSubscription | null};
const Context = createContext<ReturnType<typeof usePush> | null>(null);

function usePush(id:string) {
  const [device,setDevice] = useState<Device>();
  const [invite,setInvite] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("Verificando disponibilidade…");
  const storage = () => "push:"+location.origin+":"+id;
  function claim() {
    try { localStorage.setItem("push:owner",id); } catch { /* opcional */ }
  }
  function remember(value:string) {
    try { localStorage.setItem(storage(),value); } catch { /* sessão sem armazenamento */ }
    setInvite(false);
  }
  function blocked() {
    remember("off");
    setMessage("Permita notificações nas configurações do site e recarregue a página.");
  }

  useEffect(()=>{
    let live = true;
    async function prepare() {
      if (!("Notification" in window && "PushManager" in window && navigator.serviceWorker)) {
        setMessage("Avisos indisponíveis neste navegador.");
        return;
      }
      if (Notification.permission==="denied") return blocked();
      const {pushManager:manager} = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<never>((_,reject)=>setTimeout(reject,15000))
      ]);
      let sub = await manager.getSubscription();
      if (!live) return;
      let pref = null;
      let owner = null;
      try {
        pref = localStorage.getItem(storage());
        owner = localStorage.getItem("push:owner");
      } catch { /* opcional */ }
      // A permissão é da origem. Não transferir uma inscrição entre contas.
      if (owner && owner!==id && !pref) pref = "off";
      if (sub && (pref==="off" || (owner && owner!==id))) {
        if (!await sub.unsubscribe()) throw Error();
        sub = null;
      }
      if (!live) return;
      const action = bootAction(Notification.permission,!!sub,pref);
      if (action==="blocked") return blocked();
      if (sub) { setDevice({manager,sub}); setBusy(true); }
      const {public_key} = await notificationsApi.getPushPublicKey();
      if (!live) return;
      if (!public_key) {
        setMessage("Avisos ainda não configurados no servidor.");
        return;
      }
      const key = Uint8Array.from(atob(public_key.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0));
      if (key.length!==65 || key[0]!==4) throw Error();
      if (sub && !matches(sub,key)) {
        if (!await sub.unsubscribe()) throw Error();
        sub = null;
      }
      if (!live) return;
      setDevice({manager,key,sub});
      setInvite(action==="invite");
      setMessage("");
      if (action==="sync" || action==="subscribe") {
        setBusy(true);
        try {
          sub = await connect(manager,key,sub, data=>live ? notificationsApi.subscribePush(data) : Promise.reject());
          if (live) { claim(); setDevice({manager,key,sub}); }
        } finally {
          if (live) setBusy(false);
        }
      }
    }
    Promise.resolve().then(()=>live ? prepare() : undefined).catch(()=>{
      if (live) setMessage("Falha ao sincronizar avisos. Recarregue para tentar novamente.");
    }).finally(()=>{if (live) setBusy(false);});
    return ()=>{live=false;};
  },[id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle() {
    if (!device || busy) return;
    const {manager,key,sub} = device;
    setBusy(true);
    try {
      if (sub) {
        if (!await sub.unsubscribe() && await manager.getSubscription()) throw Error();
        remember("off");
        setDevice({manager,key,sub:null});
        setMessage("Avisos desativados neste aparelho.");
      } else if (key) {
        const session = sessionGeneration();
        const active = await connect(manager,key,null,data=>{
          if (session!==sessionGeneration()) throw Error();
          return notificationsApi.subscribePush(data);
        });
        claim();
        remember("on");
        setDevice({manager,key,sub:active});
        setMessage("Avisos ativados. Gerencie em Ajustes.");
      }
    } catch {
      if (Notification.permission==="denied") blocked();
      else {
        const actual = await manager.getSubscription().catch(()=>sub);
        if (actual) setInvite(false);
        setDevice({manager,key,sub:actual});
        setMessage("Não foi possível concluir. Tente novamente em Ajustes.");
      }
    } finally { setBusy(false); }
  }
  return {invite,busy,message,device,toggle,dismiss:()=>remember("off")};
}

export function PushProvider({id,children}:{id:string;children:ReactNode}) {
  return <Context.Provider value={usePush(id)}>{children}</Context.Provider>;
}

export function PushCard() {
  const {invite,busy,message,toggle,dismiss,device} = useContext(Context)!;
  const status = useRef<HTMLParagraphElement>(null);
  const [acted,setActed] = useState(false);
  function finish() {
    setActed(true);
    status.current?.focus();
  }
  return <>
    {invite && <section aria-labelledby="push-question">
      <h2 id="push-question">Quer receber 1 aviso por dia quando uma atividade entrar em risco?</h2>
      <div className="flex flex-wrap gap-3">
        <button className="primary motion-reduce:transition-none" disabled={busy} onClick={()=>{finish(); void toggle();}}>Ativar avisos</button>
        <button className="action motion-reduce:transition-none" disabled={busy} onClick={()=>{finish();dismiss();}}>Agora não</button>
      </div>
    </section>}
    <p role="status" tabIndex={-1} ref={status}>{acted && (busy ? "Ativando…" : invite || device?.sub ? message : "Gerencie os avisos em Ajustes.")}</p>
  </>;
}

export function PushSettings() {
  const {busy,message,device,toggle} = useContext(Context)!;
  const [,refresh] = useState(0);
  useEffect(()=>{
    const update = ()=>refresh(n=>n+1);
    window.addEventListener("install-change",update);
    return ()=>window.removeEventListener("install-change",update);
  },[]);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
  const installed = installation.done || matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && !!navigator.standalone);
  return <>
    <h2>Lembretes neste aparelho</h2>
    <button className="action" role="switch" aria-label="Avisos diários" aria-checked={!!device?.sub}
      disabled={busy || !(device?.sub || device?.key)} onClick={toggle}>
      Avisos diários · {device?.sub?"Ligados":"Desligados"}
    </button>
    <p role="status">{busy?"Atualizando…":message}</p>
    {!installed && (ios ? <p>No iOS 16.4 ou posterior, abra no Safari e toque em Compartilhar → Adicionar à Tela de Início. Abra o app instalado para ativar os avisos.</p> :
      installation.event && <button className="action mt-3" onClick={()=>{
        const prompt = installation.event;
        installation.event = null;
        refresh(n=>n+1);
        void prompt?.prompt();
      }}>Instalar app</button>)}
  </>;
}
