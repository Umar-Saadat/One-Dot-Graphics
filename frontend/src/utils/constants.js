export const orderStatuses = ['pending', 'confirmed', 'designing', 'printing', 'finishing', 'ready', 'delivered', 'cancelled'];
export const jobStatuses = ['new', 'pending', 'approved', 'in_production', 'quality_check', 'finishing', 'ready', 'completed', 'cancelled'];
export const priorities = ['low', 'normal', 'high', 'urgent'];
export const quoteStatuses = ['draft', 'sent', 'accepted', 'rejected', 'converted', 'expired'];
export const invoiceStatuses = ['unpaid', 'partial', 'paid', 'cancelled'];
export const departments = ['Administration', 'Design', 'Printing', 'Finishing', 'Sales', 'Accounts'];
export const machines = ['Roland TrueVIS VG3', 'HP Latex 570', 'Konica Minolta AccurioPress', 'Mimaki CJV150', 'Heidelberg Speedmaster'];
export const paperTypes = ['Art Paper', 'Glossy', 'Matte', 'Kraft', 'Vinyl', 'Sticker', 'Front-lit Flex', 'Reflective PVC'];
export const paperSizes = ['A5', 'A4', 'A3', '12x18 in', '3x2 ft', '4x8 ft', 'Standard Plate', 'Custom'];
export const colorModes = ['Full Color (CMYK)', 'Black & White', 'Single Color', 'Two Color'];
export const expenseCategories = ['Rent', 'Salaries', 'Utilities', 'Transport', 'Maintenance', 'Supplies', 'Marketing', 'Other'];

export const statusTone = {
  pending: 'bg-amber-500/15 text-amber-500',
  confirmed: 'bg-sky-500/15 text-sky-500',
  designing: 'bg-orange-500/15 text-orange-500',
  printing: 'bg-violet-500/15 text-violet-400',
  finishing: 'bg-cyan-500/15 text-cyan-500',
  ready: 'bg-teal-500/15 text-teal-500',
  delivered: 'bg-emerald-500/15 text-emerald-500',
  completed: 'bg-emerald-500/15 text-emerald-500',
  cancelled: 'bg-rose-500/15 text-rose-500',
  unpaid: 'bg-rose-500/15 text-rose-500',
  partial: 'bg-amber-500/15 text-amber-500',
  paid: 'bg-emerald-500/15 text-emerald-500',
  draft: 'bg-slate-500/15 text-slate-400',
  sent: 'bg-sky-500/15 text-sky-500',
  accepted: 'bg-emerald-500/15 text-emerald-500',
  rejected: 'bg-rose-500/15 text-rose-500',
  converted: 'bg-violet-500/15 text-violet-400',
  expired: 'bg-slate-500/15 text-slate-400',
  new: 'bg-slate-500/15 text-slate-400',
  approved: 'bg-sky-500/15 text-sky-500',
  in_production: 'bg-violet-500/15 text-violet-400',
  quality_check: 'bg-amber-500/15 text-amber-500',
  queued: 'bg-slate-500/15 text-slate-400',
  assigned: 'bg-orange-500/15 text-orange-500',
  on_hold: 'bg-amber-500/15 text-amber-500',
  in: 'bg-emerald-500/15 text-emerald-500',
  low: 'bg-orange-500/15 text-orange-400',
  out: 'bg-rose-500/15 text-rose-400',
  active: 'bg-emerald-500/15 text-emerald-500',
  inactive: 'bg-slate-500/15 text-slate-400',
  on_leave: 'bg-amber-500/15 text-amber-500',
  cash: 'bg-emerald-500/15 text-emerald-500',
  bank: 'bg-sky-500/15 text-sky-500',
  low: 'bg-orange-500/15 text-orange-400',
  normal: 'bg-sky-500/15 text-sky-500',
  high: 'bg-orange-500/15 text-orange-400',
  urgent: 'bg-rose-500/15 text-rose-400',
};

export const statusLabel = {
  in: 'In Stock',
  low: 'Low Stock',
  out: 'Out of Stock',
  on_hold: 'On Hold',
  on_leave: 'On Leave',
};
