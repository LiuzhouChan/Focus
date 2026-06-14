'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { GlassPanel } from './GlassPanel';

interface GlassOverlayProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Optional toolbar rendered in the header next to the title. */
  toolbar?: ReactNode;
}

export function GlassOverlay({
  open,
  onClose,
  title,
  toolbar,
  children,
}: GlassOverlayProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/40 backdrop-blur-md"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            className="relative z-10 w-full max-w-3xl"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          >
            <GlassPanel
              tone="dark"
              className="max-h-[88vh] overflow-hidden text-white"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
                <h2 className="text-lg font-semibold tracking-tight">
                  {title}
                </h2>
                <div className="flex items-center gap-2">
                  {toolbar}
                  <button
                    onClick={onClose}
                    aria-label="关闭"
                    className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-sm text-white/80 hover:bg-white/20"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="max-h-[78vh] overflow-y-auto px-6 py-5">
                {children}
              </div>
            </GlassPanel>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
