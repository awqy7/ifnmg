"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, moodleApi, chatApi, notificationsApi } from "@/lib/api";
import { useOffline } from "@/hooks/use-offline";

const reminders = {
  new_activity:"Novas atividades", daily_briefing:"Resumo diário",
  deadline_7d:"7 dias antes", deadline_3d:"3 dias antes",
  deadline_1d:"1 dia antes", deadline_6h:"6 horas antes"
};

export default function SettingsView() {
  const { user, refreshUser } = useAuth();

  const [moodleUser, setMoodleUser] = useState("");
  const [moodlePass, setMoodlePass] = useState("");
  const [showMoodlePass, setShowMoodlePass] = useState(false);
  const [savingMoodle, setSavingMoodle] = useState(false);
  const [moodleMessage, setMoodleMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [selectedProvider, setSelectedProvider] = useState("groq");
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [savingAI, setSavingAI] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);


  const offline = useOffline();
  const [theme,setTheme] = useState("system");
  const [sync,setSync] = useState("");
  const [permission,setPermission] = useState("");
  const [origin,setOrigin] = useState("");
  const [prefs,setPrefs] = useState<Record<string,boolean|string>>();
  const [state,setState] = useState("");
  const [reload,setReload] = useState(0);

  useEffect(()=>{
    setOrigin(location.origin);
    setPermission("Notification" in window ? Notification.permission : "unsupported");
    setTheme(document.documentElement.dataset.theme || user?.theme || "system");
    if(user?.ai_provider) setSelectedProvider(user.ai_provider);
  },[user?.theme,user?.ai_provider]);

  useEffect(()=>{
    let live=true;
    setState("Carregando preferências…");
    notificationsApi.getSettings().then(data=>{
      if(!live) return;
      if(!data || !Object.keys(data).length) {setState("Nenhuma preferência recebida.");return;}
      setPrefs(data);
      setState("");
    }).catch(()=>{if(live) setState("Falha ao carregar preferências.");});
    return ()=>{live=false;};
  },[reload]);

  async function changeTheme(value:string) {
    setTheme(value);
    document.documentElement.dataset.theme=value;
    if (user) {
      try {
        const key = `system-theme:${user.id}`;
        if (value === "system") localStorage.setItem(key, "1");
        else localStorage.removeItem(key);
      } catch { /* O tema continua aplicado à página atual. */ }
    }
    if (value === "system") {
      setSync("Tema do sistema aplicado localmente.");
      return;
    }
    setSync("Sincronizando…");
    try {
      await authApi.updateMe({theme:value});
      setSync("Tema sincronizado.");
    } catch {setSync("Tema aplicado neste aparelho até recarregar. Falha ao sincronizar.");}
  }

  async function savePreferences() {
    if(!prefs) return;
    setState("Salvando…");
    try {
      const fields = Object.entries(prefs).filter(([key])=>key in reminders || ["quiet_start","quiet_end"].includes(key));
      await notificationsApi.updateSettings(Object.fromEntries(fields));
      setState("Preferências salvas.");
    } catch {setState("Falha ao salvar. Revise as opções e tente novamente.");}
  }

  const handleSaveMoodle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMoodle(true);
    setMoodleMessage(null);
    try {
      const res = await moodleApi.saveCredentials(moodleUser, moodlePass);
      setMoodleMessage({ type: "success", text: res.message || "Conexão com Virtual2 validada!" });
      setMoodlePass("");
      refreshUser();
    } catch (err: any) {
      setMoodleMessage({ type: "error", text: err.message || "Falha ao conectar com o Virtual2." });
    }
    setSavingMoodle(false);
  };

  const handleSaveAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAI(true);
    setAiMessage(null);
    try {
      await chatApi.configureAI(selectedProvider, apiKey, true);
      setAiMessage(`Chave do ${selectedProvider.toUpperCase()} configurada com sucesso!`);
      setApiKey("");
      refreshUser();
    } catch (err: any) {
      setAiMessage(`Erro: ${err.message || "Chave inválida"}`);
    }
    setSavingAI(false);
  };

  return <div className="journal">
    <h1>Ajustes</h1>
    {offline && <p role="status">Sem conexão. Reconecte para salvar as preferências na conta.</p>}
    <section>
      <h2>Aparência</h2>
      <p className="mb-3 text-grafite">Claro e Escuro sincronizam com sua conta. Sistema acompanha a aparência do aparelho apenas neste navegador.</p>
      <label>Tema
        <select value={theme} disabled={sync==="Sincronizando…"} onChange={e=>changeTheme(e.target.value)}>
          <option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Escuro</option>
        </select>
      </label>
      <p role="status">{sync}</p>
      {sync.includes("Falha") && <button className="action" disabled={offline} onClick={()=>changeTheme(theme)}>Tentar sincronizar</button>}
    </section>
    <section>
      <h2>Lembretes neste navegador</h2>
      <p>Os lembretes avisam quando uma entrega se aproxima. Você pode continuar consultando Avisos sem dar permissão ao navegador.</p>
      {permission==="granted" ? <p role="status">Permissão concedida neste navegador.</p>
        : permission==="unsupported" ? <p>Este navegador não oferece notificações.</p>
        : permission==="denied" ? <p role="status">Permissão bloqueada. Para retomar, permita notificações nas configurações do site e recarregue a página.</p>
        : permission && <div className="mt-3 flex flex-wrap gap-4">
          <button className={permission==="later"?"action":"primary"} onClick={async()=>{
            try {setPermission(await Notification.requestPermission());}
            catch {setPermission("failed");}
          }}>{permission==="later"?"Retomar pedido de permissão":"Permitir notificações"}</button>
          {permission!=="later" && <button className="action" onClick={()=>setPermission("later")}>Agora não</button>}
          {permission==="failed" && <p role="alert">Falha ao solicitar permissão. Tente novamente.</p>}
        </div>}
    </section>
    <section>
      <h2>Avisos da conta</h2>
      {prefs ? <fieldset disabled={state==="Salvando…"} className="min-w-0 space-y-3">
        {Object.entries(reminders).map(([key,label])=>
          <label key={key} className="flex min-h-11 items-center justify-between gap-3 border-b border-linha">
            {label}
            {typeof prefs[key]==="boolean" ? <input type="checkbox" checked={!!prefs[key]} onChange={e=>{
              setPrefs({...prefs,[key]:e.target.checked}); setState("Alterações por salvar.");
            }}/> : <span>Indisponível</span>}
          </label>)}
        <p>Silenciar avisos no horário do servidor</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {["quiet_start","quiet_end"].map((key,i)=><div key={key}>
            <label>{i?"Fim":"Início"}
              <input type="time" value={String(prefs[key] || "")} onChange={e=>{
                setPrefs({...prefs,[key]:e.target.value});setState("Alterações por salvar.");
              }}/>
            </label>
            <button className="action" onClick={()=>{setPrefs({...prefs,[key]:""});setState("Alterações por salvar.");}}>Limpar {i?"fim":"início"}</button>
          </div>)}
        </div>
        <button className="primary" disabled={offline} onClick={savePreferences}>Salvar preferências</button>
      </fieldset> : state!=="Carregando preferências…" && <button disabled={offline} className="action" onClick={()=>setReload(reload+1)}>Tentar novamente</button>}
      <p role={state.startsWith("Falha")?"alert":"status"}>{state}</p>
    </section>
    <section>
      <details className="space-y-4">
        <summary>Avançado</summary>
        <h2>Servidor</h2>
        <p>O site usa o próprio endereço para acessar a API. A implantação define a URL do servidor.</p>
        <output className="block">{origin}</output>
        <form onSubmit={handleSaveMoodle} className="space-y-3 border-t border-linha pt-4">
          <h2>Conexão com o Virtual2</h2>
          <label className="block">Usuário, CPF ou matrícula
            <input required value={moodleUser} autoComplete="username" onChange={e=>setMoodleUser(e.target.value)}/>
          </label>
          <label className="block">Senha do Virtual2
            <input required type={showMoodlePass?"text":"password"} autoComplete="current-password" value={moodlePass} onChange={e=>setMoodlePass(e.target.value)}/>
          </label>
          <button className="action mr-4" type="button" onClick={()=>setShowMoodlePass(!showMoodlePass)}>{showMoodlePass?"Ocultar":"Mostrar"} senha</button>
          <button type="submit" className="primary" disabled={offline || savingMoodle}>{savingMoodle?"Salvando…":"Salvar credenciais"}</button>
          {moodleMessage && <p role={moodleMessage.type==="error"?"alert":"status"}>{moodleMessage.text}</p>}
        </form>
        <form onSubmit={handleSaveAI} className="space-y-3 border-t border-linha pt-4">
          <h2>Inteligência artificial</h2>
          <label className="block">Provedor do tutor e do resumo
            <select value={selectedProvider} onChange={e=>setSelectedProvider(e.target.value)}>
              {["groq","openai","gemini","anthropic","ollama"].map(p=><option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="block">Chave de API
            <input required type={showApiKey?"text":"password"} autoComplete="off" value={apiKey} onChange={e=>setApiKey(e.target.value)}/>
          </label>
          <button className="action mr-4" type="button" onClick={()=>setShowApiKey(!showApiKey)}>{showApiKey?"Ocultar":"Mostrar"} chave</button>
          <button className="primary" type="submit" disabled={offline || savingAI}>{savingAI?"Configurando…":"Configurar IA"}</button>
          {aiMessage && <p role={aiMessage.startsWith("Erro")?"alert":"status"}>{aiMessage}</p>}
        </form>
      </details>
    </section>
  </div>;
}
