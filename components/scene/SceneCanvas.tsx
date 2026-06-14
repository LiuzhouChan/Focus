'use client';

import { motion } from 'framer-motion';
import { useContext } from 'react';
import { OverlayContext } from '@/components/app/OverlayContext';
import type { Scene } from '@/lib/scenes/registry';
import { FireCanvas } from './animations/FireCanvas';
import { RainCanvas } from './animations/RainCanvas';
import { SnowCanvas } from './animations/SnowCanvas';
import { StarsCanvas } from './animations/StarsCanvas';

function Animation({ kind, opacity }: { kind: Scene['animation']; opacity: number }) {
  switch (kind) {
    case 'rain':
      return <RainCanvas opacity={opacity} />;
    case 'snow':
      return <SnowCanvas opacity={opacity} />;
    case 'fire':
      return <FireCanvas opacity={opacity} />;
    case 'stars':
      return <StarsCanvas opacity={opacity} />;
  }
}

export function SceneCanvas({ scene }: { scene: Scene }) {
  const overlayOpen = useContext(OverlayContext);
  const animOpacity = overlayOpen ? 0.4 : 1;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        // expose scene theme as CSS variables for downstream components.
        ['--scene-primary' as string]: scene.theme.primary,
        ['--scene-accent' as string]: scene.theme.accent,
        ['--scene-text' as string]: scene.theme.textOnGlass,
      }}
    >
      <motion.div
        key={scene.id + '-bg'}
        className="absolute inset-0 bg-slate-950 bg-cover bg-center"
        style={{ backgroundImage: `url('${scene.background}')` }}
        initial={{ opacity: 0, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      <div
        className="absolute inset-0"
        style={{ background: scene.theme.tint }}
      />
      <Animation kind={scene.animation} opacity={animOpacity} />
    </div>
  );
}
