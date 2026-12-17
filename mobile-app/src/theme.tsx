import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';

export type ThemeMode = 'light' | 'dark';

export const palette = {
  light: {
    background: '#F4F7FB',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF3F8',
    text: '#101828',
    textMuted: '#667085',
    border: '#DCE4EC',
    primary: '#176B87',
    primaryStrong: '#0E5A73',
    primarySoft: '#E5F3F7',
    accent: '#E98A15',
    danger: '#D92D20',
    dangerSoft: '#FEE4E2',
    success: '#198754',
    successSoft: '#DDF4E8',
    warning: '#B54708',
    warningSoft: '#FEF0C7',
    mapRoad: '#CBD7E2',
  },
  dark: {
    background: '#0B1117',
    surface: '#131B23',
    surfaceAlt: '#1A252F',
    text: '#F4F7FA',
    textMuted: '#AAB4BF',
    border: '#293640',
    primary: '#62C3DA',
    primaryStrong: '#82D4E7',
    primarySoft: '#183744',
    accent: '#F4A261',
    danger: '#FF8A80',
    dangerSoft: '#4A2928',
    success: '#66D19E',
    successSoft: '#1C3C31',
    warning: '#F5C451',
    warningSoft: '#44381F',
    mapRoad: '#344550',
  },
};

type ThemeContextValue = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  colors: (typeof palette)[ThemeMode];
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  const colors = palette[mode];
  const value = useMemo(() => ({ mode, setMode, colors }), [mode, colors]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
