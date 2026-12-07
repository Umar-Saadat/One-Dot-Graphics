import { statusLabel, statusTone } from '@/utils/constants';
import { titleCase } from '@/utils/format';

export function StatusBadge({ value }) {
  const key = String(value || '').toLowerCase();
  return <span className={`badge ${statusTone[key] || 'bg-slate-500/15 text-slate-400'}`}>{statusLabel[key] || titleCase(key)}</span>;
}
