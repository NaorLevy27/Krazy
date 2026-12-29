/** The arcade's coin, with a chilli on it. */
export const IconCoin = ({ size = 16, className = '' }: { size?: number; className?: string }) => (
  <svg className={`coin ${className}`} width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2z" fill="#a86400" />
    <path d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z" fill="#ffd23f" />
    <path d="M5 2h6v1H5zM3 3h2v1H4v1H3zM2 5h1v5H2z" fill="#fff3a6" />
    <path d="M9 4h2v1h-1v1H9zM8 6h3v2h-1v2H8v1H6v1H5v-1h1v-1h1V8h1z" fill="#d1268b" />
  </svg>
);
export const coinsText = (n: number) => Math.round(n).toLocaleString('en-US');
/** "400" and a coin, kept together in any direction. */
export const Coins = ({ n, sign = '', size = 14 }: { n: number; sign?: '' | '+' | '−'; size?: number }) => (
  <span className="coins" aria-label={`${sign}${coinsText(n)} מטבעות`}>
    <bdi dir="ltr">
      {sign}
      {coinsText(n)}
    </bdi>
    <IconCoin size={size} />
  </span>
);
/** The balance, short where there is little room: 53.2K. */
export const coinsShort = (n: number) => (n < 100_000 ? coinsText(n) : n < 1_000_000 ? `${Math.floor(n / 1000)}K` : `${(Math.floor(n / 100_000) / 10).toFixed(1)}M`);
