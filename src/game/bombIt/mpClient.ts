import type {
  BombItLobbySnapshot,
  BombItRewardPayload,
  BombItSnapshot,
} from './types';

export type BombItMpServerEvent =
  | { event: 'bombit:queue'; payload: { inQueue: boolean; count: number; target: number } }
  | { event: 'bombit:lobby'; payload: BombItLobbySnapshot | null }
  | { event: 'bombit:state'; payload: BombItSnapshot }
  | { event: 'bombit:reward'; payload: BombItRewardPayload }
  | { event: 'bombit:error'; payload: { error: string } }
  | { event: 'bombit:left'; payload: { reason?: string } };

type BombItMpListener = (msg: BombItMpServerEvent) => void;

const listeners = new Set<BombItMpListener>();

export function emitBombItMpMessage(event: string, payload: unknown): void {
  const msg = { event, payload } as BombItMpServerEvent;
  for (const listener of listeners) {
    listener(msg);
  }
}

export function subscribeBombItMp(listener: BombItMpListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
