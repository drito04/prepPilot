const tones: Record<string, string> = {
  EASY: 'border-green-300 bg-green-50 text-green-800',
  MEDIUM: 'border-brand-500/35 bg-brand-50 text-brand-700',
  HARD: 'border-red-300 bg-red-50 text-red-700',
};

export function CodingDifficulty({ difficulty }: { difficulty?: string }) {
  if (!difficulty) return null;
  const level = difficulty.toUpperCase();
  const label = level[0] + level.slice(1).toLowerCase();
  return <span className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[level] ?? 'border-slate-200 text-slate-600'}`}>{label}</span>;
}
