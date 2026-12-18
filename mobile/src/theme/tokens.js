/**
 * Single source of truth for design tokens.
 *
 * Deliberately plain CommonJS so `tailwind.config.js` and the TypeScript app code
 * can both read the same values — one file to replace when the Figma tokens land.
 *
 * Values below are pulled from the **NÉHO UI UX Design** Figma file
 * (fileKey `VpxA0XvvVTVHOdwNCbAiKs`). The file defines no Figma *variables*
 * (`get_variable_defs` returns `{}`), so these were read off the actual fills and
 * text styles on the design's own frames. Sampled nodes are cited per group.
 *
 * NÉHO is a monochrome, editorial system: an off-white canvas, near-black actions,
 * and exactly two text greys. There is no chromatic brand hue — resist adding one.
 */

/**
 * Hexes sampled directly from Figma. Every other value in this file is either one
 * of these or a ramp step interpolated between them, so this is the list to check
 * against the design when something looks off.
 */
const sampled = {
  action: '#0F0F15', // primary button + active pill      (1052:3059, 1052:4867, 1052:4772)
  canvas: '#FDFDFD', // screen background + on-dark label  (1052:3029, 1052:4768, 1052:4773)
  textPrimary: '#111111', // headings, button labels, wordmark  (1052:3036, 1052:4767)
  textMuted: '#5D5D5D', // supporting copy, inactive pill     (1052:3037, 1052:4775)
  border: '#C8C8C8', // input + secondary button outline   (1052:3039, 1052:4768)
  error: '#D14747', // invalid OTP box + error copy       (1052:3420, 1052:3422)
};

const colors = {
  /**
   * Brand / action. NÉHO's "primary" is near-black rather than a hue, so this is a
   * neutral ramp anchored on the sampled action colour at 600 — the step
   * `components/ui/button.tsx` renders as a filled button.
   */
  primary: {
    50: '#F4F4F5',
    100: '#E6E6E9',
    200: '#C9C9D0',
    300: '#A3A3AE',
    400: '#6E6E7C',
    500: '#3A3A45',
    600: sampled.action, // #0F0F15 — filled button / active pill
    700: '#0B0B10',
    800: '#08080C',
    900: '#050508',
  },

  /**
   * !! NOT YET SAMPLED FROM FIGMA !!
   * The design's "Cosmic" mode almost certainly introduces an accent, but the
   * Terra/Cosmic toggle (1052:4771) renders Cosmic in the same greys as Terra, so
   * nothing chromatic has appeared yet. Left as the previous placeholder on
   * purpose — do not treat these as design-approved.
   */
  accent: {
    100: '#EDE9FE',
    300: '#C4B5FD',
    500: '#8B5CF6',
    700: '#6D28D9',
  },

  /**
   * !! READ OFF SCREENSHOTS, NOT THE FIGMA FILE !!
   * Cosmic mode inverts the canvas. These are matched to the dark cosmic frames
   * shared as images, not sampled from Figma nodes like the values above — the
   * MCP budget ran out before those frames could be pulled. The *structure* is
   * the same monochrome system: one canvas, one raised surface, one border, two
   * text greys. Replace the hexes, keep the keys.
   */
  cosmic: {
    canvas: '#0B0B12',
    surface: '#16161F',
    raised: '#20202C',
    border: '#2E2E3C',
    textPrimary: '#F5F5F7',
    textMuted: '#9A9AA8',
  },

  /** Neutrals. 50/300/500/900 are sampled; the rest interpolate between them. */
  ink: {
    50: sampled.canvas, // #FDFDFD — screen background
    100: '#F4F4F4',
    200: '#E4E4E4',
    300: sampled.border, // #C8C8C8 — borders
    400: '#949494',
    500: sampled.textMuted, // #5D5D5D — secondary text
    600: '#4A4A4A',
    700: '#333333',
    800: '#1F1F1F',
    900: sampled.textPrimary, // #111111 — primary text
    950: '#0A0A0A',
  },

  danger: sampled.error, // #D14747 — sampled from the OTP error state (1052:3422)

  /**
   * !! NOT YET SAMPLED FROM FIGMA !!
   * No success/warning/info state has surfaced in the frames read so far. Kept so
   * existing components keep compiling; replace once those screens are pulled.
   */
  success: '#16A34A',
  warning: '#F59E0B',
  info: '#2563EB',

  like: '#22C55E',
  pass: '#F43F5E',
  superlike: '#8B5CF6',
};

/** Sampled: 10px buttons/inputs, 25px icon buttons, 50–80px pills. */
const radius = {
  none: '0px',
  sm: '6px',
  md: '10px', // buttons, inputs           (1052:3039, 1052:3059)
  lg: '16px',
  xl: '25px', // 40px icon button          (1052:4768)
  '2xl': '32px',
  full: '9999px', // Terra/Cosmic + action pills (1052:4772, 1052:4865)
};

/**
 * 4pt scale. The design lays out a 375px frame with 335px content, i.e. a 20px
 * gutter — that is `spacing.5`, so screen padding should read `px-5`.
 */
const spacing = {
  0: '0px',
  0.5: '2px',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px', // screen gutter (375 frame − 335 content)
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
  20: '80px',
};

/** Sizes observed in the design: 12 caption, 14 body/button, 20 title, 30 wordmark. */
const fontSize = {
  '2xs': ['10px', { lineHeight: '14px' }], // fact chips     (1052:4800)
  xs: ['12px', { lineHeight: '16px' }], // captions, pills   (1052:3058, 1052:4773)
  sm: ['14px', { lineHeight: '20px' }], // body, buttons     (1052:3037, 1052:3045)
  base: ['16px', { lineHeight: '24px' }],
  lg: ['18px', { lineHeight: '26px' }],
  xl: ['20px', { lineHeight: '28px' }], // screen titles     (1052:3036, 1052:4767)
  '2xl': ['24px', { lineHeight: '32px' }],
  '3xl': ['30px', { lineHeight: '38px' }], // wordmark       (1052:3057)
  '4xl': ['36px', { lineHeight: '44px' }],
};

/**
 * Two families: Unbounded for display/headings, Poppins for everything else.
 * The string values are the names registered with `useFonts` in `app/_layout.tsx`;
 * they must match exactly or React Native silently falls back to the system face.
 */
const fontFamily = {
  display: ['Unbounded_500Medium'], // section + screen headings (1052:3036)
  sans: ['Poppins_400Regular'], // body copy
  // NOT named `medium`/`semibold`: Tailwind already ships fontWeight utilities
  // under those exact names, and a same-named fontFamily key makes `font-medium`
  // ambiguous. React Native has no synthetic weights anyway — each weight is its
  // own registered face — so weight is always expressed as a family here.
  'body-medium': ['Poppins_500Medium'], // buttons, pills, emphasis
  'body-semibold': ['Poppins_600SemiBold'], // wordmark
};

module.exports = { colors, radius, spacing, fontSize, fontFamily, sampled };
