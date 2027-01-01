export type BombItControlAction = 'up' | 'down' | 'left' | 'right' | 'bomb' | 'punch' | 'kick';

export type BombItControlsMap = Record<BombItControlAction, string[]>;

export const BOMB_IT_CONTROL_ACTIONS: BombItControlAction[] = [
  'up',
  'down',
  'left',
  'right',
  'bomb',
  'punch',
  'kick',
];

export const DEFAULT_BOMB_IT_CONTROLS: BombItControlsMap = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  bomb: ['Space'],
  punch: ['KeyF'],
  kick: ['KeyG'],
};

export const BOMB_IT_CONTROL_META: Record<
  BombItControlAction,
  { label: string; desc: string; group: 'move' | 'action'; maxKeys: number }
> = {
  up: { label: 'תנועה למעלה', desc: 'אפשר להגדיר כמה מקשים במקביל', group: 'move', maxKeys: 3 },
  down: { label: 'תנועה למטה', desc: 'אפשר להגדיר כמה מקשים במקביל', group: 'move', maxKeys: 3 },
  left: { label: 'תנועה שמאלה', desc: 'אפשר להגדיר כמה מקשים במקביל', group: 'move', maxKeys: 3 },
  right: { label: 'תנועה ימינה', desc: 'אפשר להגדיר כמה מקשים במקביל', group: 'move', maxKeys: 3 },
  bomb: { label: 'הנחת פצצה', desc: 'מניח פצצה על המשבצת הנוכחית', group: 'action', maxKeys: 2 },
  punch: { label: 'אגרוף', desc: 'הודף פצצות מעל מכשולים או מרחיק יריבים', group: 'action', maxKeys: 2 },
  kick: { label: 'בעיטה', desc: 'בועט בפצצה כדי שתחליק בזירה', group: 'action', maxKeys: 2 },
};

const FORBIDDEN_CODES = new Set([
  'Escape',
  'Tab',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
]);

export function cloneControlsMap(src: BombItControlsMap): BombItControlsMap {
  return {
    up: [...src.up],
    down: [...src.down],
    left: [...src.left],
    right: [...src.right],
    bomb: [...src.bomb],
    punch: [...src.punch],
    kick: [...src.kick],
  };
}

export function isAllowedControlCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  if (code.length < 1 || code.length > 24) return false;
  if (FORBIDDEN_CODES.has(code)) return false;
  return /^[A-Za-z0-9]+$/.test(code);
}

export function formatKeyCode(code: string): string {
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'Space') return 'SPACE';
  if (code === 'Enter' || code === 'NumpadEnter') return 'ENTER';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}

export function validateBombItControls(
  raw: unknown,
): { ok: true; controls: BombItControlsMap } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'מבנה הגדרות השליטה אינו תקין.' };
  }
  const obj = raw as Record<string, unknown>;
  const result = cloneControlsMap(DEFAULT_BOMB_IT_CONTROLS);
  const usedBy = new Map<string, BombItControlAction>();

  for (const action of BOMB_IT_CONTROL_ACTIONS) {
    const arr = obj[action];
    if (!Array.isArray(arr) || arr.length === 0) {
      return {
        ok: false,
        error: `חובה להגדיר לפחות מקש אחד לפעולה "${BOMB_IT_CONTROL_META[action].label}".`,
      };
    }
    const maxKeys = BOMB_IT_CONTROL_META[action].maxKeys;
    const deduped: string[] = [];
    for (const item of arr) {
      if (typeof item !== 'string' || !isAllowedControlCode(item)) {
        return {
          ok: false,
          error: `המקש שנבחר לפעולה "${BOMB_IT_CONTROL_META[action].label}" אינו זמין לשימוש.`,
        };
      }
      if (deduped.includes(item)) continue;
      const existingAction = usedBy.get(item);
      if (existingAction && existingAction !== action) {
        return {
          ok: false,
          error: `המקש ${formatKeyCode(item)} כבר מוגדר עבור "${BOMB_IT_CONTROL_META[existingAction].label}". יש לבחור מקש אחר.`,
        };
      }
      usedBy.set(item, action);
      deduped.push(item);
      if (deduped.length >= maxKeys) break;
    }
    if (deduped.length === 0) {
      return {
        ok: false,
        error: `חובה להגדיר לפחות מקש אחד לפעולה "${BOMB_IT_CONTROL_META[action].label}".`,
      };
    }
    result[action] = deduped;
  }

  return { ok: true, controls: result };
}
