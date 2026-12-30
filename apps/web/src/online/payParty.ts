import type { Wallet } from '../app/wallet';
import { syncNow } from './account';
import { noteParty, openParties, isLocal, outcomeIn, refreshParties, starsFor, type Party } from './party';
import { rpc } from './account';

const paying = new Set<string>();
/** What a game that is over gave, once, wherever it is seen from. Bots count as one rival, so the tenth in a day gives little heat. */
export async function payParty(p: Party, wallet: Pick<Wallet, 'claim' | 'heatDuels' | 'bonusIds'>): Promise<void> {
  const me = p.seats.find((s) => s.seat === p.me), id = `party:${p.id}`;
  if (!me || p.status !== 'done' || paying.has(id)) return;
  paying.add(id);
  const stars = starsFor(p), rival = p.seats.find((s) => s.seat !== p.me && s.human);
  if (stars && !wallet.bonusIds.has(id)) await wallet.claim(id, stars, 'duel');
  await wallet.heatDuels([{ id, at: Date.now(), difficulty: p.level, outcome: outcomeIn(p), quit: me.gone, rival: rival?.id ?? 'bot', games: (p.games ?? []).slice(0, me.rounds.length || 1), rivalHeat: null }]);
  noteParty(p.id, false);
  if (!isLocal(p.id)) void refreshParties().catch(() => undefined);
  void syncNow();
}
/** Games that ended while the app was away. */
export async function settleParties(wallet: Pick<Wallet, 'claim' | 'heatDuels' | 'bonusIds'>): Promise<void> {
  for (const id of openParties()) {
    if (isLocal(id)) {
      noteParty(id, false);
      continue;
    }
    const p = await rpc<Party>('kz_party', { p_party: id }).catch((e: { code?: string }) => (e.code === 'no_room' ? null : undefined));
    if (p === null || p?.status === 'closed') noteParty(id, false);
    else if (p?.status === 'done') await payParty(p, wallet);
  }
}
