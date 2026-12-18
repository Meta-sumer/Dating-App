import Svg, { Path } from 'react-native-svg';

/**
 * Brand marks for the sign-in buttons.
 *
 * These are drawn as SVG rather than taken from the icon set because they are
 * trademarks with published shapes, and both Google and Apple require their own
 * mark on a "continue with" button. The icon set has no Google mark at all, and
 * its `Apple` glyph is a *fruit* — a leafed apple — which is the wrong logo
 * rather than an approximation of the right one.
 */

/** The four-colour Google G (Google's identity guidelines, standard artwork). */
export function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"
      />
      <Path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"
      />
      <Path
        fill="#FBBC05"
        d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z"
      />
      <Path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"
      />
    </Svg>
  );
}

/** The Apple mark — solid, single colour, as Apple's guidelines require. */
export function AppleMark({ size = 18, color = '#000000' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M17.05 12.54c-.02-2.44 1.99-3.61 2.08-3.67-1.13-1.66-2.9-1.89-3.53-1.91-1.5-.15-2.93.89-3.69.89-.77 0-1.94-.87-3.19-.84-1.64.02-3.15.95-4 2.42-1.7 2.96-.43 7.34 1.23 9.74.81 1.18 1.78 2.5 3.04 2.45 1.22-.05 1.68-.79 3.16-.79 1.47 0 1.89.79 3.18.76 1.31-.02 2.15-1.2 2.95-2.38.93-1.36 1.31-2.68 1.34-2.75-.03-.01-2.57-.99-2.59-3.9z"
      />
      <Path
        fill={color}
        d="M14.79 5.36c.67-.82 1.13-1.95 1-3.09-.97.04-2.14.65-2.84 1.46-.62.73-1.17 1.88-1.02 2.99 1.08.09 2.19-.55 2.86-1.36z"
      />
    </Svg>
  );
}

/** A filled envelope, matching the weight of the two brand marks beside it. */
export function MailMark({ size = 18, color = '#000000' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M2 6.5A2.5 2.5 0 0 1 4.5 4h15A2.5 2.5 0 0 1 22 6.5v.4l-10 5.5-10-5.5v-.4z"
      />
      <Path
        fill={color}
        d="M2 9.05v8.45A2.5 2.5 0 0 0 4.5 20h15a2.5 2.5 0 0 0 2.5-2.5V9.05l-9.52 5.24a1 1 0 0 1-.96 0L2 9.05z"
      />
    </Svg>
  );
}
