import type { ArenaMpServerMessage } from './mpTypes';

type ArenaMpListener = (msg: ArenaMpServerMessage) => void;

const listeners = new Set<ArenaMpListener>();

export function emitArenaMpMessage(event: string, payload: unknown): void {
  const msg = { event, payload } as ArenaMpServerMessage;
  for (const listener of listeners) {
    listener(msg);
  }
}

export function subscribeArenaMp(listener: ArenaMpListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
