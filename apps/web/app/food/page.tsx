'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Heart, Star } from 'lucide-react';
import {
  importFoodMedia,
  listFoodEntries,
  saveFoodEntry,
  setFoodEntryTrashed,
  type FoodEntry,
} from '@lifemuseum/application';
import {
  FLAVOR_PRESETS,
  FOOD_KINDS,
  FOOD_RELATION_LABELS,
  type CulinaryPalette,
  type FoodKind,
  type FoodRelationState,
} from '@lifemuseum/domain';
import { HallShell } from '../../src/museum/hall-shell';
import { useMuseum } from '../../src/museum/museum-provider';
import { getWebStore } from '../../src/museum/store-singleton';
import { createWebHallsV7Ports } from '../../src/museum/halls-v7-ports';
import { FOOD_LIBRARY, type FoodLibraryEntry } from '../../src/museum/food-library';
import { FoodPlateCard } from '../../src/museum/food-plate';
import { resolveFoodCover } from '../../src/museum/cover-resolver';
import { MuseumLightbox, type LightboxItem } from '../../src/museum/museum-lightbox';
import { readMediaBlob, webMediaFiles } from '../../src/storage/web-media-files';
import { triggerLightBurst } from '../../src/museum/light-burst';

type FoodTab = 'journal' | 'recipes' | 'cities' | 'catalog';

const CULINARY_PALETTES: readonly { code: CulinaryPalette; label: string; color: string }[] = [
  { code: 'saffron_bistro', label: '藏红花暖金', color: '#f2b866' },
  { code: 'chili_sichuan', label: '川味绯红', color: '#f06d4f' },
  { code: 'matcha_kyoto', label: '京都抹茶', color: '#88c999' },
  { code: 'espresso_roast', label: '深烘拿铁', color: '#d8a674' },
  { code: 'berry_patisserie', label: '莓果法甜', color: '#e991b8' },
  { code: 'porcelain_canton', label: '青花粤瓷', color: '#8dc4e6' },
];

function formatFoodDate(ts: number): string {
  if (!ts) return '时间未定';
  try {
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

function FoodAssetImage({ assetId, alt }: { assetId: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      const { store } = await getWebStore();
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [assetId],
      );
      if (!row) return;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob || cancelled) return;
      objectUrl = URL.createObjectURL(new Blob([blob], { type: row.mime_type }));
      setUrl(objectUrl);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [assetId]);
  if (!url) return <div className="st-art-placeholder">读取照片中…</div>;
  return <img src={url} alt={alt} className="fd-photo-img" />;
}

