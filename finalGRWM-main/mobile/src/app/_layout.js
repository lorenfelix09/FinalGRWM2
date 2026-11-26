import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider } from '../features/session';
import { palette } from '../features/ui';

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: palette.background,
    card: palette.card,
    border: palette.border,
    text: palette.text,
    primary: palette.accent,
  },
};

export default function Layout() {
  return <SessionProvider>
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(app)" />
      </Stack>
    </ThemeProvider>
  </SessionProvider>;
}
