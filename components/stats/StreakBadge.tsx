'use client';

interface StreakBadgeProps {
  streak: number;
  hasToday: boolean;
}

export function StreakBadge({ streak, hasToday }: StreakBadgeProps) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-2">
      <span className="text-2xl">🔥</span>
      <div className="flex flex-col">
        <span className="text-xs uppercase tracking-wider text-white/55">
          {hasToday ? '当前 streak' : '未维持 streak'}
        </span>
        <span className="text-lg font-semibold text-white">
          {streak} 天
        </span>
      </div>
    </div>
  );
}