export default function FoodPage() {
  const { status: museumStatus, museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly FoodEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly FoodEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<FoodTab>('catalog');
  const [kindFilter, setKindFilter] = useState<'all' | FoodKind>('all');
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);

  // Active detail modal & interactive cooking step checkboxes
  const [activeFoodId, setActiveFoodId] = useState<string | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ items: readonly LightboxItem[]; index: number } | null>(null);

  // Composer modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FoodEntry | null>(null);
  const [formCatalogId, setFormCatalogId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formKind, setFormKind] = useState<FoodKind>('restaurant');
  const [formCuisine, setFormCuisine] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formCompanion, setFormCompanion] = useState('');
  const [formFlavors, setFormFlavors] = useState<string[]>([]);
  const [formRelation, setFormRelation] = useState<FoodRelationState>('tasted');
  const [formRating, setFormRating] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formIngredients, setFormIngredients] = useState('');
  const [formSteps, setFormSteps] = useState('');
  const [formPalette, setFormPalette] = useState<CulinaryPalette>('saffron_bistro');
  const [formPhoto, setFormPhoto] = useState<File | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createWebHallsV7Ports(await getWebStore());
    const [active, removed] = await Promise.all([
      listFoodEntries(ports, museum.id),
      listFoodEntries(ports, museum.id, { trashed: true }),
    ]);
    setEntries(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取风味手帐失败');
      setLoading(false);
    });
  }, [museumStatus, museum, refresh]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) {
      setQuery(q);
      setTab('catalog');
    }
    if (params.get('new') === '1') openCreateComposer();
  }, []);

  const entryByCatalogId = useMemo(() => {
    const map = new Map<string, FoodEntry>();
    for (const e of entries) {
      if (e.metadata.catalogId) map.set(e.metadata.catalogId, e);
    }
    return map;
  }, [entries]);

  const activeFood = useMemo(
    () => entries.find((e) => e.id === activeFoodId) ?? null,
    [entries, activeFoodId],
  );

  const recipeEntries = useMemo(
    () => entries.filter((e) => e.metadata.foodKind === 'home_recipe' || e.metadata.ingredients.length > 0 || e.metadata.recipeSteps.length > 0),
    [entries],
  );

  const cityGroups = useMemo(() => {
    const map = new Map<string, FoodEntry[]>();
    for (const e of entries) {
      const key = e.metadata.cityOrPlace || '未标明地点';
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return [...map.entries()].map(([city, items]) => ({ city, items }));
  }, [entries]);

  const favoriteCount = useMemo(
    () => entries.filter((e) => e.metadata.relationState === 'favorite' || e.metadata.relationState === 'signature_recipe').length,
    [entries],
  );

  const filteredJournal = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return entries.filter((e) => {
      if (kindFilter !== 'all' && e.metadata.foodKind !== kindFilter) return false;
      if (cityFilter && (e.metadata.cityOrPlace || '未标明地点') !== cityFilter) return false;
      if (!needle) return true;
      const hay = `${e.title} ${e.metadata.cuisine ?? ''} ${e.metadata.cityOrPlace ?? ''} ${e.metadata.companion ?? ''} ${e.metadata.flavorTags.join(' ')} ${e.note ?? ''}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [entries, kindFilter, cityFilter, query]);

  const filteredCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('zh-CN');
    return FOOD_LIBRARY.filter((item) => {
      if (kindFilter !== 'all' && item.foodKind !== kindFilter) return false;
      if (!needle) return true;
      const hay = `${item.title} ${item.cuisine} ${item.cityOrPlace} ${item.flavorTags.join(' ')} ${item.tagline}`.toLocaleLowerCase('zh-CN');
      return hay.includes(needle);
    });
  }, [kindFilter, query]);

  function openCreateComposer(preset?: FoodLibraryEntry, defaultKind?: FoodKind) {
    setEditingEntry(null);
    setFormCatalogId(preset?.id ?? null);
    setFormTitle(preset?.title ?? '');
    setFormKind(defaultKind ?? preset?.foodKind ?? 'restaurant');
    setFormCuisine(preset?.cuisine ?? '');
    setFormCity(preset?.cityOrPlace ?? (defaultKind === 'home_recipe' ? '自家厨房' : ''));
    setFormCompanion('');
    setFormFlavors(preset ? [...preset.flavorTags] : []);
    setFormRelation(defaultKind === 'home_recipe' || preset?.foodKind === 'home_recipe' ? 'signature_recipe' : 'tasted');
    setFormRating('');
    setFormNote('');
    setFormIngredients(preset?.ingredients ? preset.ingredients.join('\n') : '');
    setFormSteps(preset?.recipeSteps ? preset.recipeSteps.join('\n') : '');
    setFormPalette(preset?.palette ?? 'saffron_bistro');
    setFormPhoto(null);
    setError(null);
    setComposerOpen(true);
  }

  function openEditComposer(entry: FoodEntry) {
    setEditingEntry(entry);
    setFormCatalogId(entry.metadata.catalogId);
    setFormTitle(entry.title);
    setFormKind(entry.metadata.foodKind);
    setFormCuisine(entry.metadata.cuisine ?? '');
    setFormCity(entry.metadata.cityOrPlace ?? '');
    setFormCompanion(entry.metadata.companion ?? '');
    setFormFlavors([...entry.metadata.flavorTags]);
    setFormRelation(entry.metadata.relationState);
    setFormRating(entry.metadata.rating !== null ? String(entry.metadata.rating) : '');
    setFormNote(entry.note ?? '');
    setFormIngredients(entry.metadata.ingredients.join('\n'));
    setFormSteps(entry.metadata.recipeSteps.join('\n'));
    setFormPalette(entry.metadata.palette);
    setFormPhoto(null);
    setError(null);
    setComposerOpen(true);
  }

  async function quickMarkCatalog(item: FoodLibraryEntry, state: FoodRelationState) {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await saveFoodEntry(ports, {
        museumId: museum.id,
        catalogId: item.id,
        title: item.title,
        foodKind: item.foodKind,
        cuisine: item.cuisine,
        cityOrPlace: item.cityOrPlace,
        flavorTags: item.flavorTags,
        relationState: state,
        palette: item.palette,
        ingredients: item.ingredients ?? [],
        recipeSteps: item.recipeSteps ?? [],
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setNotice(`已将「${item.title}」收入风味手帐 · ${FOOD_RELATION_LABELS[state]}`);
      if (typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#f29e52', '#f7d699', '#88c999']);
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '记录风味失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveComposer(event: FormEvent) {
    event.preventDefault();
    if (!museum || busy) return;
    const title = formTitle.trim();
    if (!title) {
      setError('请填写菜品、餐厅或食谱名称。');
      return;
    }
    const ratingNum = formRating.trim() ? Number(formRating) : null;
    if (ratingNum !== null && (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 10)) {
      setError('评分请填 1 到 10 的整数。');
      return;
    }
    const ingredients = formIngredients.split('\n').map((s) => s.trim()).filter(Boolean);
    const recipeSteps = formSteps.split('\n').map((s) => s.trim()).filter(Boolean);

    setBusy(true);
    setError(null);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      const saved = await saveFoodEntry(ports, {
        museumId: museum.id,
        entryId: editingEntry?.id,
        catalogId: formCatalogId,
        title,
        foodKind: formKind,
        cuisine: formCuisine.trim() || null,
        cityOrPlace: formCity.trim() || null,
        companion: formCompanion.trim() || null,
        flavorTags: formFlavors,
        relationState: formRelation,
        rating: ratingNum,
        note: formNote.trim() || null,
        palette: formPalette,
        ingredients,
        recipeSteps,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      if (formPhoto) {
        if (!/^image\//.test(formPhoto.type) || formPhoto.size > 20 * 1024 * 1024) {
          throw new Error('美食照片请上传 20 MB 以内的图片文件');
        }
        await importFoodMedia(ports, {
          museumId: museum.id,
          entryId: saved.id,
          source: formPhoto,
          files: webMediaFiles,
        });
      }
      setComposerOpen(false);
      setNotice(editingEntry ? `已更新「${saved.title}」的风味手帐` : `已将「${saved.title}」写入风味手帐`);
      if (!editingEntry && typeof window !== 'undefined') {
        triggerLightBurst(window.innerWidth * 0.5, window.innerHeight * 0.44, ['#f29e52', '#f7d699', '#88c999']);
      }
      await refresh();
      setActiveFoodId(saved.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function openFoodLightbox(entry: FoodEntry) {
    if (entry.media.length === 0) return;
    const { store } = await getWebStore();
    const items: LightboxItem[] = [];
    for (const m of entry.media) {
      const row = await store.first<{ local_relative_path: string; mime_type: string }>(
        'SELECT local_relative_path, mime_type FROM media_asset WHERE id = ?',
        [m.assetId],
      );
      if (!row) continue;
      const blob = await readMediaBlob(row.local_relative_path);
      if (!blob) continue;
      items.push({
        url: URL.createObjectURL(new Blob([blob], { type: row.mime_type })),
        title: entry.title,
        subtitle: [entry.metadata.cityOrPlace, entry.metadata.cuisine, entry.metadata.companion].filter(Boolean).join(' · '),
        caption: entry.note,
        badge: '11 · 美食风味',
      });
    }
    if (items.length > 0) setLightbox({ items, index: 0 });
  }

  async function handleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createWebHallsV7Ports(await getWebStore());
      await setFoodEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      if (toTrash && activeFoodId === entryId) setActiveFoodId(null);
      setNotice(toTrash ? '已移入风味垃圾箱' : '已恢复到风味手帐');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失败');
    } finally {
      setBusy(false);
    }
  }

  function toggleFlavor(tag: string) {
    setFormFlavors((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 6)));
  }

  return (
    <HallShell
      hall="food"
      index="11 · 美食馆"
      title="风味手帐与私房食谱"
      wide
      compactHead
      onQuickSaved={() => void refresh()}
    >
      {museumStatus === 'onboarding' ? (
        <section className="empty-state">
          <p>请先回到展馆大厅为你的博物馆命名，即可推开风味手帐的大门。</p>
          <Link href="/" className="btn btn--primary">回到展馆大厅</Link>
        </section>
      ) : (
        <div className="fd-shell">
          <section className="fd-hero">
            <div className="nv-hero-top">
              <div>
                <span className="fd-kicker">11 · 饮食与人间烟火</span>
                <h2 className="fd-title">风味手帐与私房食谱</h2>
                <p className="nv-lead">
                  人间烟火气，最抚凡人心。收藏旅途中难忘的街头风味、和重要的人同桌举杯的记忆，以及自家厨房里反复打磨的私房拿手菜谱。
                </p>
              </div>
              <div className="nv-hero-actions">
                <div className="fd-metrics">
                  <div>
                    <strong className="lm-numeral">{entries.length}</strong>
                    <span>风味手记</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{recipeEntries.length}</strong>
                    <span>私房食谱</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{cityGroups.length}</strong>
                    <span>寻味坐标</span>
                  </div>
                  <div>
                    <strong className="lm-numeral">{favoriteCount}</strong>
                    <span>人生必吃</span>
                  </div>
                </div>
                <div className="mu-hero-btns">
                  <button type="button" className="btn btn--primary" onClick={() => openCreateComposer()}>
                    + 记录风味探店
                  </button>
                  <button type="button" className="btn" onClick={() => openCreateComposer(undefined, 'home_recipe')}>
                    + 撰写私房食谱
                  </button>
                </div>
              </div>
            </div>

            <div className="nv-toolbar">
              <div className="nv-tabs" role="tablist" aria-label="美食馆视图">
                <button type="button" role="tab" aria-selected={tab === 'journal'} onClick={() => setTab('journal')}>
                  风味手帐 ({entries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'recipes'} onClick={() => setTab('recipes')}>
                  私房食谱簿 ({recipeEntries.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'cities'} onClick={() => setTab('cities')}>
                  城市寻味 ({cityGroups.length})
                </button>
                <button type="button" role="tab" aria-selected={tab === 'catalog'} onClick={() => setTab('catalog')}>
                  环球风味库 ({FOOD_LIBRARY.length})
                </button>
              </div>

              <input
                type="search"
                className="nv-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="检索菜品、城市、菜系、味道或同行人…"
                aria-label="检索美食"
              />
            </div>

            {cityFilter ? (
              <div className="st-active-series">
                <span>正在翻阅寻味坐标：<strong>「{cityFilter}」</strong></span>
                <button type="button" className="btn btn--quiet" onClick={() => setCityFilter(null)}>显示全部风味</button>
              </div>
            ) : null}
          </section>

          {notice ? <p className="notice" role="status">{notice}</p> : null}
          {error && !composerOpen ? <p className="notice notice--error" role="alert">{error}</p> : null}

          {loading ? (
            <div className="st-loading" role="status">正在点亮厨房与餐桌暖灯…</div>
          ) : tab === 'journal' ? (
            entries.length === 0 ? (
              <section className="nv-empty">
                <h3>餐桌暖灯已点亮，静候你的第一道人生风味</h3>
                <p>从 48+ 中国地方名味、环球经典料理与家常私房菜谱中一键收藏，或者上传你的探店美食实拍、写下自家厨房的拿手菜步骤。</p>
                <div className="st-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>
                    浏览 48+ 环球风味库
                  </button>
                  <button type="button" className="btn" onClick={() => openCreateComposer(undefined, 'home_recipe')}>
                    + 写下第一道私房食谱
                  </button>
                </div>
              </section>
            ) : (
              <section>
                <div className="nv-filter-pills">
                  <button type="button" aria-pressed={kindFilter === 'all'} onClick={() => setKindFilter('all')}>
                    全部风味 ({entries.length})
                  </button>
                  {FOOD_KINDS.map((k) => (
                    <button key={k.code} type="button" aria-pressed={kindFilter === k.code} onClick={() => setKindFilter(k.code)}>
                      {k.label}
                    </button>
                  ))}
                </div>

                <div className="fd-grid">
                  {filteredJournal.map((item) => (
                    <article key={item.id} className="fd-card">
                      <button type="button" className="fd-card-hit" onClick={() => setActiveFoodId(item.id)}>
                        {item.media[0] ? (
                          <div className="fd-photo-wrap">
                            <FoodAssetImage assetId={item.media[0].assetId} alt={item.title} />
                          </div>
                        ) : (
                          <FoodPlateCard
                            workId={item.metadata.catalogId ?? item.id}
                            title={item.title}
                            cuisine={item.metadata.cuisine}
                            cityOrPlace={item.metadata.cityOrPlace}
                            foodKind={item.metadata.foodKind}
                            palette={item.metadata.palette}
                          />
                        )}
                      </button>
                      <div className="fd-card-meta">
                        <div className="nv-book-badges">
                          <span>{FOOD_RELATION_LABELS[item.metadata.relationState]}</span>
                          {item.metadata.rating ? <span>★ {item.metadata.rating}/10</span> : null}
                          {item.metadata.recipeSteps.length > 0 ? <span>含食谱</span> : null}
                        </div>
                        <strong>{item.title}</strong>
                        <small>
                          {[item.metadata.cityOrPlace, item.metadata.cuisine, item.metadata.companion ? `同桌：${item.metadata.companion}` : null]
                            .filter(Boolean)
                            .join(' · ') || formatFoodDate(item.occurredAt)}
                        </small>
                        {item.metadata.flavorTags.length > 0 ? (
                          <div className="fd-flavors">
                            {item.metadata.flavorTags.map((tag) => <span key={tag}>#{tag}</span>)}
                          </div>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          ) : tab === 'recipes' ? (
            recipeEntries.length === 0 ? (
              <section className="nv-empty">
                <h3>你的私房食谱簿还是空白页</h3>
                <p>写下一道你拿手的家常菜或烘焙配方（食材清单 + 烹饪步骤），也可以直接从环球风味库收藏预置的家常私房菜谱。</p>
                <div className="st-empty-actions">
                  <button type="button" className="btn btn--primary" onClick={() => openCreateComposer(undefined, 'home_recipe')}>
                    + 撰写第一道私房食谱
                  </button>
                  <button type="button" className="btn" onClick={() => { setKindFilter('home_recipe'); setTab('catalog'); }}>
                    查看预置私房菜谱
                  </button>
                </div>
              </section>
            ) : (
              <section className="fd-recipe-list">
                {recipeEntries.map((item) => (
                  <article key={item.id} className="fd-recipe-card">
                    <header className="fd-recipe-head">
                      <div>
                        <span className="fd-kicker">PRIVATE RECIPE · 私房拿手菜</span>
                        <h3>{item.title}</h3>
                        <small>{[item.metadata.cuisine, item.metadata.flavorTags.join(' / ')].filter(Boolean).join(' · ')}</small>
                      </div>
                      <button type="button" className="btn btn--sm" onClick={() => setActiveFoodId(item.id)}>
                        打开烹饪模式
                      </button>
                    </header>
                    {item.metadata.ingredients.length > 0 ? (
                      <div className="fd-recipe-ings">
                        {item.metadata.ingredients.map((ing) => <span key={ing}>{ing}</span>)}
                      </div>
                    ) : null}
                    {item.metadata.recipeSteps.length > 0 ? (
                      <ol className="fd-recipe-steps">
                        {item.metadata.recipeSteps.map((step, i) => (
                          <li key={i}>
                            <label>
                              <input
                                type="checkbox"
                                checked={Boolean(checkedSteps[`${item.id}:${i}`])}
                                onChange={(e) => setCheckedSteps((prev) => ({ ...prev, [`${item.id}:${i}`]: e.target.checked }))}
                              />
                              <span>{step}</span>
                            </label>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </article>
                ))}
              </section>
            )
          ) : tab === 'cities' ? (
            cityGroups.length === 0 ? (
              <section className="nv-empty">
                <h3>还没有点亮任何一座寻味城市</h3>
                <p>为吃过的风味填上城市或餐厅坐标，你的私人城市寻味地图将在此逐城亮起。</p>
                <button type="button" className="btn btn--primary" onClick={() => setTab('catalog')}>去点亮第一座城市</button>
              </section>
            ) : (
              <section className="fd-city-grid">
                {cityGroups.map((grp) => (
                  <button
                    key={grp.city}
                    type="button"
                    className="fd-city-card"
                    onClick={() => {
                      setCityFilter(grp.city);
                      setTab('journal');
                    }}
                  >
                    <span className="fd-kicker">TASTE COORDINATE</span>
                    <h3>{grp.city}</h3>
                    <strong className="lm-numeral">{grp.items.length} 道风味</strong>
                    <small>{grp.items.slice(0, 3).map((i) => i.title).join(' · ')}</small>
                  </button>
                ))}
              </section>
            )
          ) : (
            <section>
              <div className="nv-filter-pills ed-pill-ribbon">
                <button type="button" aria-pressed={kindFilter === 'all'} onClick={() => setKindFilter('all')}>
                  全部风味 ({FOOD_LIBRARY.length})
                </button>
                {FOOD_KINDS.map((k) => (
                  <button key={k.code} type="button" aria-pressed={kindFilter === k.code} onClick={() => setKindFilter(k.code)}>
                    {k.label}
                  </button>
                ))}
              </div>
              <div className="fd-grid">
                {filteredCatalog.map((item) => {
                  const mine = entryByCatalogId.get(item.id);
                  return (
                    <article key={item.id} className="fd-card ed-catalog-card" data-owned={mine ? 'true' : undefined}>
                      <div className="nv-catalog-cover-stage">
                        <button
                          type="button"
                          className="fd-card-hit"
                          aria-label={`打开「${item.title}」风味档案`}
                          onClick={() => (mine ? setActiveFoodId(mine.id) : openCreateComposer(item))}
                        >
                          <FoodPlateCard
                            workId={item.id}
                            title={item.title}
                            cuisine={item.cuisine}
                            cityOrPlace={item.cityOrPlace}
                            foodKind={item.foodKind}
                            palette={item.palette}
                          />
                        </button>
                      </div>
                      <div className="fd-card-meta ed-catalog-info">
                        <div className="ed-card-title-row">
                          <strong>{item.title}</strong>
                          {mine ? (
                            <span className="ed-inline-status">{FOOD_RELATION_LABELS[mine.metadata.relationState]}</span>
                          ) : null}
                        </div>
                        <small>{item.cityOrPlace} · {item.cuisine}{item.recipeSteps ? ' · 含私房食谱' : ''}</small>
                        <p className="mu-record-note">{item.tagline}</p>
                        <div className="ed-card-actions" role="group" aria-label={`标记「${item.title}」`}>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--primary"
                            aria-pressed={mine?.metadata.relationState === 'tasted'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'tasted')}
                          >
                            <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                            <span>{mine?.metadata.relationState === 'tasted' ? '已尝' : '尝过'}</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn"
                            aria-pressed={mine?.metadata.relationState === 'favorite'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'favorite')}
                          >
                            <Star size={12} aria-hidden="true" />
                            <span>必吃</span>
                          </button>
                          <button
                            type="button"
                            className="ed-act-btn ed-act-btn--icon"
                            title="种草想吃"
                            aria-label={`种草「${item.title}」`}
                            aria-pressed={mine?.metadata.relationState === 'want_to_try'}
                            disabled={busy}
                            onClick={() => void quickMarkCatalog(item, 'want_to_try')}
                          >
                            <Heart size={12} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {trashed.length > 0 ? (
            <section className="st-trash-bar">
              <button type="button" className="btn btn--quiet" onClick={() => setTrashOpen((p) => !p)}>
                风味垃圾箱 ({trashed.length}) {trashOpen ? '▲' : '▼'}
              </button>
              {trashOpen ? (
                <ul className="st-trash-list">
                  {trashed.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.metadata.cityOrPlace ?? '美食手记'}</small>
                      </div>
                      <button type="button" className="btn" disabled={busy} onClick={() => void handleTrash(item.id, false)}>
                        恢复记录
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      )}

      {/* Tasting & Recipe Dossier Modal with Blurred Culinary Photo Aura */}
      {activeFood ? (() => {
        const activeFoodCover = resolveFoodCover(activeFood.metadata.catalogId ?? activeFood.id, activeFood.title);
        return (
          <div
            className="cm-detail-backdrop"
            role="presentation"
            onClick={(event) => { if (event.target === event.currentTarget) setActiveFoodId(null); }}
          >
            <section className="nv-dossier-sheet nv-dossier-sheet--editorial fd-dossier-sheet" role="dialog" aria-modal="true" aria-labelledby="fd-dossier-title">
              {activeFoodCover ? (
                <div className="ed-dossier-backdrop" style={{ backgroundImage: `url(${activeFoodCover})` }} aria-hidden="true" />
              ) : null}
              <div className="ed-dossier-scrim" aria-hidden="true" />
              <header className="nv-dossier-head">
                <div>
                  <span className="fd-kicker">11 · 风味与食谱档案</span>
                  <h2 id="fd-dossier-title">{activeFood.title}</h2>
                </div>
                <div className="nv-dossier-top-actions">
                  <button type="button" className="btn btn--sm" onClick={() => { setActiveFoodId(null); openEditComposer(activeFood); }}>
                    编辑风味
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setActiveFoodId(null)}>
                    关闭
                  </button>
                </div>
              </header>

              <div className="nv-dossier-grid">
                <div className="nv-dossier-left">
                  {activeFood.media[0] ? (
                    <button type="button" className="fd-photo-zoom-btn" onClick={() => void openFoodLightbox(activeFood)}>
                      <FoodAssetImage assetId={activeFood.media[0].assetId} alt={activeFood.title} />
                      <span>点击放大查看实拍 ↗</span>
                    </button>
                  ) : (
                    <FoodPlateCard
                      workId={activeFood.metadata.catalogId ?? activeFood.id}
                      title={activeFood.title}
                      cuisine={activeFood.metadata.cuisine}
                      cityOrPlace={activeFood.metadata.cityOrPlace}
                      foodKind={activeFood.metadata.foodKind}
                      palette={activeFood.metadata.palette}
                      size="lg"
                    />
                  )}
                <div className="nv-dossier-facts">
                  <span>状态：{FOOD_RELATION_LABELS[activeFood.metadata.relationState]}</span>
                  {activeFood.metadata.cityOrPlace ? <span>地点：{activeFood.metadata.cityOrPlace}</span> : null}
                  {activeFood.metadata.cuisine ? <span>菜系：{activeFood.metadata.cuisine}</span> : null}
                  {activeFood.metadata.companion ? <span>陪你吃的人：{activeFood.metadata.companion}</span> : null}
                  {activeFood.metadata.rating ? <span>味蕾评分：{activeFood.metadata.rating} / 10</span> : null}
                </div>
                <button type="button" className="text-link text-link--danger" disabled={busy} onClick={() => void handleTrash(activeFood.id, true)}>
                  移入风味垃圾箱
                </button>
              </div>

              <div className="nv-dossier-right">
                {activeFood.note ? (
                  <div className="nv-dossier-review">
                    <h3>味蕾手记</h3>
                    <p>{activeFood.note}</p>
                  </div>
                ) : (
                  <p className="nv-dossier-empty-review">暂未写下这道味道背后的故事，点击右上角「编辑风味」补充当时的烟火记忆。</p>
                )}

                {activeFood.metadata.ingredients.length > 0 ? (
                  <div className="nv-dossier-review">
                    <h3>私房食材清单 ({activeFood.metadata.ingredients.length})</h3>
                    <div className="fd-recipe-ings">
                      {activeFood.metadata.ingredients.map((ing) => <span key={ing}>{ing}</span>)}
                    </div>
                  </div>
                ) : null}

                {activeFood.metadata.recipeSteps.length > 0 ? (
                  <div className="nv-dossier-review">
                    <h3>烹饪步骤（可勾选进度）</h3>
                    <ol className="fd-recipe-steps">
                      {activeFood.metadata.recipeSteps.map((step, i) => (
                        <li key={i}>
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(checkedSteps[`${activeFood.id}:${i}`])}
                              onChange={(e) => setCheckedSteps((prev) => ({ ...prev, [`${activeFood.id}:${i}`]: e.target.checked }))}
                            />
                            <span>{step}</span>
                          </label>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>
        );
      })() : null}

      {/* Create / Edit Culinary Modal */}
      {composerOpen ? (
        <div
          className="cm-detail-backdrop"
          role="presentation"
          onClick={(event) => { if (event.target === event.currentTarget && !busy) setComposerOpen(false); }}
        >
          <section className="st-composer-sheet" role="dialog" aria-modal="true" aria-labelledby="fd-composer-title">
            <header className="st-composer-head">
              <div>
                <span className="fd-kicker">{editingEntry ? 'EDIT TASTE · 编辑风味档案' : 'NEW TASTE · 收入风味手帐'}</span>
                <h2 id="fd-composer-title">{editingEntry ? `编辑「${editingEntry.title}」` : '记录美食探店或私房食谱'}</h2>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => setComposerOpen(false)} disabled={busy}>关闭</button>
            </header>

            <form className="st-composer-form" onSubmit={(event) => void handleSaveComposer(event)}>
              <div className="st-composer-media-col">
                <div className="nv-composer-preview">
                  <FoodPlateCard
                    workId={formCatalogId}
                    title={formTitle.trim() || '未命名风味'}
                    cuisine={formCuisine.trim() || null}
                    cityOrPlace={formCity.trim() || null}
                    foodKind={formKind}
                    palette={formPalette}
                    size="lg"
                  />
                </div>
                <div className="field">
                  <label htmlFor="fd-photo-input">上传个人美食实拍照片（选填）</label>
                  <input
                    id="fd-photo-input"
                    type="file"
                    accept="image/*"
                    disabled={busy}
                    onChange={(event) => setFormPhoto(event.target.files?.[0] ?? null)}
                  />
                </div>
                <div>
                  <span className="st-field-label">餐盘菜单色调</span>
                  <div className="nv-palette-row">
                    {CULINARY_PALETTES.map((sw) => (
                      <button key={sw.code} type="button" aria-pressed={formPalette === sw.code} onClick={() => setFormPalette(sw.code)}>
                        <span style={{ background: sw.color }} />
                        <small>{sw.label}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="st-composer-fields-col">
                <div className="field">
                  <span className="st-field-label">风味形态</span>
                  <div className="st-chip-group">
                    {FOOD_KINDS.map((k) => (
                      <button key={k.code} type="button" aria-pressed={formKind === k.code} onClick={() => setFormKind(k.code)}>
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="fd-title-input">菜品 / 餐厅 / 食谱名 *</label>
                    <input
                      id="fd-title-input"
                      required
                      maxLength={200}
                      placeholder="如：顺德双皮奶、深夜葱油拌面、京都抹茶"
                      value={formTitle}
                      onChange={(event) => setFormTitle(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="fd-city-input">城市 / 店铺 / 地点（选填）</label>
                    <input
                      id="fd-city-input"
                      maxLength={120}
                      placeholder="如：成都 · 玉林路、自家厨房"
                      value={formCity}
                      onChange={(event) => setFormCity(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="fd-cuisine-input">菜系 / 类别（选填）</label>
                    <input
                      id="fd-cuisine-input"
                      maxLength={60}
                      placeholder="如：川菜、广府早茶、日料、家常私房"
                      value={formCuisine}
                      onChange={(event) => setFormCuisine(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="fd-companion-input">陪你吃饭的人（选填）</label>
                    <input
                      id="fd-companion-input"
                      maxLength={80}
                      placeholder="如：和父母、和老友、深夜独酌"
                      value={formCompanion}
                      onChange={(event) => setFormCompanion(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <span className="st-field-label">风味印记（可多选）</span>
                  <div className="st-chip-group">
                    {FLAVOR_PRESETS.map((tag) => (
                      <button key={tag} type="button" aria-pressed={formFlavors.includes(tag)} onClick={() => toggleFlavor(tag)}>
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <span className="st-field-label">收藏关系</span>
                    <div className="st-chip-group">
                      {(['favorite', 'tasted', 'signature_recipe', 'want_to_try'] as const).map((st) => (
                        <button key={st} type="button" aria-pressed={formRelation === st} onClick={() => setFormRelation(st)}>
                          {FOOD_RELATION_LABELS[st]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="fd-rating-input">味蕾评分 1–10（选填）</label>
                    <input
                      id="fd-rating-input"
                      type="number"
                      min={1}
                      max={10}
                      placeholder="1–10"
                      value={formRating}
                      onChange={(event) => setFormRating(event.target.value)}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="fd-note-input">风味手记（选填）</label>
                  <textarea
                    id="fd-note-input"
                    rows={2}
                    maxLength={20000}
                    placeholder="记下那一餐的香味、窗外天气与餐桌上的谈笑…"
                    value={formNote}
                    onChange={(event) => setFormNote(event.target.value)}
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="fd-ing-input">私房食材清单（每行一项，选填）</label>
                    <textarea
                      id="fd-ing-input"
                      rows={3}
                      placeholder={'沙瓤番茄 2 个\n鸡蛋 3 枚\n小葱少许'}
                      value={formIngredients}
                      onChange={(event) => setFormIngredients(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="fd-steps-input">烹饪步骤（每行一步，选填）</label>
                    <textarea
                      id="fd-steps-input"
                      rows={3}
                      placeholder={'热油炒蛋至蓬松盛出\n番茄炒出沙汤回锅合炒'}
                      value={formSteps}
                      onChange={(event) => setFormSteps(event.target.value)}
                    />
                  </div>
                </div>

                {error ? <p className="notice notice--error" role="alert">{error}</p> : null}

                <div className="form-actions">
                  <span className="field-hint">自动同步至人生长河与加密金库</span>
                  <button type="submit" className="btn btn--primary" disabled={busy || !formTitle.trim()}>
                    {busy ? '正在入库…' : editingEntry ? '保存修改' : '写入风味手帐'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <MuseumLightbox
          items={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => {
            for (const item of lightbox.items) URL.revokeObjectURL(item.url);
            setLightbox(null);
          }}
        />
      ) : null}
    </HallShell>
  );
}
