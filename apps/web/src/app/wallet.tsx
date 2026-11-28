import { balance, canBuy, itemById, type BuyCheck } from '@krazy/economy';
import type { Purchase, ResultRecord } from '@krazy/storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { registry } from './games';
import { store } from './store';

interface Wallet {
  ready: boolean;
  stars: number;
  owned: ReadonlySet<string>;
  results: readonly ResultRecord[];
  purchases: readonly Purchase[];
  check(itemId: string): BuyCheck;
  buy(itemId: string): Promise<BuyCheck>;
  refresh(): Promise<void>;
}

const WalletContext = createContext<Wallet | null>(null);

/** One source of truth for stars and the world, so every screen shows the same balance. */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<ResultRecord[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const [r, p] = await Promise.all([store.results(), store.purchases()]);
    setResults(r);
    setPurchases(p);
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const stars = useMemo(
    () =>
      balance(
        results.map((r) => ({ seed: r.seed, gameId: r.gameId, solved: r.result.solved, stars: r.stars ?? 0 })),
        purchases,
        registry.list().length,
      ),
    [results, purchases],
  );
  const owned = useMemo(() => new Set(purchases.map((p) => p.itemId)), [purchases]);

  const check = useCallback((itemId: string) => canBuy(itemId, owned, stars), [owned, stars]);

  const buy = useCallback(
    async (itemId: string) => {
      const verdict = canBuy(itemId, owned, stars);
      if (!verdict.ok) return verdict;
      await store.addPurchase({ itemId, price: itemById(itemId)!.price, at: Date.now() });
      await refresh();
      return verdict;
    },
    [owned, stars, refresh],
  );

  const value = useMemo(
    () => ({ ready, stars, owned, results, purchases, check, buy, refresh }),
    [ready, stars, owned, results, purchases, check, buy, refresh],
  );
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet outside WalletProvider');
  return ctx;
}
