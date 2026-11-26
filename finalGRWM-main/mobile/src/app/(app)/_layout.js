import { Redirect, Stack, usePathname, useRouter, useGlobalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../../features/session';
import { Feedback, Page, palette } from '../../features/ui';

const tabs = [
  ['Início', 'home-outline', 'home', '/home'],
  ['Guarda-roupa', 'shirt-outline', 'shirt', '/collection', 'clothing'],
  ['Looks', 'layers-outline', 'layers', '/collection', 'look'],
  ['Favoritos', 'heart-outline', 'heart', '/collection', 'lookFavorites'],
  ['Perfil', 'person-outline', 'person', '/profile'],
];

export default function PrivateLayout() {
  const { session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { kind, trip } = useGlobalSearchParams();
  if (session === undefined) return <Page><Feedback busy /></Page>;
  if (!session) return <Redirect href="/" />;
  return <View style={styles.container}>
    <View style={styles.stack}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
        <Stack.Screen name="home" options={{ title: 'GRWM' }} />
        <Stack.Screen name="collection" options={{ title: 'Meu GRWM' }} />
        <Stack.Screen name="travel" options={{ title: 'GRWM Travel' }} />
        <Stack.Screen name="assistant" options={{ title: 'GRWM AI' }} />
        <Stack.Screen name="calendar" options={{ title: 'Calendário' }} />
        <Stack.Screen name="profile" options={{ title: 'Conta' }} />
        <Stack.Screen name="stats" options={{ title: 'Estatísticas' }} />
      </Stack>
    </View>
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.tabArea}>
      <View style={styles.tabs}>{tabs.map(([label, icon, activeIcon, route, tabKind]) => {
        const active = pathname === route && (!tabKind || (kind === tabKind && !trip));
        const color = active ? palette.accent : palette.secundaryText;
        return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}
          style={({ pressed }) => [styles.tab, pressed && { opacity: 0.64 }]} onPress={() => {
            if (active) return;
            if (route === '/home') router.dismissTo(route);
            else router.navigate({ pathname: route, ...(tabKind ? { params: { kind: tabKind } } : {}) });
          }}>
          <Ionicons accessible={false} aria-hidden name={active ? activeIcon : icon} size={20} color={color} />
          <Text style={[styles.label, { color }]}>{label}</Text>
        </Pressable>;
      })}</View>
    </SafeAreaView>
  </View>;
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background },
  stack: { flex: 1 },
  tabArea: { backgroundColor: palette.background, borderTopWidth: 1, borderColor: palette.border },
  tabs: { flexDirection: 'row', maxWidth: 760, width: '100%', alignSelf: 'center', paddingVertical: 5 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, gap: 4, paddingHorizontal: 3 },
  label: { fontSize: 10, fontWeight: '600', textAlign: 'center' },
});
