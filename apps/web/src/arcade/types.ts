/** Every arcade game gets this: report the final score (and a win, where there is one) once. */
export interface ArcadeGameProps {
  onEnd(score: number, won?: boolean): void;
}
