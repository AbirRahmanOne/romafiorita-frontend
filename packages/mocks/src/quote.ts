import { products, addons, deliverySettings } from './seed';

export interface QuoteItem {
  variant_id: string;
  quantity: number;
  addons?: string[];
}
export interface QuoteInput {
  items: QuoteItem[];
  delivery_type?: 'standard' | 'midnight';
  delivery_shift?: 'MORNING' | 'EVENING' | null;
}
export interface Quote {
  subtotal_cents: number;
  delivery_cents: number;
  time_fee_cents: number;
  total_cents: number;
  currency: 'EUR';
}

const variantPrice = (id: string): number => {
  for (const p of products) {
    const v = p.variants.find((x) => x.id === id);
    if (v) return v.price_cents;
  }
  throw new Error(`unknown variant_id: ${id}`);
};

const addonPrice = (id: string): number => addons.find((a) => a.id === id)?.price_cents ?? 0;

/** Server-side total. The frontend must display this, never compute its own.
 *  delivery = the chosen shift's price; time fee = the midnight surcharge. */
export function computeQuote({
  items,
  delivery_type = 'standard',
  delivery_shift,
}: QuoteInput): Quote {
  const subtotal_cents = items.reduce((sum, it) => {
    const addonTotal = (it.addons ?? []).reduce((a, id) => a + addonPrice(id), 0);
    return sum + (variantPrice(it.variant_id) + addonTotal) * it.quantity;
  }, 0);
  const midnight = delivery_type === 'midnight';
  const delivery_cents =
    !midnight && delivery_shift ? deliverySettings.shifts[delivery_shift].fee_cents : 0;
  const time_fee_cents = midnight ? deliverySettings.midnight.fee_cents : 0;
  return {
    subtotal_cents,
    delivery_cents,
    time_fee_cents,
    total_cents: subtotal_cents + delivery_cents + time_fee_cents,
    currency: 'EUR',
  };
}
