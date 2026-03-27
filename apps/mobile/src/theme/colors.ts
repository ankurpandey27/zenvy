import { DefaultTheme, DarkTheme, Theme } from '@react-navigation/native';

export const lightColors = {
  background: '#F5F8F0',
  surface: '#FFFFFF',
  text: '#15211B',
  muted: '#62756B',
  accent: '#7F9840',
  accent2: '#2A7A5D',
  accent3: '#5FA68A',
  warm: '#AAB96B',
  success: '#2F9A72',
  warning: '#CFA64A',
  danger: '#C75E56',
  line: '#D4DED3',
};

export const darkColors = {
  background: '#08130E',
  surface: '#112019',
  text: '#EBF4EE',
  muted: '#93A69B',
  accent: '#879C44',
  accent2: '#2F8A69',
  accent3: '#63B297',
  warm: '#A8B86A',
  success: '#3BA37B',
  warning: '#D3AF59',
  danger: '#C96E66',
  line: '#29473C',
};

export const getNavigationTheme = (isDark: boolean): Theme => {
  const palette = isDark ? darkColors : lightColors;
  return {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      border: palette.line,
      primary: palette.accent,
      notification: palette.warm,
    },
  };
};

