import { STOCK_ID, stockCoins, type CityKind } from '@krazy/economy';
import { store } from '../app/store';
import { rpc } from './account';

/**
 * Wood and stone from the closed city, turned into coins, once for an account. Only looks at the
 * city: `kz_city` would found a new one, and clear purchases on the way.
 */
export async function claimCityStock(): Promise<boolean> {
  const [bought, given] = await Promise.all([store.purchases(), store.bonuses()]);
  if (given.some((b) => b.id === STOCK_ID) || !bought.some((p) => p.itemId === 'hall')) return false;
  const c = await rpc<{ wood: number; stone: number; levels: Partial<Record<CityKind, number>> } | null>('kz_city_stock');
  if (!c) return false;
  await store.addBonus({ id: STOCK_ID, stars: 0, coins: stockCoins({ wood: c.wood, stone: c.stone, levels: c.levels }), at: Date.now(), reason: 'city' });
  return true;
}
