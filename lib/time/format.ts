/**
 * Render a minutes-count in human-friendly form:
 *   0   -> "0 分钟"
 *   45  -> "45 分钟"
 *   60  -> "1 小时"
 *   125 -> "2 小时 5 分钟"
 *   480 -> "8 小时"
 */
export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} 小时` : `${h} 小时 ${rest} 分钟`;
}
