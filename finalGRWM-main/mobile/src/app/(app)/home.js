import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { path, useData } from '../../features/data';
import { EmptyState, Heading, IconButton, Page, palette } from '../../features/ui';
import { WardrobeImage } from '../../features/wardrobe-ui';

const shortcuts = [
  ['Guarda-roupa', 'shirt-outline', '/collection', 'clothing'],
  ['Looks', 'layers-outline', '/collection', 'look'],
  ['Inspirações', 'images-outline', '/collection', 'inspiration'],
  ['Viagens', 'airplane-outline', '/travel'],
];
const organizer = [
  ['Calendário e histórico', 'calendar-outline', '/calendar'],
  ['Estatísticas', 'stats-chart-outline', '/stats'],
  ['Wishlist', 'bag-handle-outline', '/collection', 'wishlist'],
  ['Favoritos', 'heart-outline', '/collection', 'lookFavorites'],
];
export default function Home() {
  const router = useRouter();
  const { values, busy, error } = useData(['/api/profile', path('look'), path('clothing')]);
  const name = values['/api/profile']?.profile?.name?.trim().split(/\s+/)[0];
  const looks = values[path('look')] || [];
  const pieces = values[path('clothing')] || [];
  const featured = looks.slice(0, 3);
  const open = (pathname, kind) => router.push({ pathname, ...(kind ? { params: { kind } } : {}) });
  const collection = kind => open('/collection', kind);

  return <Page bodyStyle={styles.body}>
    <View style={styles.header}>
      <View style={styles.greeting}>
        <Text accessibilityRole="header" style={styles.title}>{name ? 'Oi, ' + name + '!' : 'Olá!'}</Text>
        <Text style={styles.subtitle}>Que tal montar um look hoje?</Text>
      </View>
      <IconButton label="Meu perfil" icon="person-circle-outline" color={palette.accent} onPress={() => open('/profile')} />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Buscar peças no guarda-roupa"
      style={({ pressed }) => [styles.search, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/collection', params: { kind: 'clothing', focus: '1' } })}>
      <Ionicons accessible={false} aria-hidden name="search-outline" size={17} color={palette.muted} />
      <Text style={styles.subtitle}>Buscar peças no guarda-roupa</Text>
    </Pressable>
    <View style={styles.shortcuts}>
      {shortcuts.map(([label, icon, route, kind]) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
        style={({ pressed }) => [styles.tile, pressed && styles.pressed]} onPress={() => open(route, kind)}>
        <Ionicons accessible={false} aria-hidden name={icon} size={24} color={palette.ink} />
        <Text style={styles.tileText}>{label}</Text>
      </Pressable>)}
    </View>
    <View style={styles.section}>
      <View style={styles.sectionTop}>
        <Heading>Seus looks</Heading>
        <Pressable accessibilityRole="button" onPress={() => collection('look')} style={styles.textLink}>
          <Text style={styles.link}>Ver todos</Text>
          <Ionicons accessible={false} aria-hidden name="chevron-forward" size={12} color={palette.secundaryText} />
        </Pressable>
      </View>
      {!!featured.length && <View style={styles.editorial}>
        {featured.map(({ id, data }) => {
          const piece = pieces.find(row => data.pieces?.includes(row.id) && row.data.image) || pieces.find(row => data.pieces?.includes(row.id));
          return <Pressable key={id} accessibilityRole="button" accessibilityLabel={data.name} style={styles.editorialTile}
            onPress={() => router.push({ pathname: '/collection', params: { kind: 'look', view: id } })}>
            <WardrobeImage data={piece?.data} icon="layers-outline" style={styles.editorialImage} cover />
            <Text style={styles.editorialLabel} numberOfLines={1}>{data.name}</Text>
          </Pressable>;
        })}
      </View>}
      {!busy && !error && !featured.length && <EmptyState icon="layers-outline" title="Nenhum look salvo" />}
      {!!error && <Text accessibilityRole="alert" style={styles.subtitle}>{error}</Text>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Montar look"
      style={({ pressed }) => [styles.banner, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/collection', params: { kind: 'look', create: '1' } })}>
      <Ionicons accessible={false} aria-hidden name="layers-outline" size={28} color={palette.primary} />
      <View style={styles.bannerCopy}>
        <Text style={styles.bannerTitle}>Monte seu look</Text>
        <Text style={styles.bannerText}>Combine peças do seu guarda-roupa.</Text>
      </View>
      <Ionicons accessible={false} aria-hidden name="chevron-forward" size={17} color={palette.primary} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Assistente de moda" onPress={() => open('/assistant')} style={styles.menuItem}>
      <Ionicons accessible={false} aria-hidden name="sparkles-outline" size={19} color={palette.accent} />
      <Text style={styles.menuLabel}>Assistente de moda</Text>
      <Ionicons accessible={false} aria-hidden name="chevron-forward" size={15} color={palette.muted} />
    </Pressable>
    <View style={styles.menu}>
      {organizer.map(([label, icon, route, kind]) => <Pressable key={label} accessibilityRole="button" onPress={() => open(route, kind)} style={styles.menuItem}>
        <Ionicons accessible={false} aria-hidden name={icon} size={18} color={palette.secundaryText} />
        <Text style={styles.menuLabel}>{label}</Text>
        <Ionicons accessible={false} aria-hidden name="chevron-forward" size={15} color={palette.muted} />
      </Pressable>)}
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  body: { gap: 13, paddingTop: 17 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { flex: 1, gap: 2 },
  title: { color: palette.text, fontSize: 26, letterSpacing: -0.75, fontWeight: '700' },
  subtitle: { color: palette.secundaryText, fontSize: 13, lineHeight: 19 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, minHeight: 44, borderRadius: 10,
    backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  shortcuts: { flexDirection: 'row', gap: 7 },
  tile: { flex: 1, minHeight: 77, borderRadius: 11, paddingHorizontal: 3, paddingVertical: 8,
    alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: palette.paper },
  tileText: { fontSize: 10, textAlign: 'center', fontWeight: '700', color: palette.ink },
  section: { gap: 5, marginTop: 2 },
  sectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  textLink: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 38 },
  link: { color: palette.secundaryText, fontSize: 12 },
  editorial: { flexDirection: 'row', gap: 5, flex: 1 },
  editorialTile: { flex: 1, minWidth: 0, maxWidth: '33.33%', borderRadius: 9, overflow: 'hidden', backgroundColor: palette.card },
  editorialImage: { width: '100%', aspectRatio: 0.79, maxHeight: 210, borderRadius: 0 },
  editorialLabel: { color: palette.text, fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 7 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: palette.paper, borderRadius: 12 },
  bannerCopy: { flex: 1, gap: 3 },
  bannerTitle: { color: palette.ink, fontSize: 16, fontWeight: '700' },
  bannerText: { color: palette.inkMuted, fontSize: 12 },
  menu: { gap: 6 },
  menuItem: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, gap: 10,
    borderWidth: 1, borderColor: palette.border, borderRadius: 10 },
  menuLabel: { flex: 1, color: palette.text, fontSize: 14 },
  pressed: { opacity: 0.68 },
});
