import type { KeyboardEvent, ReactNode } from 'react';

interface PanelTabsProps {
  name: string;
  label: string;
  tabs: readonly { label: string; content: ReactNode; icon?: string }[];
  selected: number;
  onSelect: (index: number) => void;
  variant?: 'demo' | 'workspace';
  heading?: string;
}

export function PanelTabs({ name, label, tabs, selected, onSelect, variant = 'demo', heading }: PanelTabsProps) {
  const workspace = variant === 'workspace';
  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    let next: number;

    switch (event.key) {
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }

    event.preventDefault();
    event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
    onSelect(next);
  }

  const tabList = (
    <div className={workspace ? 'flex flex-wrap gap-1 border-b border-slate-200 px-2 pt-1.5' : 'pp-tabs'} role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <button key={tab.label} type="button" role="tab" id={`${name}-tab-${index}`}
          aria-controls={`${name}-panel-${index}`} aria-selected={index === selected}
          className={workspace ? 'border-b-2 border-transparent px-3 py-2.5 text-sm font-semibold text-slate-600 hover:text-brand-700 aria-selected:border-brand-600 aria-selected:text-brand-700' : undefined}
          tabIndex={index === selected ? 0 : -1}
          onClick={() => onSelect(index)} onKeyDown={(event) => handleKey(event, index)}>
          {tab.icon && <span aria-hidden="true" className="mr-2">{tab.icon}</span>}
          {tab.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {heading && workspace
        ? <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-slate-200 px-3">
          <h2 className="shrink-0 text-sm font-semibold">{heading}</h2>
          {tabList}
        </div>
        : tabList}
      <div className={workspace ? 'min-h-0 min-w-0 flex-1 overflow-auto' : 'pp-tab-panels'}>
        {tabs.map((tab, index) => (
          <div className={workspace ? 'p-4 focus-visible:outline-offset-[-3px] sm:p-5' : 'pp-tab-panel'} key={tab.label} role="tabpanel" id={`${name}-panel-${index}`}
            aria-labelledby={`${name}-tab-${index}`} aria-hidden={index !== selected} inert={index !== selected}
            hidden={workspace && index !== selected}
            tabIndex={index === selected ? 0 : -1}>
            {tab.content}
          </div>
        ))}
      </div>
    </>
  );
}
