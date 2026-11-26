import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCanGoBack, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS as palette } from '../../constants/colors';

export { palette };
export const style = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.background },
  body: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28, gap: 14 },
  authBody: { maxWidth: 430, flexGrow: 1, paddingHorizontal: 24 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  title: { flex: 1, fontSize: 23, fontWeight: '700', color: palette.text, letterSpacing: -0.55 },
  heading: { fontSize: 18, fontWeight: '700', color: palette.text, letterSpacing: -0.25 },
  text: { color: palette.text, fontSize: 15, lineHeight: 21 },
  muted: { color: palette.secundaryText, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  card: { backgroundColor: palette.card, borderRadius: 14, padding: 15, gap: 11, borderWidth: 1, borderColor: palette.border },
  paper: { backgroundColor: palette.paper, borderColor: palette.paperBorder },
  button: { borderRadius: 10, paddingVertical: 10, paddingHorizontal: 15, minHeight: 44, justifyContent: 'center', backgroundColor: palette.primary },
  outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: palette.border },
  paperOutline: { borderColor: palette.paperBorder },
  link: { backgroundColor: 'transparent' },
  buttonText: { color: palette.white, fontWeight: '700', fontSize: 14, textAlign: 'center' },
  buttonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  iconButtonFill: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  chip: { minHeight: 38, borderRadius: 20, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: palette.raised, borderWidth: 1, borderColor: palette.border },
  chipSelected: { backgroundColor: palette.paper, borderColor: palette.paper },
  chipPaper: { backgroundColor: palette.paperInset, borderColor: palette.paperBorder },
  chipPaperSelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: palette.secundaryText },
  field: { gap: 5 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: palette.text },
  inputFrame: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, backgroundColor: palette.card, borderColor: palette.border, borderWidth: 1, borderRadius: 10, minHeight: 46 },
  inputPaper: { backgroundColor: palette.paperInset, borderColor: palette.paperBorder },
  input: { flex: 1, color: palette.text, paddingVertical: 10, fontSize: 16, minHeight: 44 },
  image: { width: '100%', borderRadius: 10, backgroundColor: palette.placeholder },
  imageDefault: { height: 160 },
  empty: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 18 },
  emptyIcon: { alignItems: 'center', justifyContent: 'center', width: 52, height: 52, borderRadius: 26, backgroundColor: palette.raised },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.66 },
  disabled: { opacity: 0.5 },
});

export function Page({ title, children, scrollKey, auth, bodyStyle, actions, onBack, hideBack }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const scroll = useRef(null);
  useEffect(() => {
    if (scrollKey !== undefined) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);
  const back = onBack || (canGoBack ? router.back : undefined);
  return <SafeAreaView style={style.page} edges={auth ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[style.body, auth && style.authBody, bodyStyle]}>
        {!!title && <View style={style.toolbar}>
          {!!back && !hideBack && <IconButton label="Voltar" icon="chevron-back" onPress={back} />}
          <Text accessibilityRole="header" style={style.title}>{title}</Text>
          {actions}
        </View>}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Button({ children, onPress, secondary, disabled, selected, compact, icon, link, paper }) {
  const color = secondary || link ? (paper ? palette.ink : palette.text) : palette.white;
  return <Pressable accessibilityRole="button" accessibilityLabel={typeof children === 'string' ? children : undefined}
    accessibilityState={{ disabled: !!disabled, ...(selected === undefined ? {} : { selected }) }} aria-pressed={selected}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [style.button, secondary && style.outline, secondary && paper && style.paperOutline,
      compact && { paddingHorizontal: 0 }, link && style.link, pressed && style.pressed, disabled && style.disabled]}>
    <View style={style.buttonContent}>
      {!!icon && <Ionicons accessible={false} aria-hidden name={icon} size={17} color={color} />}
      <Text style={[style.buttonText, { color }]}>{children}</Text>
    </View>
  </Pressable>;
}

export function IconButton({ label, icon, onPress, disabled, selected, filled, color = palette.text }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: !!disabled, ...(selected === undefined ? {} : { selected }) }} aria-pressed={selected}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [style.iconButton, filled && style.iconButtonFill,
      pressed && style.pressed, disabled && style.disabled]}>
    <Ionicons accessible={false} aria-hidden name={icon} size={21} color={color} />
  </Pressable>;
}

