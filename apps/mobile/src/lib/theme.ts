import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F5F2',
  surface: '#FFFFFF',
  surfaceAlt: '#EFEDE8',
  text: '#1B1B1F',
  textMuted: '#6B6A70',
  border: '#E2E0DA',
  primary: '#6D3FD9',
  onPrimary: '#FFFFFF',
  danger: '#C8372D',
  warn: '#B86E00',
  warnBg: '#FFF1DA',
  ok: '#1F7A4D',
  dangerBg: '#FBE4E1',
};

const dark: typeof light = {
  bg: '#121215',
  surface: '#1C1C21',
  surfaceAlt: '#26262C',
  text: '#F2F1F5',
  textMuted: '#A09FA8',
  border: '#33333A',
  primary: '#A98BFF',
  onPrimary: '#14101F',
  danger: '#FF7A6E',
  warn: '#FFB547',
  warnBg: '#3A2A10',
  ok: '#5BD39A',
  dangerBg: '#3C1A17',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { sm: 8, md: 12, lg: 18 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
