import { Droplets, Flame, Snowflake } from 'lucide-react';
import { ELEMENT_LABELS, type CardElement } from '../types';

export const ELEMENT_STYLES: Record<
  CardElement,
  {
    label: string;
    shortLabel: string;
    badgeBg: string;
    text: string;
    border: string;
    solid: string;
    icon: typeof Flame;
    beatsLabel: string;
    losesLabel: string;
  }
> = {
  fire: {
    label: ELEMENT_LABELS.fire,
    shortLabel: 'אש',
    badgeBg: 'bg-[#1D120D]/90',
    text: 'text-[#F09A6A]',
    border: 'border-[#E07A42]/45',
    solid: '#E07A42',
    icon: Flame,
    beatsLabel: 'מנצח שלג',
    losesLabel: 'מפסיד למים',
  },
  water: {
    label: ELEMENT_LABELS.water,
    shortLabel: 'מים',
    badgeBg: 'bg-[#0B1626]/90',
    text: 'text-sky-300',
    border: 'border-sky-400/45',
    solid: '#38BDF8',
    icon: Droplets,
    beatsLabel: 'מנצח אש',
    losesLabel: 'מפסיד לשלג',
  },
  snow: {
    label: ELEMENT_LABELS.snow,
    shortLabel: 'שלג',
    badgeBg: 'bg-[#101627]/90',
    text: 'text-indigo-200',
    border: 'border-indigo-200/40',
    solid: '#A5B4FC',
    icon: Snowflake,
    beatsLabel: 'מנצח מים',
    losesLabel: 'מפסיד לאש',
  },
};

interface ElementBadgeProps {
  element: CardElement;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function ElementBadge({
  element,
  size = 'sm',
  showLabel = true,
  className = '',
}: ElementBadgeProps) {
  const meta = ELEMENT_STYLES[element] || ELEMENT_STYLES.water;
  const Icon = meta.icon;

  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] gap-1'
      : size === 'md'
        ? 'px-3 py-1 text-xs gap-1.5'
        : 'px-2 py-0.5 text-[11px] gap-1';

  const iconSize = size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  return (
    <span
      className={`inline-flex items-center rounded-md border font-medium backdrop-blur-sm whitespace-nowrap ${meta.badgeBg} ${meta.border} ${meta.text} ${sizeClasses} ${className}`}
      title={`${meta.label} · ${meta.beatsLabel}`}
    >
      <Icon className={`${iconSize} shrink-0`} aria-hidden="true" />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
}

export function ElementRulesLegend({ compact = false }: { compact?: boolean }) {
  const rules: { winner: CardElement; loser: CardElement }[] = [
    { winner: 'fire', loser: 'snow' },
    { winner: 'snow', loser: 'water' },
    { winner: 'water', loser: 'fire' },
  ];

  return (
    <div
      className={`grid ${compact ? 'grid-cols-3 gap-2' : 'sm:grid-cols-3 gap-3'}`}
      aria-label="חוקי יתרון יסודות"
    >
      {rules.map(({ winner, loser }) => {
        const w = ELEMENT_STYLES[winner];
        const l = ELEMENT_STYLES[loser];
        const WIcon = w.icon;
        const LIcon = l.icon;
        return (
          <div
            key={winner}
            className={`rounded-xl border border-white/[0.08] bg-[#07090F]/80 ${
              compact ? 'px-2.5 py-2' : 'px-4 py-3'
            } flex items-center justify-center gap-2 text-xs`}
          >
            <span className={`inline-flex items-center gap-1 font-semibold ${w.text}`}>
              <WIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {w.label}
            </span>
            <span className="text-slate-500 font-medium" aria-label="מנצח את">
              גובר על
            </span>
            <span className={`inline-flex items-center gap-1 font-medium ${l.text}`}>
              <LIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {l.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
