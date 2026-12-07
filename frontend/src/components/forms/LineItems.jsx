export function LineItems({ items, products, onChange }) {
  function update(index, patch) {
    const next = items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item));
    onChange(next);
  }
  function chooseProduct(index, productId) {
    const product = products.find((item) => String(item.id) === String(productId));
    update(index, {
      productId,
      description: product?.name || items[index].description,
      unitPrice: product ? product.sale_price : items[index].unitPrice,
    });
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="grid gap-2 rounded-2xl border border-[var(--line)] p-3 md:grid-cols-12">
          <select className="select md:col-span-3" value={item.productId || ''} onChange={(event) => chooseProduct(index, event.target.value)}>
            <option value="">Custom line</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
          <input className="field md:col-span-4" placeholder="Description" value={item.description} onChange={(event) => update(index, { description: event.target.value })} required />
          <input className="field md:col-span-2" type="number" min="0.01" step="0.01" value={item.quantity} onChange={(event) => update(index, { quantity: event.target.value })} required />
          <input className="field md:col-span-2" type="number" min="0" step="0.01" value={item.unitPrice} onChange={(event) => update(index, { unitPrice: event.target.value })} required />
          <button className="btn btn-ghost md:col-span-1" type="button" onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} disabled={items.length === 1}>✕</button>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <button className="btn btn-soft" type="button" onClick={() => onChange([...items, { productId: '', description: '', quantity: 1, unitPrice: 0 }])}>Add line</button>
        <p className="text-sm font-bold">Subtotal Rs. {subtotal.toLocaleString('en-PK')}</p>
      </div>
    </div>
  );
}

export function totals(items, discount = 0, taxRate = 0) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0);
  const safeDiscount = Math.min(subtotal, Number(discount) || 0);
  const tax = ((subtotal - safeDiscount) * (Number(taxRate) || 0)) / 100;
  return { subtotal, discount: safeDiscount, tax, total: subtotal - safeDiscount + tax };
}
