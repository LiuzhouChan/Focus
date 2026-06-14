'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Scene } from '@/lib/scenes/registry';
import { DEFAULT_SCENE_ID, getSceneOrDefault, SCENES } from '@/lib/scenes/registry';
import type { CategoryWithFrequency } from '@/lib/categories/queries';
import type { Session } from '@/lib/db/schema';
import { OverlayContext } from '@/components/app/OverlayContext';
import { CategoriesOverlay } from '@/components/categories/CategoriesOverlay';
import { CategoryPicker } from '@/components/focus/CategoryPicker';
import { DurationPicker } from '@/components/focus/DurationPicker';
import { SessionRunning } from '@/components/focus/SessionRunning';
import { useBell } from '@/components/focus/useBell';
import { SceneAudio } from '@/components/scene/SceneAudio';
import { SceneCanvas } from '@/components/scene/SceneCanvas';
import { SceneSwitcher } from '@/components/scene/SceneSwitcher';
import {
  loadDefaultDuration,
  SettingsOverlay,
} from '@/components/settings/SettingsOverlay';
import { StatsOverlay } from '@/components/stats/StatsOverlay';
import { GlassButton } from '@/components/ui/GlassButton';
import { GlassPanel } from '@/components/ui/GlassPanel';

type View = 'focus' | 'stats' | 'categories' | 'settings';

interface FocusAppProps {
  initialView: View;
}

export function FocusApp({ initialView }: FocusAppProps) {
  const [view, setView] = useState<View>(initialView);
  const [scene, setScene] = useState<Scene>(getSceneOrDefault(DEFAULT_SCENE_ID));
  const [duration, setDuration] = useState<number | null>(25 * 60);
  const [categories, setCategories] = useState<CategoryWithFrequency[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [active, setActive] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const playBell = useBell();

  // Initial hydration: settings + categories + active session.
  useEffect(() => {
    setDuration(loadDefaultDuration());

    void (async () => {
      const [catRes, actRes] = await Promise.all([
        fetch('/api/categories', { cache: 'no-store' }),
        fetch('/api/sessions/active', { cache: 'no-store' }),
      ]);
      const catData = (await catRes.json()) as { items: CategoryWithFrequency[] };
      setCategories(catData.items);
      if (catData.items[0]) setCategoryId(catData.items[0].id);

      const actData = (await actRes.json()) as { session: Session | null };
      if (actData.session) {
        setActive(actData.session);
        setScene(getSceneOrDefault(actData.session.sceneId));
      }
    })();
  }, []);

  // Hash sync for overlay state.
  useEffect(() => {
    function readHash(): View {
      const h = window.location.hash.replace('#', '');
      if (h === 'stats' || h === 'categories' || h === 'settings') return h;
      return 'focus';
    }
    function onPop() {
      setView(readHash());
    }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: View) => {
    setView(next);
    const hash = next === 'focus' ? '' : `#${next}`;
    const url = `${window.location.pathname}${window.location.search}${hash}`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', url);
    }
  }, []);

  async function refreshCategories() {
    const res = await fetch('/api/categories', { cache: 'no-store' });
    const data = (await res.json()) as { items: CategoryWithFrequency[] };
    setCategories(data.items);
    if (categoryId === null && data.items[0]) setCategoryId(data.items[0].id);
    if (categoryId !== null && !data.items.some((c) => c.id === categoryId)) {
      setCategoryId(data.items[0]?.id ?? null);
    }
  }

  async function startSession() {
    setError(null);
    if (categoryId === null) {
      setError('请先选择一个类别');
      return;
    }
    setAudioUnlocked(true);
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        sceneId: scene.id,
        plannedDurationSeconds: duration,
      }),
    });

    if (res.status === 409) {
      const data = await res.json();
      setActive(data.active as Session);
      setScene(getSceneOrDefault((data.active as Session).sceneId));
      return;
    }
    if (!res.ok) {
      setError('启动失败，请重试');
      return;
    }
    const data = await res.json();
    setActive(data.session as Session);
  }

  function onSessionEnded(final: Session & { _bell?: boolean }) {
    if (final._bell) playBell();
    setActive(null);
    void refreshCategories();
  }

  const overlayOpen =
    view === 'stats' || view === 'categories' || view === 'settings';

  return (
    <OverlayContext.Provider value={overlayOpen}>
      <div className="relative h-full w-full overflow-hidden bg-slate-950">
        <SceneCanvas scene={scene} />
        <SceneAudio audioUrl={scene.audio} unlocked={audioUnlocked} />

        {/* Top-right action bar */}
        <div className="absolute right-4 top-4 z-30 flex items-center gap-2">
          <GlassButton size="sm" onClick={() => navigate('stats')} aria-label="统计">
            统计
          </GlassButton>
          <GlassButton size="sm" onClick={() => navigate('categories')} aria-label="类别">
            类别
          </GlassButton>
          <GlassButton size="sm" onClick={() => navigate('settings')} aria-label="设置">
            设置
          </GlassButton>
        </div>

        {/* Bottom-center scene switcher */}
        <div className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2">
          <GlassPanel className="px-3 py-2">
            <SceneSwitcher current={scene} onChange={setScene} />
          </GlassPanel>
        </div>

        {/* Main panel */}
        <div className="relative z-10 flex h-full items-center justify-center p-4">
          {active ? (
            <GlassPanel className="w-full max-w-xl p-8 sm:p-12">
              <SessionRunning session={active} onEnded={onSessionEnded} />
            </GlassPanel>
          ) : (
            <GlassPanel className="w-full max-w-xl p-6 sm:p-10">
              <div className="space-y-7">
                <div className="text-center">
                  <p className="text-xs uppercase tracking-[0.35em] text-white/55">
                    {scene.name}
                  </p>
                  <p className="mt-2 text-sm text-white/75">{scene.description}</p>
                </div>

                <div className="space-y-2">
                  <h3 className="text-center text-sm font-medium text-white/80">
                    选择时长
                  </h3>
                  <DurationPicker value={duration} onChange={setDuration} />
                </div>

                <div className="space-y-2">
                  <h3 className="text-center text-sm font-medium text-white/80">
                    选择类别
                  </h3>
                  {categories.length === 0 ? (
                    <p className="text-center text-sm text-white/55">
                      还没有类别，请打开「类别」添加
                    </p>
                  ) : (
                    <CategoryPicker
                      categories={categories}
                      value={categoryId}
                      onChange={setCategoryId}
                    />
                  )}
                </div>

                {error && (
                  <p className="text-center text-sm text-rose-300">{error}</p>
                )}

                <div className="flex justify-center">
                  <GlassButton
                    variant="primary"
                    size="lg"
                    disabled={categoryId === null}
                    onClick={startSession}
                  >
                    开始专注
                  </GlassButton>
                </div>
              </div>
            </GlassPanel>
          )}
        </div>

        <StatsOverlay
          open={view === 'stats'}
          onClose={() => navigate('focus')}
        />
        <CategoriesOverlay
          open={view === 'categories'}
          onClose={() => navigate('focus')}
          onChanged={refreshCategories}
        />
        <SettingsOverlay
          open={view === 'settings'}
          onClose={() => navigate('focus')}
        />
      </div>
    </OverlayContext.Provider>
  );
}
