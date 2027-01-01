export type ArenaBindableAction =
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'attack'
  | 'special'
  | 'dodge'
  | 'pickup'
  | 'crouch';

export type ArenaKeybindings = Record<ArenaBindableAction, string[]>;

export const ARENA_KEYBINDINGS_STORAGE_KEY = 'gz_arena_keybindings_v2';
export const MOUSE_LEFT_CODE = 'MouseLeft';

export const DEFAULT_ARENA_KEYBINDINGS: ArenaKeybindings = {
  moveLeft: ['KeyA'],
  moveRight: ['KeyD'],
  jump: ['Space', 'KeyW'],
  attack: ['Digit7', 'Numpad7', MOUSE_LEFT_CODE],
  special: ['Digit9', 'Numpad9'],
  dodge: ['ShiftLeft', 'ShiftRight'],
  pickup: ['KeyE'],
  crouch: ['KeyS'],
};

export interface ArenaKeyActionMeta {
  action: ArenaBindableAction;
  label: string;
  hint: string;
  colorClass: string;
  allowSecondary?: boolean;
  supportsMouseLeftToggle?: boolean;
}

export const ARENA_KEY_ACTION_LIST: ReadonlyArray<ArenaKeyActionMeta> = [
  {
    action: 'moveLeft',
    label: 'תנועה שמאלה',
    hint: 'הליכה, ריצה ותנועה באוויר שמאלה',
    colorClass: 'border-slate-400/50 text-white',
  },
  {
    action: 'moveRight',
    label: 'תנועה ימינה',
    hint: 'הליכה, ריצה ותנועה באוויר ימינה',
    colorClass: 'border-slate-400/50 text-white',
  },
  {
    action: 'jump',
    label: 'קפיצה',
    hint: 'קפיצות ללא הגבלה באוויר וקפיצת קיר (שני המקשים זהים)',
    colorClass: 'border-emerald-400/50 text-emerald-300',
    allowSecondary: true,
  },
  {
    action: 'crouch',
    label: 'התכופפות',
    hint: 'התכופפות, ירידה מפלטפורמה ונפילה מהירה באוויר',
    colorClass: 'border-sky-400/50 text-sky-300',
  },
  {
    action: 'attack',
    label: 'התקפה רגילה',
    hint: 'מכות על הקרקע ובאוויר (מקלדת וגם קליק שמאלי)',
    colorClass: 'border-amber-400/50 text-amber-300',
    supportsMouseLeftToggle: true,
  },
  {
    action: 'special',
    label: 'התקפה מיוחדת',
    hint: 'מכה מיוחדת עוצמתית על הקרקע ובאוויר',
    colorClass: 'border-purple-400/50 text-purple-300',
  },
  {
    action: 'dodge',
    label: 'התחמקות / דאש',
    hint: 'תנועה מהירה להתחמקות על הקרקע ובאוויר',
    colorClass: 'border-cyan-400/50 text-cyan-300',
  },
  {
    action: 'pickup',
    label: 'איסוף נשק',
    hint: 'איסוף או החלפת נשק שנופל בזירה',
    colorClass: 'border-orange-400/50 text-orange-300',
  },
];

export function cloneDefaultKeybindings(): ArenaKeybindings {
  return {
    moveLeft: [...DEFAULT_ARENA_KEYBINDINGS.moveLeft],
    moveRight: [...DEFAULT_ARENA_KEYBINDINGS.moveRight],
    jump: [...DEFAULT_ARENA_KEYBINDINGS.jump],
    attack: [...DEFAULT_ARENA_KEYBINDINGS.attack],
    special: [...DEFAULT_ARENA_KEYBINDINGS.special],
    dodge: [...DEFAULT_ARENA_KEYBINDINGS.dodge],
    pickup: [...DEFAULT_ARENA_KEYBINDINGS.pickup],
    crouch: [...DEFAULT_ARENA_KEYBINDINGS.crouch],
  };
}

