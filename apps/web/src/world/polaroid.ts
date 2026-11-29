/*
 * A snapshot of the city as an instant photo: the map as it is on screen, in a white frame
 * with a wider bottom edge and a hand-written caption. Drawn on a canvas, so it can be shared
 * or saved as a PNG.
 */

export interface Caption {
  readonly title: string;
  readonly line: string;
}

const W = 1080;
const H = 1320;
const PAD = 60;
const PHOTO = W - PAD * 2;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('snapshot'));
    img.src = src;
  });
}

export async function cityPolaroid(svg: SVGSVGElement, caption: Caption): Promise<Blob> {
  const { width, height } = svg.getBoundingClientRect();
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  // Rendered at twice the size it has on screen, so the photo stays sharp.
  clone.setAttribute('width', String(width * 2));
  clone.setAttribute('height', String(height * 2));
  const xml = new XMLSerializer().serializeToString(clone);
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;

  // The frame: warm white, the faintest edge.
  g.fillStyle = '#FDFBF7';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(118, 86, 78, 0.12)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, W - 3, H - 3);

  // The photo: the sky colour of the city, then the map, cropped square from the middle.
  const sky = g.createRadialGradient(W / 2, PAD + PHOTO * 0.4, 40, W / 2, PAD + PHOTO * 0.4, PHOTO * 0.8);
  sky.addColorStop(0, '#FBF6F2');
  sky.addColorStop(0.7, '#F6E8E4');
  sky.addColorStop(1, '#F1DCD8');
  g.fillStyle = sky;
  g.fillRect(PAD, PAD, PHOTO, PHOTO);
  const scale = Math.max(PHOTO / img.width, PHOTO / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  g.save();
  g.beginPath();
  g.rect(PAD, PAD, PHOTO, PHOTO);
  g.clip();
  g.drawImage(img, PAD + (PHOTO - dw) / 2, PAD + (PHOTO - dh) / 2, dw, dh);
  // A soft film glow at the corners.
  const vignette = g.createRadialGradient(W / 2, PAD + PHOTO / 2, PHOTO * 0.35, W / 2, PAD + PHOTO / 2, PHOTO * 0.75);
  vignette.addColorStop(0, 'rgba(255,255,255,0)');
  vignette.addColorStop(1, 'rgba(118,86,78,0.12)');
  g.fillStyle = vignette;
  g.fillRect(PAD, PAD, PHOTO, PHOTO);
  g.restore();

  // The caption, written on the wide bottom edge.
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.fillStyle = '#5E423B';
  g.font = `700 64px ${font}`;
  g.fillText(caption.title, W / 2, PAD + PHOTO + 118);
  g.fillStyle = '#9C7F77';
  g.font = `400 34px ${font}`;
  g.fillText(caption.line, W / 2, PAD + PHOTO + 178);
  g.direction = 'ltr';
  g.textAlign = 'left';
  g.fillStyle = '#D99DA5';
  g.font = `800 28px ${font}`;
  g.fillText('Krazy ♥', PAD, H - 36);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('snapshot'))), 'image/png'));
}
