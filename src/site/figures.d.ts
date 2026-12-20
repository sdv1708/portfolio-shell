export const FORCE_MOTION: boolean;
export type StepReader = (cap: string, k: number, n: number) => void;
export interface FigureHandle {
  destroy(): void;
  restart(): void;
  hold(k: number): void;
}
export function mountFigure(el: Element, name: string, onStep?: StepReader): FigureHandle;