export function loadArenaKeybindings(): ArenaKeybindings {
  if (typeof window === 'undefined') return cloneDefaultKeybindings();
  try {
    const raw = window.localStorage.getItem(ARENA_KEYBINDINGS_STORAGE_KEY);
    if (!raw) return cloneDefaultKeybindings();
    const parsed = JSON.parse(raw) as Partial<Record<ArenaBindableAction, unknown>>;
    const result = cloneDefaultKeybindings();
    for (const meta of ARENA_KEY_ACTION_LIST) {
      const value = parsed[meta.action];
      if (Array.isArray(value)) {
        const cleaned = value.filter((item): item is string => typeof item === 'string' && item.length > 0);
        if (cleaned.length > 0) {
          result[meta.action] = cleaned;
        }
      }
    }
    return result;
  } catch {
    return cloneDefaultKeybindings();
  }
}

export function saveArenaKeybindings(bindings: ArenaKeybindings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ARENA_KEYBINDINGS_STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // Ignore storage quota / privacy errors safely
  }
}

export function formatKeyCode(code: string): string {
  if (code === MOUSE_LEFT_CODE) return 'קליק שמאלי';
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'Enter' || code === 'NumpadEnter') return 'ENTER';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return code.slice(6);
  return code.toUpperCase();
}

export function formatKeyCodesLabel(codes: string[]): string {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const c of codes) {
    const label = formatKeyCode(c);
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels.join(' / ');
}

export function formatKeyboardOnlyLabel(codes: string[]): string {
  const keyboardOnly = codes.filter((c) => c !== MOUSE_LEFT_CODE);
  return formatKeyCodesLabel(keyboardOnly);
}

export function isMouseLeftBound(bindings: ArenaKeybindings, action: ArenaBindableAction): boolean {
  return bindings[action].includes(MOUSE_LEFT_CODE);
}

export function toggleMouseLeftBinding(
  current: ArenaKeybindings,
  action: ArenaBindableAction,
): ArenaKeybindings {
  const next: ArenaKeybindings = {
    moveLeft: [...current.moveLeft],
    moveRight: [...current.moveRight],
    jump: [...current.jump],
    attack: [...current.attack],
    special: [...current.special],
    dodge: [...current.dodge],
    pickup: [...current.pickup],
    crouch: [...current.crouch],
  };

  if (next[action].includes(MOUSE_LEFT_CODE)) {
    const filtered = next[action].filter((c) => c !== MOUSE_LEFT_CODE);
    next[action] = filtered.length > 0 ? filtered : [...next[action]];
  } else {
    for (const meta of ARENA_KEY_ACTION_LIST) {
      if (meta.action === action) continue;
      next[meta.action] = next[meta.action].filter((c) => c !== MOUSE_LEFT_CODE);
    }
    next[action] = Array.from(new Set([...next[action], MOUSE_LEFT_CODE]));
  }
  return next;
}

export function assignArenaKey(
  current: ArenaKeybindings,
  action: ArenaBindableAction,
  newCode: string,
  slotIndex = 0,
): ArenaKeybindings {
  const next: ArenaKeybindings = {
    moveLeft: [...current.moveLeft],
    moveRight: [...current.moveRight],
    jump: [...current.jump],
    attack: [...current.attack],
    special: [...current.special],
    dodge: [...current.dodge],
    pickup: [...current.pickup],
    crouch: [...current.crouch],
  };

  const codesToBind =
    newCode === 'ShiftLeft' || newCode === 'ShiftRight'
      ? ['ShiftLeft', 'ShiftRight']
      : newCode.startsWith('Digit')
        ? [newCode, `Numpad${newCode.slice(5)}`]
        : [newCode];

  for (const meta of ARENA_KEY_ACTION_LIST) {
    if (meta.action === action) continue;
    next[meta.action] = next[meta.action].filter((c) => !codesToBind.includes(c));
  }

  if (slotIndex === 1 && action === 'jump') {
    const primary = next.jump[0] || DEFAULT_ARENA_KEYBINDINGS.jump[0];
    next.jump = Array.from(new Set([primary, ...codesToBind]));
  } else if (action === 'jump' && next.jump.length >= 2) {
    const secondary = next.jump.find((c) => !codesToBind.includes(c)) || next.jump[1];
    next.jump = Array.from(new Set([...codesToBind, secondary]));
  } else if (action === 'attack' && next.attack.includes(MOUSE_LEFT_CODE)) {
    next.attack = Array.from(new Set([...codesToBind, MOUSE_LEFT_CODE]));
  } else {
    next[action] = [...codesToBind];
  }

  return next;
}
