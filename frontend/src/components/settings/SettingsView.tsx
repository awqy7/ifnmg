"use client";

import { Sun, Moon, Monitor } from "lucide-react";
import { PushSettings } from "@/components/Push";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, moodleApi, chatApi, notificationsApi } from "@/lib/api";
import { useOffline } from "@/hooks/use-offline";

const themes = [
  { id: "system", name: "Sistema", icon: Monitor },
  { id: "light", name: "Claro", icon: Sun },
  { id: "dark", name: "Escuro", icon: Moon },
];

const quietDefaults = { quiet_start: "22:00", quiet_end: "07:00" } as const;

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
  const [origin,setOrigin] = useState("");
  const [prefs,setPrefs] = useState<Record<string,boolean|string>>();
  const [state,setState] = useState("");
  const [reload,setReload] = useState(0);

  useEffect(()=>{
    setOrigin(location.origin);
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
    document.documentElement.setAttribute("data-theme", value);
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
      const fields = Object.entries(prefs).filter(([key])=>Object.hasOwn(reminders, key));
      const settings = {
        ...Object.fromEntries(fields),
        quiet_start: prefs.quiet_start || quietDefaults.quiet_start,
        quiet_end: prefs.quiet_end || quietDefaults.quiet_end,
      };
      await notificationsApi.updateSettings(settings);
      // A API antiga confirma o PUT mesmo quando não persiste o JSON.
      const saved = await notificationsApi.getSettings();
      if (Object.entries(settings).some(([key, value]) => saved[key] !== value)) {
        setState("Falha ao confirmar os avisos. O servidor não manteve as alterações. Suas escolhas continuam nesta tela.");
        return;
      }
      setPrefs(saved);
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

  return <div className="journal settings">
    <h1>Ajustes</h1>
    {offline && <p role="status">Sem conexão. Reconecte para salvar as preferências na conta.</p>}
    <section>
      <h2>Aparência</h2>
      <fieldset className="theme-options" disabled={sync==="Sincronizando…"}>
        <legend className="sr-only">Tema</legend>
        {themes.map(({ id, name, icon: Icon }) => <label key={id}>
          <input className="sr-only" type="radio" name="tema" value={id}
            checked={theme===id} onChange={()=>changeTheme(id)} />
          <Icon size={17} aria-hidden />{name}
        </label>)}
      </fieldset>
      <p className="mt-3 text-sm text-grafite">Claro e Escuro ficam salvos na sua conta. Sistema acompanha o tema deste aparelho.</p>
      <p role="status">{sync}</p>
      {sync.includes("Falha") && <button className="action" disabled={offline} onClick={()=>changeTheme(theme)}>Tentar sincronizar</button>}
    </section>
    <section>
      <PushSettings />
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
        <p>Silenciar avisos no horário de Brasília</p>
        <p className="text-sm text-grafite">Campos vazios voltam ao padrão das 22h às 7h. Para receber avisos a qualquer hora, use o mesmo horário nos dois campos.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["quiet_start","quiet_end"] as const).map((key,i)=><div key={key}>
            <label>{i?"Fim":"Início"}
              <input type="time" value={String(prefs[key] || "")} onChange={e=>{
                setPrefs({...prefs,[key]:e.target.value});setState("Alterações por salvar.");
              }}/>
            </label>
            <button className="action" type="button" onClick={()=>{
              setPrefs({...prefs,[key]:quietDefaults[key]});
              setState("Alterações por salvar.");
            }}>Restaurar {i?"fim":"início"} ({quietDefaults[key]})</button>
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
