import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SearchableOption } from './SearchableSelect';
import { SearchSelectSheet, searchSheetMaxHeight } from './SearchSelectSheet';

export {
  SEARCH_MAX_RESULTS,
  SearchSelectSheet,
  filterOptions,
  searchSheetMaxHeight,
} from './SearchSelectSheet';
export type { SearchSelectSheetProps } from './SearchSelectSheet';

export interface SearchSelectModalProps {
  open: boolean;
  label: string;
  value: string | null;
  options: readonly SearchableOption[];
  onSelect: (id: string) => void;
  onClose: () => void;
  searchPlaceholder?: string;
  /** Rows rendered at once; the search input narrows the rest. */
  maxResults?: number;
}

/**
 * Portal wrapper of the picker. The sheet is pinned to the top of the viewport
 * (never behind the iOS / Android keyboard) and tracks `visualViewport.height`,
 * so the list always scrolls above the keyboard. The backdrop + top sheet use
 * the shared theme tokens and look native in both Telegram themes.
 */
export function SearchSelectModal({
  open,
  label,
  value,
  options,
  onSelect,
  onClose,
  searchPlaceholder,
  maxResults,
}: SearchSelectModalProps) {
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
    const read = () =>
      setViewportHeight(
        viewport?.height ?? (typeof window !== 'undefined' ? window.innerHeight : null),
      );
    read();
    viewport?.addEventListener('resize', read);
    viewport?.addEventListener('scroll', read);
    window.addEventListener('resize', read);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      viewport?.removeEventListener('resize', read);
      viewport?.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-[65] bg-black/40 backdrop-blur-sm"
      />
      <SearchSelectSheet
        label={label}
        value={value}
        options={options}
        onSelect={onSelect}
        searchPlaceholder={searchPlaceholder}
        maxResults={maxResults}
        onCancel={onClose}
        maxHeight={searchSheetMaxHeight(viewportHeight)}
      />
    </>,
    document.body,
  );
}

export default SearchSelectModal;
