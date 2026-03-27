import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { AppState, AppStateStatus, Platform, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ProfileApi, setAuthToken } from './src/api/client';
import { AppSessionContext, AppSessionContextValue, ThemeMode } from './src/app-context';
import { AuthSession } from './src/types';
import { getNavigationTheme } from './src/theme/colors';

import { LoadingScreen } from './src/screens/LoadingScreen';
import { AuthGate } from './src/screens/AuthGate';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { MatchesScreen } from './src/screens/MatchesScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { MoreNavigator } from './src/screens/more/MoreNavigator';
import { AppStartIntro } from './src/components/AppStartIntro';
import { getPalette } from './src/ui/tokens';

const SESSION_KEY = 'zenvy_session';
const TOUR_KEY_PREFIX = 'zenvy_tour_seen';
const INTRO_MS = 2300;
const Tab = createBottomTabNavigator();

export default function App() {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [firstTimeTourSeen, setFirstTimeTourSeen] = useState(true);
  const [booting, setBooting] = useState(true);
  const [checkingOnboarding, setCheckingOnboarding] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [introVisible, setIntroVisible] = useState(true);
  const [introRunId, setIntroRunId] = useState(0);
  const queryClient = useMemo(() => new QueryClient(), []);
  const introTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDark =
    themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark';

  const playIntro = useCallback(() => {
    setIntroRunId((value) => value + 1);
    setIntroVisible(true);
    if (introTimerRef.current) clearTimeout(introTimerRef.current);
    introTimerRef.current = setTimeout(() => {
      setIntroVisible(false);
    }, INTRO_MS);
  }, []);

  useEffect(() => {
    playIntro();
    return () => {
      if (introTimerRef.current) clearTimeout(introTimerRef.current);
    };
  }, [playIntro]);

  useEffect(() => {
    let previousState: AppStateStatus = AppState.currentState;
    const sub = AppState.addEventListener('change', (nextState) => {
      const resumed =
        (previousState === 'background' || previousState === 'inactive') &&
        nextState === 'active';
      if (resumed) {
        playIntro();
      }
      previousState = nextState;
    });
    return () => sub.remove();
  }, [playIntro]);

  useEffect(() => {
    const restore = async () => {
      try {
        const raw = await SecureStore.getItemAsync(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AuthSession;
          setSession(parsed);
          setAuthToken(parsed.accessToken);
        }
      } finally {
        setBooting(false);
      }
    };
    restore();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const applyNavigationBarMode = async () => {
      try {
        await NavigationBar.setPositionAsync('absolute');
        await NavigationBar.setBehaviorAsync('overlay-swipe');
        await NavigationBar.setVisibilityAsync('hidden');
        await NavigationBar.setBackgroundColorAsync('#00000000');
      } catch {
        // Ignore unsupported devices.
      }
    };
    void applyNavigationBarMode();
  }, []);

  useEffect(() => {
    const loadTourState = async () => {
      if (!session) {
        setFirstTimeTourSeen(true);
        setNeedsOnboarding(false);
        return;
      }
      const key = `${TOUR_KEY_PREFIX}_${session.user.id}`;
      const seen = await SecureStore.getItemAsync(key);
      setFirstTimeTourSeen(seen === '1');
    };
    void loadTourState();
  }, [session]);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (!session) return;
      setCheckingOnboarding(true);
      try {
        const profile = await ProfileApi.me();
        setNeedsOnboarding(!profile?.onboardingCompleted);
      } catch {
        setNeedsOnboarding(true);
      } finally {
        setCheckingOnboarding(false);
      }
    };
    void checkOnboarding();
  }, [session]);

  const saveSession = async (next: AuthSession) => {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    setAuthToken(next.accessToken);
    setSession(next);
    await queryClient.invalidateQueries();
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    setAuthToken(null);
    setSession(null);
    setFirstTimeTourSeen(true);
    queryClient.clear();
  };

  const completeFirstTimeTour = async () => {
    if (!session) return;
    const key = `${TOUR_KEY_PREFIX}_${session.user.id}`;
    await SecureStore.setItemAsync(key, '1');
    setFirstTimeTourSeen(true);
  };

  if (booting) {
    return (
      <>
        <LoadingScreen isDark={isDark} />
        {introVisible ? <AppStartIntro key={introRunId} /> : null}
      </>
    );
  }

  if (!session) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthGate isDark={isDark} onAuthenticated={saveSession} />
        {introVisible ? <AppStartIntro key={introRunId} /> : null}
      </QueryClientProvider>
    );
  }

  if (checkingOnboarding) {
    return (
      <>
        <LoadingScreen isDark={isDark} />
        {introVisible ? <AppStartIntro key={introRunId} /> : null}
      </>
    );
  }

  const contextValue: AppSessionContextValue = {
    session,
    isDark,
    themeMode,
    setThemeMode,
    saveSession,
    logout,
    firstTimeTourSeen,
    completeFirstTimeTour,
  };

  const palette = getPalette(isDark);

  return (
    <QueryClientProvider client={queryClient}>
      <AppSessionContext.Provider value={contextValue}>
        {needsOnboarding ? (
          <OnboardingScreen
            isDark={isDark}
            onCompleted={async () => {
              setNeedsOnboarding(false);
              await queryClient.invalidateQueries();
            }}
          />
        ) : (
          <NavigationContainer theme={getNavigationTheme(isDark)}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Tab.Navigator
              screenOptions={({ route }) => ({
                headerShown: false,
                unmountOnBlur: true,
                lazy: false,
                tabBarHideOnKeyboard: true,
                tabBarStyle: {
                  position: 'absolute',
                  left: 12,
                  right: 12,
                  bottom: 14,
                  backgroundColor: isDark ? '#12211B' : '#FFFFFEF2',
                  borderTopColor: palette.line,
                  borderTopWidth: 1,
                  borderRadius: 22,
                  height: 66,
                  paddingBottom: 7,
                  paddingTop: 6,
                  shadowColor: isDark ? '#020805' : '#64756B',
                  shadowOpacity: 0.2,
                  shadowRadius: 10,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 10,
                },
                tabBarActiveTintColor: palette.accent2,
                tabBarInactiveTintColor: palette.muted,
                tabBarLabelStyle: { fontSize: 12, fontWeight: '800' },
                tabBarIcon: ({ color, size, focused }) => {
                  const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
                    Discover: focused ? 'flame' : 'flame-outline',
                    Matches: focused ? 'heart' : 'heart-outline',
                    Chat: focused ? 'chatbubble' : 'chatbubble-outline',
                    More: focused ? 'apps' : 'apps-outline',
                  };
                  const icon = iconMap[route.name] || 'ellipse';
                  return <Ionicons name={icon} size={size} color={color} />;
                },
              })}
            >
              <Tab.Screen name="Discover" component={DiscoverScreen} />
              <Tab.Screen name="Matches" component={MatchesScreen} />
              <Tab.Screen name="Chat" component={ChatScreen} />
              <Tab.Screen name="More" component={MoreNavigator} />
            </Tab.Navigator>
          </NavigationContainer>
        )}
        {introVisible ? <AppStartIntro key={introRunId} /> : null}
      </AppSessionContext.Provider>
    </QueryClientProvider>
  );
}
