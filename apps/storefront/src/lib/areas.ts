import { deliveryAreas, type DeliveryArea } from '@rf/mocks';

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true';
const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';

/**
 * Active Rome delivery areas for server components (delivery page, home, FAQ), ISR-cached.
 * Never throws (build-safe): falls back to the client's seeded list.
 */
export async function getAreas(): Promise<DeliveryArea[]> {
  if (USE_MOCKS) return deliveryAreas;
  try {
    const res = await fetch(`${API}/v1/delivery/areas`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10_000), // unreachable API must not hang the build
    });
    if (!res.ok) return deliveryAreas;
    return ((await res.json()) as { items: DeliveryArea[] }).items;
  } catch {
    return deliveryAreas;
  }
}

export const areaName = (a: DeliveryArea, locale: string) =>
  locale === 'it' ? a.name_it : a.name_en;
