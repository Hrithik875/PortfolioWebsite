import { CSSProperties, ForwardRefExoticComponent, RefAttributes } from 'react';

export interface HalftoneRevealHandle {
  startIntro: (force?: boolean) => void;
  playIn: () => void;
  playOut: (onDone?: () => void, opts?: { instant?: boolean }) => void;
  /** Snap to fully hidden this frame (for fast scroll-away). */
  hideNow: (onDone?: () => void) => void;
}

export interface HalftoneRevealProps {
  src?: string;
  fit?: 'cover' | 'contain';
  mode?: 'mono' | 'duotone' | 'color';
  shape?: 'dot' | 'ellipse' | 'square' | 'diamond' | 'line' | 'cross';
  cellSize?: number;
  angle?: number;
  dotScale?: number;
  inkColor?: string;
  accentColor?: string;
  paperColor?: string;
  contrast?: number;
  brightness?: number;
  invert?: boolean;
  roughness?: number;
  misregistration?: number;
  revealRadius?: number;
  softness?: number;
  linger?: number;
  reverse?: boolean;
  wander?: boolean;
  clickBurst?: boolean;
  disableHover?: boolean;
  disableDrag?: boolean;
  intro?: boolean;
  playIntro?: boolean;
  introDuration?: number;
  /** Seconds for a full exit (default 0.3). */
  exitDuration?: number;
  className?: string;
  style?: CSSProperties;
}

declare const HalftoneReveal: ForwardRefExoticComponent<
  HalftoneRevealProps & RefAttributes<HalftoneRevealHandle>
>;

export default HalftoneReveal;