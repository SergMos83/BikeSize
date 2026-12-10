/** One folder tab. */
export interface FolderTab<T extends string> {
  id: T;
  label: string;
}

export interface FolderTabsProps<T extends string> {
  tabs: readonly FolderTab<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

/**
 * Windows 11 folder-style tab bar (`Подбор размера` | `База и сравнение`).
 *
 * The active tab is a raised folder: `rounded-t-xl`, top / side border, no
 * bottom border and a `-mb-px` overhang, so it merges seamlessly with the screen
 * surface below. Deliberately **no** blue accent bar on the top edge — the tab
 * shape alone marks the selection.
 */
export function FolderTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: FolderTabsProps<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex items-end gap-1 border-b border-line px-1">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative -mb-px flex-1 rounded-t-xl border border-b-0 px-2 py-2 text-[11px] font-semibold leading-tight transition ${
              active
                ? 'border-line bg-app text-ink shadow-[0_-2px_6px_rgba(0,0,0,0.18)]'
                : 'border-transparent bg-soft/50 text-muted active:text-ink'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export default FolderTabs;
