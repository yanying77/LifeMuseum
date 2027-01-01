import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bootstrapLocalMuseum, renameMuseum as renameMuseumUseCase } from '@lifemuseum/application';
import type { HallEntrance } from '@lifemuseum/contracts';
import type { LocalProfile, Museum } from '@lifemuseum/domain';
import { createMobileId } from '../storage/museum-store';
import { getMobileStore } from './store-singleton';

export type MuseumStatus = 'loading' | 'onboarding' | 'ready' | 'error';

export interface MuseumContextValue {
  readonly status: MuseumStatus;
  readonly error: string | null;
  readonly profile: LocalProfile | null;
  readonly museum: Museum | null;
  readonly entrances: readonly HallEntrance[];
  readonly saving: boolean;
  createMuseum(name: string): Promise<void>;
  renameMuseum(name: string): Promise<void>;
  refresh(): Promise<void>;
}

const MuseumContext = createContext<MuseumContextValue | null>(null);

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  } catch {
    return 'Asia/Shanghai';
  }
}

function detectLocale(): string {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale) ? locale : 'zh-CN';
  } catch {
    return 'zh-CN';
  }
}

export function MuseumProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<MuseumStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [museum, setMuseum] = useState<Museum | null>(null);
  const [entrances, setEntrances] = useState<readonly HallEntrance[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const handle = await getMobileStore();
    const existingProfile = await handle.repositories.profiles.findPrimary();
    const existingMuseum = existingProfile
      ? await handle.repositories.museums.findPrimaryByProfile(existingProfile.id)
      : null;
    if (!existingProfile || !existingMuseum) {
      setProfile(null);
      setMuseum(null);
      setEntrances([]);
      setStatus('onboarding');
      return;
    }
    const existingEntrances = await handle.repositories.halls.listForMuseum(existingMuseum.id);
    setProfile(existingProfile);
    setMuseum(existingMuseum);
    setEntrances(existingEntrances);
    setStatus('ready');
  }, []);

  useEffect(() => {
    let cancelled = false;
    void load().catch((cause) => {
      if (cancelled) return;
      setError(cause instanceof Error ? cause.message : '本地数据库无法打开');
      setStatus('error');
    });
    return () => { cancelled = true; };
  }, [load]);

  const refresh = useCallback(async () => {
    setError(null);
    await load();
  }, [load]);

  const createMuseum = useCallback(async (name: string) => {
    setSaving(true);
    setError(null);
    try {
      const handle = await getMobileStore();
      const result = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: createMobileId,
        timezoneId: detectTimezone(),
        locale: detectLocale(),
        museumName: name,
      });
      setProfile(result.profile);
      setMuseum(result.museum);
      setEntrances(result.entrances);
      setStatus('ready');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '建馆失败');
      setStatus('onboarding');
    } finally {
      setSaving(false);
    }
  }, []);

  const renameMuseum = useCallback(async (name: string) => {
    if (!museum) return;
    setSaving(true);
    setError(null);
    try {
      const handle = await getMobileStore();
      const updated = await renameMuseumUseCase(
        { store: handle.store, museums: handle.repositories.museums },
        { museumId: museum.id, name },
      );
      setMuseum(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '改名失败');
      throw cause;
    } finally {
      setSaving(false);
    }
  }, [museum]);

  const value = useMemo<MuseumContextValue>(
    () => ({ status, error, profile, museum, entrances, saving, createMuseum, renameMuseum, refresh }),
    [status, error, profile, museum, entrances, saving, createMuseum, renameMuseum, refresh],
  );

  return <MuseumContext.Provider value={value}>{children}</MuseumContext.Provider>;
}

export function useMuseum(): MuseumContextValue {
  const value = useContext(MuseumContext);
  if (!value) throw new Error('useMuseum must be used inside MuseumProvider');
  return value;
}
