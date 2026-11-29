import { EMPTY_LEDGER, furnId, PLUSH_PREFIX, ticketBalance, ticketsFor, wearId, type ArcadeLedger, type Machine, type MachineId, type Prize } from '@krazy/economy';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useWallet } from './wallet';

/*
 * The arcade's ticket book, kept on this device (and in the backup with the other krazy.* keys).
 * A play is paid in stars once, and paid out in tickets once, both under the same play id.
 */

const KEY = 'krazy.arcade';
const listeners = new Set<() => void>();
let ledger: ArcadeLedger = read();

function read(): ArcadeLedger {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ArcadeLedger | null;
    return l && typeof l.plays === 'object' && typeof l.spent === 'object' ? l : EMPTY_LEDGER;
  } catch {
    return EMPTY_LEDGER;
  }
}

function write(next: ArcadeLedger) {
  ledger = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full: the tickets last this visit.
  }
  listeners.forEach((l) => l());
}

export function useArcade() {
  const wallet = useWallet();
  const book = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ledger,
  );
  const building = wallet.purchases.find((p) => p.itemId === 'arcade');
  const level = building ? wallet.levels.get(building.id) ?? 1 : 0;

  /** Pays for one play. Returns its id, or why it couldn't. */
  const pay = useCallback(
    async (m: Machine): Promise<{ ok: true; id: string } | { ok: false; missing: number }> => {
      const id = `arcade:${m.id}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      const r = await wallet.buyOnce(id, m.price);
      if (r.ok) return { ok: true, id };
      return { ok: false, missing: r.reason === 'stars' ? r.missing : 0 };
    },
    [wallet],
  );

  /** Pays out a finished play, once (`extra`: bonus tickets, e.g. a plush she already had). Returns the tickets won. */
  const finish = useCallback((id: string, m: MachineId, score: number, won = false, extra = 0) => {
    if (ledger.plays[id]) return ledger.plays[id]!.tickets;
    const tickets = ticketsFor(m, score, won) + extra;
    write({ ...ledger, plays: { ...ledger.plays, [id]: { m, score, tickets, at: Date.now() } } });
    return tickets;
  }, []);

  /** Trades tickets for a prize: the tickets go first, then the prize is given. */
  const redeem = useCallback(
    async (p: Prize): Promise<boolean> => {
      if (ticketBalance(ledger) < p.tickets) return false;
      const id = `${p.id}:${Date.now().toString(36)}`;
      write({ ...ledger, spent: { ...ledger.spent, [id]: { prize: p.id, tickets: p.tickets, at: Date.now() } } });
      if (p.kind === 'plush') await wallet.buyOnce(`${PLUSH_PREFIX}${p.gives}`, 0);
      else if (p.kind === 'wear') await wallet.buyOnce(wearId(p.gives), 0);
      else if (p.kind === 'furniture') await wallet.buyOnce(furnId(p.gives), 0);
      else if (p.kind === 'city') await wallet.grant(p.gives);
      else await wallet.claim(`tix:${id}`, Number(p.gives), 'arcade');
      return true;
    },
    [wallet],
  );

  const tickets = useMemo(() => ticketBalance(book), [book]);
  const owns = useCallback((p: Prize) => {
    const key = p.kind === 'plush' ? `${PLUSH_PREFIX}${p.gives}` : p.kind === 'wear' ? wearId(p.gives) : p.kind === 'furniture' ? furnId(p.gives) : null;
    return key ? wallet.owned.has(key) : false;
  }, [wallet.owned]);

  return { book, tickets, level, hasArcade: !!building, pay, finish, redeem, owns };
}
