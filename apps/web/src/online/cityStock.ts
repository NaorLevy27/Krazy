import { STOCK_ID, stockCoins, type CityKind } from '@krazy/economy';
import { store } from '../app/store';
import { rpc } from './account';

/**
 * Wood and stone from the closed city, turned into coins, once for an account. Only for those
 * who had a city: asking the server would otherwise found a new one.
 */
export async function claimCityStock(): Promise<boolean> {
  const [bought, given] = await Promise.all([store.purchases(), store.bonuses()]);
  if (given.some((b) => b.id === STOCK_ID) || !bought.some((p) => p.itemId === 'hall')) return false;
  const c = await rpc<{ wood: number; stone: number; buildings?: Partial<Record<CityKind, { level: number }>> }>('kz_city');
  const levels = Object.fromEntries(Object.entries(c.buildings ?? {}).map(([k, b]) => [k, b?.level ?? 0]));
  await store.addBonus({ id: STOCK_ID, stars: 0, coins: stockCoins({ wood: c.wood, stone: c.stone, levels }), at: Date.now(), reason: 'city' });
  return true;
}
