"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff, NotebookTabs } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useOffline } from "@/hooks/use-offline";

export default function LoginPage() {
  const { login } = useAuth();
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
    <main className="journal flex min-h-dvh flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <a className="action mb-4 gap-2" href="https://www.ifnmg.edu.br/"><NotebookTabs aria-hidden />IFNMG Assistente</a>
        <form onSubmit={submit} noValidate onInput={() => setError("")}
          className="space-y-5 rounded-foco border border-linha bg-folha p-4 sm:p-8">
          <h1>Entrar no Virtual2</h1>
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
            className="w-full rounded-campo bg-campus py-3 font-bold text-sobre-campus">{loading ? "Entrando…" : "Entrar"}</button>
        </form>
        <a className="action mt-2" href="https://virtual2.ifnmg.edu.br/">Acessar o portal Virtual2</a>
      </div>
    </main>
  );
}
