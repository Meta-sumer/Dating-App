import '@/global.css';

// Per-weight subpaths, not the package root: importing from the root pulls in the
// package index, which references every weight, and Metro then bundles all of them
// (~6.7 MB of .ttf for the four faces we actually use).
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Unbounded_500Medium } from '@expo-google-fonts/unbounded/500Medium';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { LogBox, Pressable, ScrollView, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/features/auth/auth-context';
import { IncomingCallOverlay } from '@/components/calls/incoming-call';
import { CallProvider } from '@/features/calls/provider';
import { usePushRegistration } from '@/features/notifications/use-push-registration';
import { RealtimeProvider } from '@/features/realtime/provider';
import { API_BASE_URL } from '@/lib/api';
import { queryClient } from '@/lib/query-client';

// Global scope, not inside the component — the docs are explicit that calling it
// from a hook runs too late to actually hold the splash screen.
void SplashScreen.preventAutoHideAsync();

/**
 * False alarm on a cable-free setup. The bundle and fast refresh reach Metro at the
 * LAN address configured in the native dev settings (`debug_http_host`), but Expo's
 * own reachability check still probes `localhost:8081`, which only resolves while
 * `adb reverse` is active over USB. The banner then covers the bottom of the UI.
 *
 * If the app genuinely stops hot-reloading, delete this line first — it is hiding
 * the warning that would have told you.
 */
if (__DEV__) LogBox.ignoreLogs(['Cannot connect to Expo CLI']);

/** Longest the splash may stay up waiting for fonts before we give up on them. */
const FONT_TIMEOUT_MS = 4000;

/**
 * expo-router renders this instead of unmounting the app when a screen throws.
 * Without it a render error takes the whole app down, which on a device looks
 * like Expo Go simply closing — with no way to read what went wrong.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#FDFDFD' }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 72, gap: 16 }}>
        <Text style={{ fontSize: 20, fontWeight: '600', color: '#111' }}>Something broke</Text>
        <Text style={{ fontSize: 13, color: '#5D5D5D' }}>API: {API_BASE_URL}</Text>
        <Text selectable style={{ fontSize: 13, color: '#D14747' }}>
          {error?.message ?? 'Unknown error'}
        </Text>
        {error?.stack ? (
          <Text selectable style={{ fontSize: 11, color: '#5D5D5D' }}>
            {error.stack}
          </Text>
        ) : null}
        <Pressable
          onPress={() => void retry()}
          style={{
            backgroundColor: '#0F0F15',
            borderRadius: 10,
            paddingVertical: 14,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#FDFDFD', fontSize: 14 }}>Try again</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

export default function RootLayout() {
  // Keys must match the `fontFamily` values in src/theme/tokens.js, otherwise RN
  // falls back to the system face without warning.
  const [fontsLoaded, fontError] = useFonts({
    Unbounded_500Medium,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
  });

  // `useFonts` settling is not guaranteed — if it neither resolves nor errors the
  // app would sit behind the splash forever. Boot with system faces instead.
  const [waitedLongEnough, setWaitedLongEnough] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaitedLongEnough(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const ready = fontsLoaded || Boolean(fontError) || waitedLongEnough;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            {/* Inside AuthProvider: the socket only connects once signed in, and
                its handshake needs the stored access token. */}
            <RealtimeProvider>
              {/* Inside RealtimeProvider: call state is driven by socket events,
                  so it needs the connection to already be owned above it. */}
              <CallProvider>
                <PushRegistration />
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="(auth)" />
                  <Stack.Screen name="(onboarding)" />
                  <Stack.Screen name="(tabs)" />
                  {/* The design shows these over the app rather than as pages —
                      filters in particular sit on the deck you are adjusting, so
                      pushing it as a full screen loses that context. */}
                  <Stack.Screen name="complete-profile" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="filter" options={{ presentation: 'modal' }} />
                  {/* Full screen and gesture-locked: swiping a live call away
                      would leave it connected with nothing to hang it up. */}
                  <Stack.Screen
                    name="call/[callId]"
                    options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
                  />
                </Stack>
                {/* Last child so the ring paints over whatever is on screen. */}
                <IncomingCallOverlay />
              </CallProvider>
            </RealtimeProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Hooks push registration into the tree without turning RootLayout into a
 * consumer of AuthProvider — it renders the provider, so it cannot read it.
 */
function PushRegistration() {
  usePushRegistration();
  return null;
}
