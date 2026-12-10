/**
 * Loads the approved frame catalog for the comparison tab (`GET /frames`).
 * Frames of the current market and archive / secondary-market frames are both
 * returned server-side; the UI only adds the neutral badge.
 */
import { useEffect, useState } from 'react';
import type { CatalogFrame } from '../types/geometry.types';
import { API_URL } from '../../../shared/config/appConfig';
import { FRAMES_URL, toCatalogFrame, type RawCatalogFrame } from '../services/mappers';

export interface FrameCatalogState {
  frames: CatalogFrame[];
  isLoading: boolean;
  error: string | null;
}

export function useFrameCatalog(): FrameCatalogState {
  const [frames, setFrames] = useState<CatalogFrame[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`${API_URL}${FRAMES_URL}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RawCatalogFrame[] | { frames?: RawCatalogFrame[] };
        const rows = Array.isArray(data) ? data : (data.frames ?? []);
        setFrames(rows.map(toCatalogFrame));
      } catch {
        if (!controller.signal.aborted) setError('Не удалось загрузить каталог рам.');
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  return { frames, isLoading, error };
}

export default useFrameCatalog;
