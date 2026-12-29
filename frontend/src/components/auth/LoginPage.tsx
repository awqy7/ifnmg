"use client";

import { useRef, useState } from "react";
import { Almanac } from "../layout/Almanac";
import { Eye, EyeOff, ArrowRight, ArrowUpRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/use-offline";

export default function LoginPage() {
  const { login, busyServer } = useAuth();
  const offline = useOffline();
  const username = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || offline) return;
    const name = username.current!.value;
    const secret = password.current!.value;
    if (!name.trim() || !secret) {
      setError(!name.trim() ? "Informe seu usuário do Virtual2." : "Informe sua senha.");
      (!name.trim() ? username : password).current?.focus();
      return;
    }
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      await login(name, secret);
    } catch (reason) {
      setError(reason instanceof TypeError ? "Falha de conexão. Confira a rede e tente novamente."
        : reason instanceof Error ? reason.message : "Confira seu usuário e senha e tente novamente.");
      password.current?.focus();
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="journal sign-in">
      <div className="book-cover">
        <a className="masthead" href="https://www.ifnmg.edu.br/"><span className="brand-mark" aria-hidden="true" /><span>IFNMG <em>Assistente</em></span></a>
        <div className="book-title">
          <p>Sua agenda.<br/><em>Seu ritmo.</em></p>
          <Almanac />
        </div>
      </div>
      <div className="login-form">
        {busyServer ? <div className="space-y-5">
          <h1>Servidor ocupado</h1>
          <p role="status" className="text-grafite">Não foi possível verificar sua sessão. Aguarde um pouco antes de tentar novamente.</p>
          <button className="primary w-full" onClick={() => window.location.reload()}>Tentar novamente</button>
        </div> : <form onSubmit={submit} noValidate onInput={() => setError("")}
          className="space-y-5">
          <div><h1>Entrar no Virtual2</h1>
          <p className="mt-2 text-grafite">Use sua conta do IFNMG para acompanhar as atividades e os prazos das suas disciplinas.</p></div>
          <label className="block">Usuário
            <input ref={username} required autoComplete="username" autoCapitalize="none" spellCheck={false} name="username" />
          </label>
          <div>
            <label htmlFor="password">Senha</label>
            <div className="relative">
              <input id="password" name="password" ref={password} required autoComplete="current-password"
                className="pr-14" type={visible ? "text" : "password"} />
              <button type="button" className="absolute inset-y-0 right-1 grid place-items-center text-campus"
                aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>
          {(offline || error) && <p role="alert">{offline ? "Sem conexão. Reconecte-se para entrar." : error}</p>}
          <button type="submit" disabled={loading || offline} aria-live="polite"
            className="primary w-full">{loading ? "Entrando…" : "Entrar"} <ArrowRight size={18}/></button>
        </form>}
        <a className="action mt-4 gap-2" href="https://virtual2.ifnmg.edu.br/">Acessar o portal Virtual2 <ArrowUpRight size={16} /></a>
      </div>
    </main>
  );
}
