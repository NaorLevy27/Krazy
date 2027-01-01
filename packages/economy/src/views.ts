/* A view behind the board, for coins. It helps in nothing. */
export interface Scene {
  readonly id: string;
  readonly name: string;
  readonly price: number;
}
export const SCENES: readonly Scene[] = [
  { id: 'space', name: 'חלל', price: 3_000 },
  { id: 'forest', name: 'יער בלילה', price: 3_000 },
  { id: 'sea', name: 'מתחת למים', price: 5_000 },
  { id: 'town', name: 'עיר בגשם', price: 5_000 },
  { id: 'candy', name: 'ארץ הממתקים', price: 8_000 },
  { id: 'lava', name: 'הר געש', price: 8_000 },
];
export const sceneItem = (id: string) => `scene:${id}`;
