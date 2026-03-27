import React, { createContext, useContext } from 'react';

import { AuthSession } from './types';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSessionContextValue {
  session: AuthSession;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: React.Dispatch<React.SetStateAction<ThemeMode>>;
  saveSession: (next: AuthSession) => Promise<void>;
  logout: () => Promise<void>;
  firstTimeTourSeen: boolean;
  completeFirstTimeTour: () => Promise<void>;
}

export const AppSessionContext = createContext<AppSessionContextValue | null>(null);

export const useAppSession = () => {
  const value = useContext(AppSessionContext);
  if (!value) throw new Error('AppSessionContext missing');
  return value;
};
