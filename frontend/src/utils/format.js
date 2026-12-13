export function money(value, digits) {
  const number = Number(value || 0);
  const fraction = digits ?? (Number.isInteger(number) ? 0 : 2);
  return `PKR ${number.toLocaleString('en-PK', {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}/.test(String(value)) && String(value).length >= 10 && String(value)[10] !== 'T') {
    const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.round(diff / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

export function todayInput() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function monthStart() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-01`;
}

export function titleCase(value) {
  return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export function errorMessage(error, fallback = 'Something went wrong.') {
  return error?.response?.data?.message || error?.message || fallback;
}

export async function saveBlob(response, filename) {
  const blob = response.data;
  const type = String(response.headers?.['content-type'] || blob?.type || '');
  if (type.includes('json')) {
    const text = await blob.text();
    let message = 'The file could not be created.';
    try { message = JSON.parse(text).message || message; } catch { /* the body was not JSON */ }
    throw new Error(message);
  }
  if (filename.endsWith('.pdf')) {
    const mark = await blob.slice(0, 5).text();
    if (mark !== '%PDF-') throw new Error('The PDF could not be created. Please try again.');
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function fieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return Object.fromEntries(list.map((item) => [item.path, item.message]));
}
