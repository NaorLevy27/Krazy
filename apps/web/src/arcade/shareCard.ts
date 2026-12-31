import { krazykAt, RARITY_LABEL, rarityOf } from '@krazy/economy';
import { krazyk } from '@krazy/ui';

const COLOR = { common: '#b9c4e8', rare: '#5ce1e6', epic: '#b06bff', wonderful: '#ff5ca8', legendary: '#ffd23f' } as const;

/** A picture of a Krazyk to send to a friend: who it is, how rare, and where from. */
export async function shareKrazyk(series: string, i: number, shines = false): Promise<'shared' | 'saved' | 'closed' | 'failed'> {
  const k = krazykAt(series, i), r = rarityOf(i), W = 1080, H = 1350;
  const el = document.createElement('canvas');
  el.width = W;
  el.height = H;
  const g = el.getContext('2d');
  if (!g) return 'failed';
  await Promise.all(["400 90px 'Krazy Pixel'", "800 60px 'Rubik Variable'"].map((f) => document.fonts?.load(f, 'קרייזיק').catch(() => []))).catch(() => undefined);
  g.fillStyle = '#160c45';
  g.fillRect(0, 0, W, H);
  // Rays in the colour of its rarity, from behind it.
  g.save();
  g.translate(W / 2, 600);
  for (let n = 0; n < 18; n++) {
    g.rotate(Math.PI / 9);
    g.globalAlpha = 0.38;
    g.fillStyle = COLOR[r];
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1300, -110);
    g.lineTo(1300, 110);
    g.fill();
  }
  g.restore();
  g.strokeStyle = COLOR[r];
  g.lineWidth = 22;
  g.strokeRect(24, 24, W - 48, H - 48);
  g.imageSmoothingEnabled = false;
  g.drawImage(krazyk(k, shines ? 'shine' : '', 'happy'), W / 2 - 336, 270, 672, 672);
  g.textAlign = 'center';
  g.direction = 'rtl';
  const say = (text: string, y: number, font: string, color: string) => ((g.font = font), (g.fillStyle = color), g.fillText(text, W / 2, y, W - 130));
  say('תפסתי קרייזיק!', 190, "400 104px 'Krazy Pixel', 'Rubik Variable', sans-serif", '#ffffff');
  say(k.name, 1070, "800 108px 'Rubik Variable', sans-serif", '#ffffff');
  g.fillStyle = COLOR[r];
  g.fillRect(W / 2 - 150, 1106, 300, 78);
  say(RARITY_LABEL[r], 1162, "800 52px 'Rubik Variable', sans-serif", '#160c45');
  say('Krazy', 1276, "400 72px 'Krazy Pixel', sans-serif", '#ffd23f');
  return shareCanvas(el, 'krazyk.png', `תפסתי את ${k.name} ב-Krazy!`);
}
/** Through the phone's own share sheet, or saved. */
export async function shareCanvas(el: HTMLCanvasElement, name: string, text: string): Promise<'shared' | 'saved' | 'closed' | 'failed'> {
  const blob = await new Promise<Blob | null>((ok) => el.toBlob(ok, 'image/png'));
  if (!blob) return 'failed';
  const file = new File([blob], name, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'closed' : 'failed';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return 'saved';
}
