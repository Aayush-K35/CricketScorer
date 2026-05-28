import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LightColors, DarkColors } from '../utils/theme';

const STORAGE_KEY_THEME = '@cricket_settings';

interface ThemeContextValue {
  isDark: boolean;
  hapticsEnabled: boolean;
  toggleDark: () => void;
  toggleHaptics: () => void;
  C: typeof LightColors; // active color palette
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  hapticsEnabled: true,
  toggleDark: () => {},
  toggleHaptics: () => {},
  C: LightColors,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY_THEME).then((raw) => {
      if (!raw) return;
      try {
        const s = JSON.parse(raw);
        if (typeof s.isDark === 'boolean') setIsDark(s.isDark);
        if (typeof s.hapticsEnabled === 'boolean') setHapticsEnabled(s.hapticsEnabled);
      } catch {}
    });
  }, []);

  const persist = useCallback((dark: boolean, haptics: boolean) => {
    AsyncStorage.setItem(STORAGE_KEY_THEME, JSON.stringify({ isDark: dark, hapticsEnabled: haptics })).catch(() => {});
  }, []);

  const toggleDark = useCallback(() => {
    setIsDark((d) => { persist(!d, hapticsEnabled); return !d; });
  }, [hapticsEnabled, persist]);

  const toggleHaptics = useCallback(() => {
    setHapticsEnabled((h) => { persist(isDark, !h); return !h; });
  }, [isDark, persist]);

  return (
    <ThemeContext.Provider value={{ isDark, hapticsEnabled, toggleDark, toggleHaptics, C: isDark ? DarkColors : LightColors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);