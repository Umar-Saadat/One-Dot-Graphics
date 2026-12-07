export function Logo({ size = 40 }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <span
        className="absolute inset-0 rounded-full"
        style={{ background: 'conic-gradient(from 210deg, #22d3ee, #6366f1 28%, #a855f7 48%, #ec4899 68%, #f59e0b 84%, #22d3ee)' }}
      />
      <span className="absolute rounded-full bg-[#0b1024]" style={{ inset: size * 0.28 }} />
      <span className="absolute rounded-full bg-white" style={{ width: size * 0.16, height: size * 0.16 }} />
    </span>
  );
}
