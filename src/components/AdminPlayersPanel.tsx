import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, History, Search, Trash2, X } from 'lucide-react';
import { GameCoinIcon } from './GameCoinIcon';
import { DojoBeltGraphic } from './CardJitsuBeltVisual';
import { useAdminDraft } from './admin/AdminDraftContext';
import { api } from '../lib/api';
import {
  BELT_MAP,
  CARD_JITSU_BELTS,
  type CardJitsuBeltId,
  type DojoProgressData,
} from '../game/cardJitsu/rules';
import type { AdminCurrencyLog, FullGameState, UserPrivate } from '../types';

interface AdminPlayersPanelProps {
  onStateUpdated: (state: FullGameState) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

type CurrencyMode = 'add' | 'remove' | 'set';

export function AdminPlayersPanel({ onToast }: AdminPlayersPanelProps) {
  const { draft, users: draftUsers, applyUpdate } = useAdminDraft();
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<AdminCurrencyLog[]>([]);
  const [selectedUid, setSelectedUid] = useState<string>('');
  const [mode, setMode] = useState<CurrencyMode>('add');
  const [amount, setAmount] = useState(100);
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dojoProgress, setDojoProgress] = useState<DojoProgressData | null>(null);
  const [beltLoading, setBeltLoading] = useState(false);
  const [beltSaving, setBeltSaving] = useState(false);
  const [selectedBeltId, setSelectedBeltId] = useState<CardJitsuBeltId>('none');
  const [beltFeedback, setBeltFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      const res = await api.adminCurrencyLogs();
      setLogs(res.logs);
    } catch {
      // Non-blocking audit log fetch
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const queuedAdjustments = draft?.currencyAdjustments || [];

  // Project live balances by replaying pending draft adjustments on top of baseline user coins
  const projectedBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of draftUsers) {
      map.set(u.uid, Number(u.coins || 0));
    }
    for (const adj of queuedAdjustments) {
      const cur = map.get(adj.targetUid);
      if (cur === undefined) continue;
      const next = adj.mode === 'add' ? cur + adj.amount : adj.mode === 'remove' ? cur - adj.amount : adj.amount;
      map.set(adj.targetUid, next);
    }
    return map;
  }, [draftUsers, queuedAdjustments]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return draftUsers;
    return draftUsers.filter((u) => u.username.toLowerCase().includes(q));
  }, [draftUsers, search]);

  const selectedUser: UserPrivate | null = useMemo(() => {
    if (selectedUid) {
      return draftUsers.find((u) => u.uid === selectedUid) || filteredUsers[0] || null;
    }
    return filteredUsers[0] || draftUsers[0] || null;
  }, [draftUsers, filteredUsers, selectedUid]);

  const selectedProjectedCoins = selectedUser
    ? (projectedBalances.get(selectedUser.uid) ?? selectedUser.coins)
    : 0;

  useEffect(() => {
    const uid = selectedUser?.uid;
    if (!uid) {
      setDojoProgress(null);
      setBeltFeedback(null);
      return;
    }
    let active = true;
    setBeltLoading(true);
    setBeltFeedback(null);
    void api
      .adminGetUserDojoBelt(uid)
      .then((res) => {
        if (!active) return;
        setDojoProgress(res.progress);
        setSelectedBeltId(res.progress.beltId);
      })
      .catch((err) => {
        if (!active) return;
        setDojoProgress(null);
        setBeltFeedback({
          tone: 'error',
          text: err instanceof Error ? err.message : 'לא ניתן לטעון את חגורת הדוג׳ו של השחקן.',
        });
      })
      .finally(() => {
        if (active) setBeltLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUser?.uid]);

  const handleSaveDojoBelt = async () => {
    if (!selectedUser || !dojoProgress || beltSaving) return;
    if (selectedBeltId === dojoProgress.beltId) return;
    setBeltSaving(true);
    setBeltFeedback(null);
    try {
      const res = await api.adminSetUserDojoBelt(selectedUser.uid, selectedBeltId);
      setDojoProgress(res.progress);
      setSelectedBeltId(res.progress.beltId);
      const newLabel = BELT_MAP[res.progress.beltId]?.label || res.progress.beltId;
      const msg = `חגורת הדוג׳ו של ${res.username} עודכנה ל${newLabel} ונשמרה במסד הנתונים.`;
      setBeltFeedback({ tone: 'success', text: msg });
      onToast('success', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'שגיאה בשמירת חגורת הדוג׳ו.';
      setBeltFeedback({ tone: 'error', text: msg });
      onToast('error', msg);
    } finally {
      setBeltSaving(false);
    }
  };

  const previewNewBalance = (() => {
    if (!selectedUser) return 0;
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (mode === 'add') return selectedProjectedCoins + n;
    if (mode === 'remove') return selectedProjectedCoins - n;
    return n;
  })();

  const handleQueueCurrency = () => {
    if (!selectedUser) return;
    const cleanAmount = Math.round(Number(amount) || 0);
    if ((mode === 'add' || mode === 'remove') && cleanAmount <= 0) {
      onToast('error', 'יש להזין סכום גדול מ-0.');
      return;
    }
    if (previewNewBalance < 0) {
      onToast('error', 'לא ניתן להוריד יתרת שחקן מתחת ל-0 מטבעות.');
      return;
    }
    if (previewNewBalance > 100_000_000) {
      onToast('error', 'היתרה המרבית המותרת היא 100,000,000 מטבעות.');
      return;
    }

    const effectiveReason =
      reason.trim() ||
      (mode === 'add' ? 'תוספת מנהל' : mode === 'remove' ? 'הפחתת מנהל' : 'קביעת יתרה על ידי מנהל');

    const entry = {
      id: `adj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      targetUid: selectedUser.uid,
      targetUsername: selectedUser.username,
      mode,
      amount: cleanAmount,
      reason: effectiveReason,
      createdAt: Date.now(),
    };

    applyUpdate(`עדכון מטבעות (טיוטה): ${selectedUser.username}`, (prev) => ({
      ...prev,
      currencyAdjustments: [...prev.currencyAdjustments, entry],
    }));

    onToast(
      'info',
      `נוסף שינוי מטבעות לטיוטה עבור ${selectedUser.username}. יבוצע בפועל רק באישור היציאה.`,
    );
    setConfirmOpen(false);
    setReason('');
  };

  const handleRemoveQueued = (id: string) => {
    applyUpdate('הסרת שינוי מטבעות ממתין', (prev) => ({
      ...prev,
      currencyAdjustments: prev.currencyAdjustments.filter((a) => a.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Player Search & List */}
        <section className="lg:col-span-7 rounded-2xl gz-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg text-white">חיפוש וניהול שחקנים</h2>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="חפש לפי שם משתמש..."
                className="gz-input pr-9 pl-7 py-2 text-xs w-56"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                  aria-label="נקה חיפוש"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            {filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">לא נמצאו שחקנים תואמים.</div>
            ) : (
              <table className="w-full text-sm text-right">
                <thead className="bg-[#07090F]/80 text-xs text-slate-400 border-b border-white/[0.08]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">שם משתמש</th>
                    <th scope="col" className="px-4 py-3 font-medium">רמה</th>
                    <th scope="col" className="px-4 py-3 font-medium">מטבעות</th>
                    <th scope="col" className="px-4 py-3 font-medium">תפקיד</th>
                    <th scope="col" className="px-4 py-3 font-medium">פעולה</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredUsers.map((u) => {
                    const active = selectedUser?.uid === u.uid;
                    const projected = projectedBalances.get(u.uid) ?? u.coins;
                    const hasPending = projected !== u.coins || queuedAdjustments.some((a) => a.targetUid === u.uid);
                    return (
                      <tr
                        key={u.uid}
                        onClick={() => setSelectedUid(u.uid)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[#182135]' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="px-4 py-3 font-num font-medium text-white" dir="ltr">
                          {u.username}
                        </td>
                        <td className="px-4 py-3 font-num text-blue-300">{u.level || 1}</td>
                        <td className="px-4 py-3 font-num font-semibold text-[#E5C17B]">
                          <div className="inline-flex items-center gap-1.5">
                            <GameCoinIcon className="w-4 h-4" />
                            <span>{projected.toLocaleString('he-IL')}</span>
                            {hasPending && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-sans">
                                טיוטה
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className={u.role === 'admin' ? 'text-[#E5C17B]' : 'text-slate-400'}>
                            {u.role === 'admin' ? 'מנהל' : 'שחקן'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedUid(u.uid);
                            }}
                            className="gz-btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            נהל יתרה
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Side Management Cards (Currency + Dojo Belt) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Currency Adjustment Card */}
          <section className="rounded-2xl gz-surface p-5 space-y-4">
          <h2 className="font-display text-lg text-white flex items-center gap-2">
            <GameCoinIcon className="w-5 h-5" />
            ניהול מטבעות לשחקן (טיוטה)
          </h2>

          {!selectedUser ? (
            <p className="text-sm text-slate-400 py-6 text-center">בחר שחקן מהרשימה כדי לתכנן עדכון יתרה.</p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#07090F] border border-white/[0.08] p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">שחקן נבחר</div>
                  <div className="font-num font-bold text-white text-base" dir="ltr">
                    {selectedUser.username}
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-xs text-slate-400">
                    {selectedProjectedCoins !== selectedUser.coins ? 'יתרה צפויה (בטיוטה)' : 'יתרה נוכחית'}
                  </div>
                  <div className="font-num font-bold text-[#E5C17B] text-xl inline-flex items-center gap-1.5">
                    <GameCoinIcon className="w-5 h-5" />
                    {selectedProjectedCoins.toLocaleString('he-IL')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#07090F] border border-white/[0.08]">
                {[
                  { id: 'add' as CurrencyMode, label: 'הוסף' },
                  { id: 'remove' as CurrencyMode, label: 'הורד' },
                  { id: 'set' as CurrencyMode, label: 'קבע בדיוק' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      mode === opt.id
                        ? 'bg-[#182135] text-[#E5C17B] border border-[#D4A853]/40'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="block space-y-1.5 text-xs text-slate-300">
                <span>{mode === 'set' ? 'יתרה חדשה' : 'כמות מטבעות'}</span>
                <input
                  type="number"
                  min={mode === 'set' ? 0 : 1}
                  max={10000000}
                  step={1}
                  value={amount}
                  onChange={(e) => setAmount(Math.round(Number(e.target.value) || 0))}
                  className="gz-input w-full px-3.5 py-2.5 text-sm font-num"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {[50, 100, 500, 1000, 5000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(preset)}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[11px] text-slate-300 font-num cursor-pointer"
                  >
                    {preset.toLocaleString('he-IL')}
                  </button>
                ))}
              </div>

              <label className="block space-y-1.5 text-xs text-slate-300">
                <span>סיבת העדכון (תישמר ביומן הפעולות)</span>
                <input
                  type="text"
                  maxLength={200}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="למשל: פרס תחרות / תיקון שגיאה / בונוס מנהל"
                  className="gz-input w-full px-3.5 py-2.5 text-xs"
                />
              </label>

              <div
                className={`rounded-xl p-3 border text-xs flex items-center justify-between font-num ${
                  previewNewBalance < 0
                    ? 'bg-rose-950/25 border-rose-500/40 text-rose-300'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-200'
                }`}
              >
                <span>יתרה צפויה לאחר העדכון:</span>
                <span className="font-bold text-sm inline-flex items-center gap-1.5">
                  <GameCoinIcon className="w-4 h-4" />
                  {previewNewBalance.toLocaleString('he-IL')}
                </span>
              </div>

              <button
                type="button"
                disabled={
                  previewNewBalance < 0 ||
                  ((mode === 'add' || mode === 'remove') && amount <= 0)
                }
                onClick={() => setConfirmOpen(true)}
                className="gz-btn-gold w-full min-h-[44px] py-2.5 text-sm disabled:opacity-45 disabled:cursor-not-allowed"
              >
                הוסף עדכון יתרה לטיוטה
              </button>
            </div>
          )}
        </section>

        {/* Dojo Belt Management Card */}
        <section className="rounded-2xl gz-surface p-5 space-y-4">
          <h2 className="font-display text-lg text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#D4A853]" aria-hidden="true" />
            שינוי חגורת דוג׳ו
          </h2>

          {!selectedUser ? (
            <p className="text-sm text-slate-400 py-4 text-center">בחר שחקן מהרשימה כדי לשנות את חגורת הדוג׳ו שלו.</p>
          ) : beltLoading ? (
            <p className="text-sm text-slate-400 py-4 text-center">טוען נתוני דוג׳ו...</p>
          ) : (
            <div className="space-y-4">
              {/* Current Belt Readout */}
              <div className="rounded-xl bg-[#07090F] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">חגורה נוכחית</div>
                  <div className="font-semibold text-white text-sm mt-0.5 truncate">
                    {dojoProgress ? BELT_MAP[dojoProgress.beltId]?.label : 'לא ידוע'}
                  </div>
                  {dojoProgress?.isNinja && (
                    <div className="text-[11px] text-amber-300 mt-0.5">תואר נינג׳ה פתוח (יישמר)</div>
                  )}
                </div>
                {dojoProgress && (
                  <div className="shrink-0 flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full border border-white/25"
                      style={{ backgroundColor: BELT_MAP[dojoProgress.beltId]?.colorHex }}
                    />
                    <DojoBeltGraphic
                      beltId={dojoProgress.beltId}
                      size="sm"
                      isNinja={dojoProgress.isNinja}
                    />
                  </div>
                )}
              </div>

              {/* Belt Selector (directly from Card-Jitsu CARD_JITSU_BELTS) */}
              <label className="block space-y-1.5 text-xs text-slate-300">
                <span>בחר חגורת דוג׳ו חדשה</span>
                <select
                  value={selectedBeltId}
                  onChange={(e) => {
                    setSelectedBeltId(e.target.value as CardJitsuBeltId);
                    setBeltFeedback(null);
                  }}
                  disabled={beltSaving || !dojoProgress}
                  className="gz-input w-full px-3.5 py-2.5 text-sm bg-[#0B0F19] text-white cursor-pointer disabled:opacity-50"
                >
                  {CARD_JITSU_BELTS.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[#0B0F19] text-white">
                      {b.order === 0 ? b.label : `${b.order}. ${b.label}`}
                    </option>
                  ))}
                </select>
              </label>

              {/* Visual Color Strip Quick Picker */}
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="בחירת צבע חגורה">
                {CARD_JITSU_BELTS.map((b) => {
                  const active = selectedBeltId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      title={b.label}
                      aria-label={b.label}
                      aria-pressed={active}
                      disabled={beltSaving || !dojoProgress}
                      onClick={() => {
                        setSelectedBeltId(b.id);
                        setBeltFeedback(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                        active
                          ? 'bg-[#182135] border-[#D4A853] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: b.colorHex }}
                      />
                      <span>{b.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Belt Preview */}
              {dojoProgress && (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-slate-400">תצוגה מקדימה: </span>
                    <span className="text-white font-semibold">{BELT_MAP[selectedBeltId]?.label}</span>
                  </div>
                  <DojoBeltGraphic
                    beltId={selectedBeltId}
                    size="sm"
                    isNinja={selectedBeltId === 'black' && dojoProgress.isNinja}
                  />
                </div>
              )}

              {beltFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3 py-2 text-xs flex items-center gap-2 ${
                    beltFeedback.tone === 'success'
                      ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {beltFeedback.tone === 'success' && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  )}
                  <span>{beltFeedback.text}</span>
                </div>
              )}

              <button
                type="button"
                disabled={
                  beltSaving ||
                  !dojoProgress ||
                  selectedBeltId === dojoProgress.beltId
                }
                onClick={() => void handleSaveDojoBelt()}
                className="gz-btn-gold w-full min-h-[44px] py-2.5 text-sm disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {beltSaving ? 'שומר חגורה...' : 'שמור חגורה'}
              </button>
              <p className="text-[11px] text-slate-400">
                השינוי נשמר מיד במסד הנתונים ומסתנכרן עם הדוג׳ו ופרופיל השחקן ללא איפוס הישגים או ניצחונות.
              </p>
            </div>
          )}
        </section>
        </div>
      </div>

      {/* Pending Draft Adjustments */}
      {queuedAdjustments.length > 0 && (
        <section className="rounded-2xl gz-surface border-amber-400/35 p-5 space-y-3">
          <h3 className="font-display text-base text-amber-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-300" aria-hidden="true" />
            שינויי מטבעות ממתינים לשמירה ביציאה ({queuedAdjustments.length})
          </h3>
          <div className="space-y-2">
            {queuedAdjustments.map((adj) => (
              <div
                key={adj.id}
                className="rounded-xl bg-[#07090F]/80 border border-amber-400/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-num font-bold text-white" dir="ltr">
                    {adj.targetUsername}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-semibold ${
                      adj.mode === 'add'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : adj.mode === 'remove'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    {adj.mode === 'add'
                      ? `+${adj.amount.toLocaleString('he-IL')}`
                      : adj.mode === 'remove'
                        ? `-${adj.amount.toLocaleString('he-IL')}`
                        : `= ${adj.amount.toLocaleString('he-IL')}`}
                  </span>
                  <span className="text-slate-300">{adj.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveQueued(adj.id)}
                  className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  הסר
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Audit Log Table */}
      <section className="rounded-2xl gz-surface p-5 space-y-3">
        <h3 className="font-display text-base text-white flex items-center gap-2">
          <History className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
          יומן שינויי מטבעות שנשמרו בעבר ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">עדיין לא נרשמו שינויי מטבעות ידניים.</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#07090F]/80 text-slate-400 border-b border-white/[0.08]">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">זמן</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">מנהל</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">שחקן</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">לפני ← אחרי</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">שינוי</th>
                  <th scope="col" className="px-3.5 py-2.5 font-medium">סיבה</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="px-3.5 py-2.5 text-slate-400 font-num whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('he-IL')}
                    </td>
                    <td className="px-3.5 py-2.5 text-sky-300 font-num" dir="ltr">
                      {log.adminUsername}
                    </td>
                    <td className="px-3.5 py-2.5 text-white font-num" dir="ltr">
                      {log.targetUsername}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300 font-num whitespace-nowrap">
                      {log.previousBalance.toLocaleString('he-IL')} ←{' '}
                      {log.newBalance.toLocaleString('he-IL')}
                    </td>
                    <td
                      className={`px-3.5 py-2.5 font-num font-bold whitespace-nowrap ${
                        log.amountChanged >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {log.amountChanged >= 0 ? '+' : ''}
                      {log.amountChanged.toLocaleString('he-IL')}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300">{log.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Confirmation Dialog (queues to draft) */}
      {confirmOpen && selectedUser ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl gz-surface border-[#D4A853]/45 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl text-white">הוספת עדכון מטבעות לטיוטה</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              העדכון עבור{' '}
              <strong className="text-white font-num" dir="ltr">
                {selectedUser.username}
              </strong>{' '}
              יתווסף לטיוטה ויישמר במסד הנתונים רק כשתאשר יציאה ושמירה מלוח הניהול.
            </p>
            <div className="rounded-xl bg-[#07090F] border border-white/[0.08] p-3.5 space-y-1.5 text-xs font-num">
              <div className="flex justify-between">
                <span className="text-slate-400">יתרה נוכחית (כולל טיוטה):</span>
                <span className="text-white inline-flex items-center gap-1">
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  {selectedProjectedCoins.toLocaleString('he-IL')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">יתרה צפויה:</span>
                <span className="text-[#E5C17B] font-bold inline-flex items-center gap-1">
                  <GameCoinIcon className="w-3.5 h-3.5" />
                  {previewNewBalance.toLocaleString('he-IL')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">שינוי:</span>
                <span
                  className={
                    previewNewBalance - selectedProjectedCoins >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {previewNewBalance - selectedProjectedCoins >= 0 ? '+' : ''}
                  {(previewNewBalance - selectedProjectedCoins).toLocaleString('he-IL')}
                </span>
              </div>
              {reason.trim() ? (
                <div className="flex justify-between pt-1 border-t border-white/[0.06] font-sans">
                  <span className="text-slate-400">סיבה:</span>
                  <span className="text-slate-200">{reason.trim()}</span>
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="gz-btn-secondary px-4 py-2 text-xs"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={handleQueueCurrency}
                className="gz-btn-gold px-4 py-2 text-xs"
              >
                הוסף לטיוטה
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
