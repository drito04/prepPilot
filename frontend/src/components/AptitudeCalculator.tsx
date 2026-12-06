import { useState } from 'react';

type Operator = '+' | '−' | '×' | '÷';

const operations: Record<Operator, (a: number, b: number) => number> = {
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  '÷': (a, b) => a / b,
};

interface CalculatorState {
  display: string;
  stored: number;
  operator: Operator | null;
  replace: boolean;
}

const initial: CalculatorState = { display: '0', stored: 0, operator: null, replace: true };
const keys = ['AC', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '='];
const labels: Record<string, string> = {
  AC: 'All clear', '±': 'Change sign', '%': 'Percent', '÷': 'Divide',
  '×': 'Multiply', '−': 'Subtract', '+': 'Add', '.': 'Decimal point', '=': 'Equals',
};

function format(value: number) {
  return Number.isFinite(value) ? String(Number(value.toPrecision(12))) : 'Error';
}

function pressKey(state: CalculatorState, key: string): CalculatorState {
  if (key === 'AC') return initial;
  if (state.display === 'Error') {
    return /^[0-9.]$/.test(key) ? pressKey(initial, key) : state;
  }
  const value = Number(state.display);

  if (key === '±' || key === '%') {
    if (state.operator && state.replace) return state;
    return { ...state, display: format(key === '±' ? -value : value / 100), replace: false };
  }
  if (key === '=' || Object.hasOwn(operations, key)) {
    if (key === '=' && (!state.operator || state.replace)) return state;
    const total = state.operator && !state.replace ? operations[state.operator](state.stored, value) : value;
    return {
      display: format(total),
      stored: total,
      operator: key === '=' ? null : key as Operator,
      replace: true,
    };
  }

  const digits = state.replace ? '0' : state.display;
  if (key === '.' && digits.includes('.')) return state;
  if (digits.length >= 14) return state;
  const display = digits === '0' && key !== '.' ? key : digits + key;
  return { ...state, display, replace: false };
}

export function AptitudeCalculator() {
  const [state, setState] = useState(initial);

  return (
    <details className="relative">
      <summary className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium">
        Calculator
      </summary>
      <section aria-label="Calculator keypad"
        className="absolute left-0 top-full z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-xl sm:right-0 sm:left-auto">
        <div className="calculator-display mb-3 rounded-xl bg-slate-900 px-3 py-2 text-right text-white">
          <div className="h-5 font-mono text-xs text-slate-400">
            {state.operator && `${format(state.stored)} ${state.operator}`}
          </div>
          <output aria-label="Calculator result" className="block overflow-x-auto whitespace-nowrap font-mono text-2xl tabular-nums">
            {state.display}
          </output>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {keys.map((key) => {
            const operation = key === '=' || Object.hasOwn(operations, key);
            const utility = key === 'AC' || key === '±' || key === '%';
            const color = operation
              ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700'
              : utility
                ? 'border-slate-200 bg-slate-200 text-slate-900 hover:bg-slate-300'
                : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-100';
            return (
              <button key={key} type="button" aria-label={labels[key] ?? key}
                onClick={() => setState((previous) => pressKey(previous, key))}
                className={`h-10 rounded-lg border text-sm font-semibold active:translate-y-px ${color} ${key === '0' ? 'col-span-2' : ''}`}>
                {key}
              </button>
            );
          })}
        </div>
      </section>
    </details>
  );
}

