import { Area, AreaChart, ResponsiveContainer } from 'recharts';

const tones = {
  blue: 'from-blue-500 to-cyan-400',
  green: 'from-emerald-500 to-lime-400',
  purple: 'from-violet-500 to-fuchsia-400',
  orange: 'from-orange-500 to-amber-400',
  red: 'from-rose-500 to-orange-400',
  teal: 'from-cyan-500 to-teal-300',
};

export function StatCard({ label, value, change, icon: Icon, tone = 'blue', series = [], tint }) {
  const positive = Number(change) >= 0;
  const data = (series.length ? series : [0]).map((point, index) => ({ index, point: Number(point) || 0 }));
  return (
    <article className="card stat-card p-3.5 transition hover:-translate-y-0.5" style={tint ? { background: tint } : undefined}>
      <div className="flex items-start justify-between gap-3">
        <div className={`icon-blob bg-gradient-to-br ${tones[tone]}`}>
          <Icon size={15} />
        </div>
        <div className="h-8 w-16">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <Area type="monotone" dataKey="point" stroke={positive ? '#22c55e' : '#fb7185'} fill={positive ? 'rgba(34,197,94,0.18)' : 'rgba(251,113,133,0.18)'} strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="mt-3 text-[12px] font-medium text-[var(--muted)]">{label}</p>
      <p className="mt-0.5 text-[20px] font-semibold tracking-tight">{value}</p>
      {change !== undefined && change !== null ? (
        <p className={`mt-1 text-[12px] font-semibold ${positive ? 'text-emerald-600' : 'text-rose-500'}`}>
          {positive ? '↑' : '↓'} {Math.abs(Number(change))}%
        </p>
      ) : null}
    </article>
  );
}