export function Chip({ children, selected, onPress, paper, icon }) {
  const color = paper && selected ? palette.white : paper || selected ? palette.ink : palette.secundaryText;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} aria-pressed={!!selected} onPress={onPress}
    style={({ pressed }) => [style.chip, paper && style.chipPaper, selected && (paper ? style.chipPaperSelected : style.chipSelected), pressed && style.pressed]}>
    <View style={style.buttonContent}>
      {!!icon && <Ionicons accessible={false} aria-hidden name={icon} size={15} color={color} />}
      <Text style={[style.chipText, { color }]}>{children}</Text>
    </View>
  </Pressable>;
}

export const Row = ({ children }) => <View style={style.row}>{children}</View>;
export const Card = ({ children, paper, style: cardStyle }) => <View style={[style.card, paper && style.paper, cardStyle]}>{children}</View>;
export const Label = ({ children, paper }) => <Text style={[style.text, paper && { color: palette.ink }]}>{children}</Text>;
export const Heading = ({ children, paper }) => <Text accessibilityRole="header" style={[style.heading, paper && { color: palette.ink }]}>{children}</Text>;
export const Muted = ({ children, paper }) => <Text style={[style.muted, paper && { color: palette.inkMuted }]}>{children}</Text>;
export const Feedback = ({ message, busy, paper }) => <>
  {busy && <ActivityIndicator accessibilityLabel="Carregando" color={paper ? palette.primary : palette.accent} />}
  {!!message && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[style.text, paper && { color: palette.ink }]}>{message}</Text>}
</>;

export function Field({ label, value, onChangeText, multiline, paper, hideLabel, icon, ...props }) {
  return <View style={style.field}>
    {!hideLabel && <Text style={[style.fieldLabel, paper && { color: palette.ink }]}>{label}</Text>}
    <View style={[style.inputFrame, paper && style.inputPaper]}>
      {!!icon && <Ionicons accessible={false} aria-hidden name={icon} size={18} color={paper ? palette.inkMuted : palette.muted} />}
      <TextInput accessibilityLabel={label} value={value || ''} onChangeText={onChangeText} multiline={multiline}
        placeholderTextColor={paper ? palette.inkMuted : palette.muted} selectionColor={palette.accent}
        style={[style.input, paper && { color: palette.ink }, multiline && { minHeight: 88, textAlignVertical: 'top' }]} {...props} />
    </View>
  </View>;
}

export function Picture({ value, label = 'Imagem', cover, style: imageStyle }) {
  return value ? <Image accessibilityLabel={label} source={typeof value === 'string' ? { uri: value } : value}
    style={[style.image, imageStyle || style.imageDefault]} resizeMode={cover ? 'cover' : 'contain'} /> : null;
}

export function PhotoField({ value, onChange, paper }) {
  const [error, setError] = useState('');
  async function choose() {
    setError('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5, allowsEditing: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset.base64 || asset.base64.length > 2_750_000) throw new Error('Selecione uma foto menor que 2 MB após compressão.');
      const mime = asset.base64.startsWith('iVBORw0KGgo') ? 'image/png' : asset.base64.startsWith('UklGR') ? 'image/webp' : 'image/jpeg';
      onChange('data:' + mime + ';base64,' + asset.base64);
    } catch (failure) { setError(failure.message); }
  }
  return <><Picture value={value} /><Row>
    <Button secondary paper={paper} icon="image-outline" onPress={choose}>{value ? 'Trocar imagem' : 'Escolher imagem'}</Button>
    {!!value && <Button secondary paper={paper} onPress={() => onChange('')}>Remover imagem</Button>}
  </Row><Feedback paper={paper} message={error} /></>;
}

export function EmptyState({ icon = 'sparkles-outline', title, description }) {
  return <Card style={style.empty}>
    <View style={style.emptyIcon}>
      <Ionicons accessible={false} aria-hidden name={icon} size={23} color={palette.accent} />
    </View>
    <Text style={[style.heading, style.center]}>{title}</Text>
    {!!description && <Text style={[style.muted, style.center]}>{description}</Text>}
  </Card>;
}
