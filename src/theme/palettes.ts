/**
 * The palettes the admin can pick in Settings. Each defines only the base roles
 * per mode; `colors.ts` derives the rest (pressed states, inverse, depth…), so
 * adding a palette is one entry here. Every palette is contrast-checked with
 * the playbook's check_contrast.py (WCAG AA for text and the accent button).
 */
export interface BaseColors {
  canvas: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentPressed: string;
  onAccent: string;
  danger: string;
  success: string;
  warning: string;
}

const STATUS_LIGHT = { danger: '#C62828', success: '#2E7D32', warning: '#B26A00' };
const STATUS_DARK = { danger: '#EF5350', success: '#66BB6A', warning: '#FFB74D' };

export const PALETTES = {
  /** URUX navy — matches the app icon and the URUX brand. */
  navy: {
    light: {
      canvas: '#F4F6FA', background: '#FFFFFF', surface: '#E9EEF7', surfaceMuted: '#DCE3F0', border: '#D6DEEC', borderStrong: '#B9C4DA',
      text: '#0B1430', textSecondary: '#4A5672', textTertiary: '#6A7591',
      accent: '#1D4ED8', accentPressed: '#1E40AF', onAccent: '#FFFFFF', ...STATUS_LIGHT,
    },
    dark: {
      canvas: '#0A0F1E', background: '#111830', surface: '#18213D', surfaceMuted: '#1F2A4A', border: '#263156', borderStrong: '#36436E',
      text: '#E8EDF8', textSecondary: '#9AA6C3', textTertiary: '#7F8BA8',
      accent: '#60A5FA', accentPressed: '#93C5FD', onAccent: '#071226', ...STATUS_DARK,
    },
  },
  /** The original indigo. */
  indigo: {
    light: {
      canvas: '#F5F6FB', background: '#FFFFFF', surface: '#ECEEF8', surfaceMuted: '#D9DDEF', border: '#D9DDEF', borderStrong: '#BFC4E0',
      text: '#12142B', textSecondary: '#52567A', textTertiary: '#6B6F93',
      accent: '#4F46E5', accentPressed: '#4338CA', onAccent: '#FFFFFF', ...STATUS_LIGHT,
    },
    dark: {
      canvas: '#0C0D1A', background: '#14162A', surface: '#1C1F38', surfaceMuted: '#242846', border: '#2B2F52', borderStrong: '#3A3F6B',
      text: '#ECEDFA', textSecondary: '#A3A7CC', textTertiary: '#8387B0',
      accent: '#8B93FF', accentPressed: '#A5ABFF', onAccent: '#0C0D1A', ...STATUS_DARK,
    },
  },
  emerald: {
    light: {
      canvas: '#F6F8F7', background: '#FFFFFF', surface: '#EEF3F1', surfaceMuted: '#E0E9E5', border: '#DCE5E1', borderStrong: '#BFCEC8',
      text: '#0E1A16', textSecondary: '#4A5B55', textTertiary: '#66776F',
      accent: '#0B7A5A', accentPressed: '#08664B', onAccent: '#FFFFFF', ...STATUS_LIGHT,
    },
    dark: {
      canvas: '#0A110F', background: '#111A17', surface: '#17231F', surfaceMuted: '#1D2B26', border: '#243530', borderStrong: '#33483F',
      text: '#ECF4F1', textSecondary: '#9DB2AA', textTertiary: '#7F958D',
      accent: '#3DD6A4', accentPressed: '#6EE2BC', onAccent: '#05231A', ...STATUS_DARK,
    },
  },
  mono: {
    light: {
      canvas: '#F5F5F5', background: '#FFFFFF', surface: '#EFEFEF', surfaceMuted: '#E4E4E4', border: '#E2E2E2', borderStrong: '#C7C7C7',
      text: '#000000', textSecondary: '#595959', textTertiary: '#767676',
      accent: '#000000', accentPressed: '#333333', onAccent: '#FFFFFF', ...STATUS_LIGHT,
    },
    dark: {
      canvas: '#000000', background: '#111111', surface: '#1A1A1A', surfaceMuted: '#232323', border: '#2A2A2A', borderStrong: '#3D3D3D',
      text: '#F5F5F5', textSecondary: '#A3A3A3', textTertiary: '#8A8A8A',
      accent: '#FFFFFF', accentPressed: '#D4D4D4', onAccent: '#000000', ...STATUS_DARK,
    },
  },
  sunrise: {
    light: {
      canvas: '#FFF8F3', background: '#FFFFFF', surface: '#FFEFE4', surfaceMuted: '#F8E2D3', border: '#F3DCCB', borderStrong: '#E3C2AB',
      text: '#1F1410', textSecondary: '#6B5548', textTertiary: '#876F61',
      accent: '#C2410C', accentPressed: '#9A3412', onAccent: '#FFFFFF', ...STATUS_LIGHT,
    },
    dark: {
      canvas: '#140E0A', background: '#1D1510', surface: '#271C15', surfaceMuted: '#30231A', border: '#3A2A20', borderStrong: '#4E3A2D',
      text: '#FBEFE6', textSecondary: '#BFA695', textTertiary: '#A08777',
      accent: '#FF8A4C', accentPressed: '#FFA878', onAccent: '#2A1100', ...STATUS_DARK,
    },
  },
} as const satisfies Record<string, { light: BaseColors; dark: BaseColors }>;

export type PaletteName = keyof typeof PALETTES;
export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];
export const DEFAULT_PALETTE: PaletteName = 'navy';
