export function canClaimDaily(lastClaimMs?: number | null): { ready: boolean; nextMs: number } {
  if (!lastClaimMs) return { ready: true, nextMs: 0 };
  const waitMs = 20 * 60 * 60 * 1000;
  const remaining = lastClaimMs + waitMs - Date.now();
  return { ready: remaining <= 0, nextMs: Math.max(0, remaining) };
}

export function validateUsernameClient(raw: string): string | null {
  const cleaned = raw.trim();
  if (cleaned.length < 3 || cleaned.length > 24) {
    return 'שם המשתמש חייב להכיל בין 3 ל-24 תווים.';
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    return 'השתמש באותיות אנגליות, ספרות, מקף או קו תחתון בלבד.';
  }
  return null;
}

export function validatePasswordClient(raw: string): string | null {
  if (raw.length < 6 || raw.length > 128) {
    return 'הסיסמה חייבת להכיל לפחות 6 תווים.';
  }
  return null;
}
