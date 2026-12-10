'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { bootstrapLocalMuseum } from '@lifemuseum/application';
import type { HallEntrance } from '@lifemuseum/contracts';
import type { LocalProfile, Museum } from '@lifemuseum/domain';
import { createWebId } from '../storage/pglite-store';
import { getWebStore } from './store-singleton';

export type MuseumStatus = 'loading' | 'onboarding' | 'ready' | 'error';

export interface MuseumContextValue {
  readonly status: MuseumStatus;
  readonly error: string | null;
  readonly profile: LocalProfile | null;
  readonly museum: Museum | null;
  readonly entrances: readonly HallEntrance[];
  readonly saving: boolean;
  createMuseum(name: string): Promise<void>;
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
  const language = typeof navigator === 'undefined' ? 'zh-CN' : navigator.language;
  return /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(language) ? language : 'zh-CN';
}

export function MuseumProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<MuseumStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [museum, setMuseum] = useState<Museum | null>(null);
  const [entrances, setEntrances] = useState<readonly HallEntrance[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const handle = await getWebStore();
        const existingProfile = await handle.repositories.profiles.findPrimary();
        if (!existingProfile) {
          if (!cancelled) setStatus('onboarding');
          return;
        }
        const existingMuseum = await handle.repositories.museums.findPrimaryByProfile(existingProfile.id);
        if (!existingMuseum) {
          if (!cancelled) setStatus('onboarding');
          return;
        }
        const existingEntrances = await handle.repositories.halls.listForMuseum(existingMuseum.id);
        if (cancelled) return;
        setProfile(existingProfile);
        setMuseum(existingMuseum);
        setEntrances(existingEntrances);
        setStatus('ready');
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : '本地数据库无法打开');
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const createMuseum = useCallback(async (name: string) => {
    setSaving(true);
    setError(null);
    try {
      const handle = await getWebStore();
      const result = await bootstrapLocalMuseum({
        store: handle.store,
        profiles: handle.repositories.profiles,
        museums: handle.repositories.museums,
        halls: handle.repositories.halls,
        newId: createWebId,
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

  const value = useMemo<MuseumContextValue>(
    () => ({ status, error, profile, museum, entrances, saving, createMuseum }),
    [status, error, profile, museum, entrances, saving, createMuseum],
  );

  return <MuseumContext.Provider value={value}>{children}</MuseumContext.Provider>;
}

export function useMuseum(): MuseumContextValue {
  const value = useContext(MuseumContext);
  if (!value) throw new Error('useMuseum must be used inside MuseumProvider');
  return value;
}
