export function bootAction(permission: NotificationPermission, subscribed: boolean, preference: string | null) {
  if (permission === "denied") return "blocked";
  if (preference === "off") return "off";
  if (permission === "default") return preference ? "off" : "invite";
  return subscribed ? "sync" : "subscribe";
}

export function matches(sub: PushSubscription, key: Uint8Array) {
  const stored = sub.options.applicationServerKey;
  if (!stored) return false;
  const bytes = new Uint8Array(stored);
  return bytes.length === key.length && bytes.every((v,i) => v === key[i]);
}

export async function connect(manager: PushManager, key: Uint8Array<ArrayBuffer>,
  current: PushSubscription | null, save: (data: PushSubscriptionJSON) => Promise<unknown>) {
  // No await before subscribe on the gesture path.
  const sub = current ?? await manager.subscribe({userVisibleOnly:true, applicationServerKey:key});
  try {
    await save(sub.toJSON());
  } catch (error) {
    if (!current) await sub.unsubscribe();
    throw error;
  }
  return sub;
}
