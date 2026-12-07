export function Pagination({ meta, page, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-2 pt-4 text-sm text-[var(--muted)]">
      <span>{meta.total} records</span>
      <div className="flex items-center gap-2">
        <button className="btn btn-ghost px-3 py-2" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="font-semibold text-[var(--text)]">{page} / {meta.pages}</span>
        <button className="btn btn-ghost px-3 py-2" type="button" disabled={page >= meta.pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
