'use client';

import { SCENES, type Scene } from '@/lib/scenes/registry';
import { GlassButton } from '@/components/ui/GlassButton';

interface SceneSwitcherProps {
  current: Scene;
  onChange: (scene: Scene) => void;
}

export function SceneSwitcher({ current, onChange }: SceneSwitcherProps) {
  const idx = SCENES.findIndex((s) => s.id === current.id);
  const prev = SCENES[(idx - 1 + SCENES.length) % SCENES.length];
  const next = SCENES[(idx + 1) % SCENES.length];

  return (
    <div className="flex items-center gap-2 text-[var(--scene-text)]">
      <GlassButton
        variant="ghost"
        size="sm"
        aria-label="上一个场景"
        onClick={() => onChange(prev)}
      >
        ‹
      </GlassButton>
      <div className="min-w-[8rem] text-center text-sm font-medium opacity-90">
        {current.name}
      </div>
      <GlassButton
        variant="ghost"
        size="sm"
        aria-label="下一个场景"
        onClick={() => onChange(next)}
      >
        ›
      </GlassButton>
    </div>
  );
}
