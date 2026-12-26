"use client";

import { useEffect } from "react";

export const installation = {event:null as (Event & {prompt():Promise<unknown>}) | null, done:false};
export default function PwaRegistrar() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Push continua opcional; falha no registro não bloqueia a aplicação.
      });
    }
    function capture(event:Event) {
      event.preventDefault();
      installation.event = event as typeof installation.event;
      window.dispatchEvent(new Event("install-change"));
    }
    function installed() {
      installation.done = true;
      installation.event = null;
      window.dispatchEvent(new Event("install-change"));
    }
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",installed);
    return ()=>{
      window.removeEventListener("beforeinstallprompt",capture);
      window.removeEventListener("appinstalled",installed);
    };
  }, []);
  return null;
}
