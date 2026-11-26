import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Picture, palette } from './ui';

const categoryIcons = {
  Blusas: 'shirt-outline',
  Calças: 'body-outline',
  Saias: 'pricetag-outline',
  Vestidos: 'woman-outline',
  Shorts: 'body-outline',
  Casacos: 'shirt-outline',
  Sapatos: 'footsteps-outline',
  Acessórios: 'watch-outline',
};

export function WardrobeImage({ data, icon = 'shirt-outline', style, size = 28, cover = false }) {
  if (data?.image) return <Picture value={data.image} label={data.name} cover={cover} style={[styles.image, style || styles.defaultSize]} />;
  return <View style={[styles.image, styles.placeholder, style || styles.defaultSize]}>
    <Ionicons accessible={false} aria-hidden name={categoryIcons[data?.category] || icon} size={size} color={palette.inkMuted} />
  </View>;
}

export function LookMosaic({ pieces, limit = 3 }) {
  const visible = pieces.slice(0, limit);
  if (!visible.length) return <WardrobeImage icon="layers-outline" style={styles.emptyLook} />;
  return <View style={styles.mosaic}>{visible.map(({ id, data }) => <View key={id} style={styles.mosaicCell}>
    <WardrobeImage data={data} style={styles.mosaicImage} />
  </View>)}</View>;
}

const styles = StyleSheet.create({
  image: { width: '100%', backgroundColor: palette.paperInset },
  defaultSize: { height: 160 },
  placeholder: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  mosaic: { flexDirection: 'row', gap: 3, overflow: 'hidden', borderRadius: 10 },
  mosaicCell: { flex: 1, minWidth: 0 },
  mosaicImage: { height: 112, borderRadius: 0 },
  emptyLook: { height: 112 },
});
