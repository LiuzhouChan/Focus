'use client';

import type { SessionListItem } from '@/lib/analytics/queries';
import { getSceneOrDefault } from '@/lib/scenes/registry';
import { formatMinutes } from '@/lib/time/format';

function fmtDateTime(ts: number): string {
  return new Date(ts).toLocaleString('zh-CN', { hour12: false });
}

function fmtDurationSeconds(seconds: number | null): string {
  if (seconds === null) return '—';
  return formatMinutes(seconds / 60);
}

const STATUS_LABEL: Record<SessionListItem['status'], string> = {
  running: '进行中',
  completed: '完成',
  abandoned: '放弃',
};

const STATUS_COLOR: Record<SessionListItem['status'], string> = {
  running: 'text-sky-300',
  completed: 'text-emerald-300',
  abandoned: 'text-rose-300',
};

export function SessionList({ items }: { items: SessionListItem[] }) {
  if (items.length === 0) {
    return <p className="text-sm text-white/55">没有匹配的记录</p>;
  }

  return (
    <div className="max-h-96 overflow-y-auto rounded-2xl border border-white/10">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-slate-900/80 text-white/70 backdrop-blur">
          <tr>
            <th className="px-3 py-2 font-medium">时间</th>
            <th className="px-3 py-2 font-medium">类别</th>
            <th className="px-3 py-2 font-medium">场景</th>
            <th className="px-3 py-2 font-medium">计划</th>
            <th className="px-3 py-2 font-medium">实际</th>
            <th className="px-3 py-2 font-medium">状态</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id} className="border-t border-white/5">
              <td className="px-3 py-2 text-white/80">{fmtDateTime(s.startAt)}</td>
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: s.categoryColor }}
                  />
                  {s.categoryName}
                  {s.categoryArchived ? (
                    <span className="text-[10px] text-white/40">（已归档）</span>
                  ) : null}
                </span>
              </td>
              <td className="px-3 py-2 text-white/75">
                {getSceneOrDefault(s.sceneId).name}
              </td>
              <td className="px-3 py-2 text-white/75">
                {s.plannedDurationSeconds === null
                  ? '不定时'
                  : formatMinutes(s.plannedDurationSeconds / 60)}
              </td>
              <td className="px-3 py-2 text-white/85">
                {fmtDurationSeconds(s.actualDurationSeconds)}
              </td>
              <td className={`px-3 py-2 ${STATUS_COLOR[s.status]}`}>
                {STATUS_LABEL[s.status]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
