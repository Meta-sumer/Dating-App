type Ramp<K extends string | number> = Record<K, string>;

export declare const colors: {
  primary: Ramp<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900>;
  accent: Ramp<100 | 300 | 500 | 700>;
  ink: Ramp<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950>;
  /** Cosmic mode's inverted canvas. Keys, not steps — see tokens.js. */
  cosmic: Ramp<'canvas' | 'surface' | 'raised' | 'border' | 'textPrimary' | 'textMuted'>;
  success: string;
  warning: string;
  danger: string;
  info: string;
  like: string;
  pass: string;
  superlike: string;
};

export declare const radius: Record<string, string>;
export declare const spacing: Record<string, string>;
export declare const fontSize: Record<string, [string, { lineHeight: string }]>;

/** Font stacks, keyed to the faces registered with `useFonts` in `app/_layout.tsx`. */
export declare const fontFamily: {
  display: string[];
  sans: string[];
  'body-medium': string[];
  'body-semibold': string[];
};

/** The raw hexes read off the NÉHO Figma frames, before any ramp interpolation. */
export declare const sampled: {
  action: string;
  canvas: string;
  textPrimary: string;
  textMuted: string;
  border: string;
  error: string;
};
