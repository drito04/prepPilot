export const dsaPath = '/practice/dsa';
export const twoSumProblemId = 'b1700000-0000-4000-8000-000000000001';

export function isDsaQuestionPath(path: string) {
  return /^\/practice\/dsa\/[a-z0-9-]+\/?$/.test(path);
}

export function codingProblemSlugs(problems: readonly { id: string; title: string }[]) {
  const bases = problems.map(problem => problem.title.normalize('NFKD').replace(/\p{Mark}/gu, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'problem');
  const counts = new Map<string, number>();
  for (const base of bases) counts.set(base, (counts.get(base) ?? 0) + 1);
  return new Map(problems.map((problem, index) => {
    const base = bases[index];
    if (problem.id === twoSumProblemId) return [problem.id, 'two-sum'];
    return [problem.id, counts.get(base) === 1 && base !== 'two-sum' ? base : `${base}--${problem.id}`];
  }));
}
