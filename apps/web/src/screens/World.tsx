import { CHAPTERS, FINALE, isChapterOpen, ITEMS, itemsIn, type Chapter } from '@krazy/economy';
import {
  CurrencyIndicator,
  Heart,
  IconLock,
  IconShop,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  Sparkle,
  WorldScene,
  type SceneId,
} from '@krazy/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useWallet } from '../app/wallet';
import { BuildSheet } from '../components/BuildSheet';
import { Sheet } from '../components/Sheet';
import { TabBar } from '../components/TabBar';

function lockText(chapter: Chapter): string {
  if (chapter.id === 'home') return 'נפתחת כשכל העולם בנוי';
  const prev = CHAPTERS.find((c) => c.id === chapter.unlockAfter?.chapter);
  // ב + הגן = בגן: the definite article folds into the preposition.
  return `נפתח אחרי ${chapter.unlockAfter?.built} בניינים ב${(prev?.name ?? '').replace(/^ה/, '')}`;
}

export function World() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(params.get('fresh'));
  const [celebrate, setCelebrate] = useState(false);
  const [lit, setLit] = useState(false);
  const refs = useRef<Record<string, HTMLElement | null>>({});

  const complete = wallet.owned.has(FINALE);
  const built = ITEMS.filter((i) => wallet.owned.has(i.id)).length;

  const onBuilt = (id: string) => {
    setSelected(null);
    setFresh(id);
  };

  // A fresh build (here or from the shop): scroll to it, and celebrate the finale.
  useEffect(() => {
    if (!fresh) return;
    const chapter = ITEMS.find((i) => i.id === fresh)?.chapter;
    if (chapter) refs.current[chapter]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (params.has('fresh')) setParams({}, { replace: true });
    if (fresh === FINALE) {
      const t = window.setTimeout(() => setCelebrate(true), 900);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  return (
    <div className="page page--tabs world">
      <header className="world__head">
        <div className="world__title-row">
          <div>
            <h1 className="world__title">העולם שלי</h1>
            <p className="world__sub">
              בנית {built} מתוך {ITEMS.length}
            </p>
          </div>
          <CurrencyIndicator amount={wallet.stars} />
        </div>
        <ProgressBar value={built / ITEMS.length} label="התקדמות בבניית העולם" />
        <div className="world__actions">
          <SecondaryButton small onClick={() => navigate('/shop')}>
            <IconShop size={18} />
            חנות
          </SecondaryButton>
          {complete && (
            <SecondaryButton small onClick={() => setLit((v) => !v)}>
              {lit ? 'בוקר' : 'ערב'}
            </SecondaryButton>
          )}
        </div>
      </header>

      {CHAPTERS.map((chapter) => {
        const open = isChapterOpen(chapter, wallet.owned);
        const items = itemsIn(chapter.id);
        const count = items.filter((i) => wallet.owned.has(i.id)).length;
        return (
          <section key={chapter.id} className="world-ch" ref={(el) => (refs.current[chapter.id] = el)}>
            <div className="world-ch__head">
              <div>
                <h2 className="world-ch__name">{chapter.name}</h2>
                <p className="world-ch__tag">{chapter.tagline}</p>
              </div>
              <span className={`world-ch__count ${count === items.length ? 'is-done' : ''}`}>
                {count}/{items.length}
              </span>
            </div>
            <div className={`world-ch__scene ${open ? '' : 'is-locked'}`}>
              <WorldScene
                scene={chapter.id as SceneId}
                slots={items}
                owned={wallet.owned}
                fresh={fresh}
                lit={lit}
                interactive={open}
                onSlot={(id) => !wallet.owned.has(id) && setSelected(id)}
                label={`${chapter.name}: ${count} מתוך ${items.length} נבנו`}
              />
              {!open && (
                <div className="world-ch__lock">
                  <IconLock size={20} />
                  <span>{lockText(chapter)}</span>
                </div>
              )}
            </div>
          </section>
        );
      })}

      <BuildSheet itemId={selected} onClose={() => setSelected(null)} onBuilt={onBuilt} />

      <Sheet open={celebrate} onClose={() => setCelebrate(false)} label="העולם הושלם">
        <div className="finale">
          <div className="finale__marks" aria-hidden="true">
            <Sparkle size={16} />
            <Heart size={22} filled color="var(--dusty-rose)" />
            <Sparkle size={12} />
          </div>
          <h2 className="finale__title">העולם שלך שלם</h2>
          <p className="finale__text">כל {ITEMS.length} הבניינים עומדים. עכשיו אפשר להדליק את האורות.</p>
          <PrimaryButton
            block
            onClick={() => {
              setLit(true);
              setCelebrate(false);
            }}
          >
            להדליק את האורות
          </PrimaryButton>
        </div>
      </Sheet>

      <TabBar />
    </div>
  );
}
