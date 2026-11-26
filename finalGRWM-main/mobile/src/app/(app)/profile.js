import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSession } from '../../features/session';
import { path, useData } from '../../features/data';
import { formerCloset } from '../../features/legacy';
import { Button, Card, Chip, Feedback, Field, Heading, Label, Page, PhotoField, Picture, Row, palette } from '../../features/ui';
import { STYLE_OPTIONS } from '../../../constants/categories';

export default function Profile() {
  const router = useRouter();
  const { authorized, signOut } = useSession();
  const { values, busy, error, offline, refresh } = useData(['/api/profile']);
  const { values: wardrobe } = useData([path('clothing'), path('look')]);
  const [draft, setDraft] = useState(null);
  const [panel, setPanel] = useState('');
  const [credentials, setCredentials] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const user = values['/api/profile'];
  const form = draft || (user ? { ...user.profile, email: user.email } : null);
  const set = key => value => setDraft({ ...form, [key]: value });
  const pass = key => value => setCredentials(previous => ({ ...previous, [key]: value }));
  async function submit(path, method, payload, success) {
    setSaving(true); setMessage('');
    try {
      await authorized(path, method, payload);
      if (path === '/api/account' || path === '/api/logout') await signOut();
      else { setDraft(null); setPanel(''); setCredentials({}); setMessage(success); await refresh(); }
    } catch (failure) { setMessage(failure.message); }
    finally { setSaving(false); }
  }
  async function importCloset() {
    setSaving(true); setMessage('');
    try {
      const rows = await formerCloset();
      for (const row of rows) await authorized(path('clothing'), 'POST', row);
      setMessage(rows.length ? rows.length + ' peças recuperadas. Confira as fotos no guarda-roupa.' : 'Nenhuma peça da versão anterior neste aparelho.');
      setPanel('');
    } catch (failure) { setMessage(failure.message); }
    finally { setSaving(false); }
  }
  const selectedStyles = (form?.styles || '').split(',').map(value => value.trim()).filter(Boolean);
  const displayName = user?.profile?.name || 'Meu perfil';
  const initials = user?.profile?.name?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const pieces = wardrobe[path('clothing')];
  const looks = wardrobe[path('look')];
  const numbers = pieces && looks ? [
    [pieces.length, 'Peças', 'clothing'], [looks.length, 'Looks', 'look'], [looks.filter(row => row.data.favorite).length, 'Favoritos', 'lookFavorites'],
  ] : [];
  function open(next) { setCredentials({}); setPanel(next); }
  return <Page title="Perfil" hideBack scrollKey={panel}>
    <Feedback busy={busy || saving} message={message || error || (offline ? 'Consulta offline.' : '')} />
    {!!user && <View style={styles.summary}>
      {user.profile?.photo ? <Picture value={user.profile.photo} label="Foto de perfil" cover style={styles.avatar} /> :
        <View style={styles.avatar}>
          {initials ? <Text style={styles.initials}>{initials}</Text> :
            <Ionicons accessible={false} aria-hidden name="person-outline" color={palette.accent} size={34} />}
        </View>}
      <Text accessibilityRole="header" style={styles.name}>{displayName}</Text>
      <Text style={styles.email}>{user.email}</Text>
      {!!numbers.length && <View style={styles.numbers}>{numbers.map(([value, label, kind]) => <Pressable key={kind}
        accessibilityRole="button" accessibilityLabel={value + ' ' + label} style={styles.number}
        onPress={() => router.push({ pathname: '/collection', params: { kind } })}>
        <Text style={styles.numberValue}>{value}</Text>
        <Text style={styles.email}>{label}</Text>
      </Pressable>)}</View>}
    </View>}
    {!!form && panel === 'profile' && <Card>
      <Heading>Minha conta</Heading>
      <PhotoField value={form.photo} onChange={set('photo')} />
      <Field label="Nome" value={form.name} onChangeText={set('name')} />
      <Field label="E-mail" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
      {form.email?.trim().toLowerCase() !== user?.email && <Field label="Senha atual para alterar e-mail"
        secureTextEntry value={form.confirmPassword} onChangeText={set('confirmPassword')} />}
      <Label>Estilos favoritos</Label><Row>{STYLE_OPTIONS.map(value => {
        const selected = selectedStyles.includes(value);
        return <Chip key={value} selected={selected} onPress={() => set('styles')(
          (selected ? selectedStyles.filter(item => item !== value) : [...selectedStyles, value]).join(', '))}>{value}</Chip>;
      })}</Row>
      <Field label="Cores favoritas" value={form.colors} onChangeText={set('colors')} />
      <Field label="Preferências para recomendações" value={form.preferences} onChangeText={set('preferences')} multiline maxLength={4000} />
      <Button disabled={saving || offline} onPress={() => submit('/api/profile', 'PUT', form, 'Perfil salvo.')}>Salvar perfil</Button>
      <Button secondary onPress={() => { setDraft(null); setPanel(''); }}>Cancelar</Button>
    </Card>}
    {!panel && <View style={styles.menu}>
      {!!form && <MenuItem label="Minha conta" icon="person-outline" onPress={() => open('profile')} />}
      <MenuItem label="Importar peças da versão anterior" icon="download-outline" disabled={saving || offline} onPress={() => open('import')} />
      <MenuItem label="Alterar senha" icon="lock-closed-outline" disabled={saving || offline} onPress={() => open('password')} />
      <MenuItem label="Excluir conta" icon="trash-outline" disabled={saving || offline} onPress={() => open('delete')} />
      <MenuItem label="Sair" icon="log-out-outline" disabled={saving} onPress={() => offline ? signOut() : submit('/api/logout', 'POST')} />
    </View>}
    {panel === 'import' && <Card>
      <Heading>Transferir peças deste aparelho</Heading>
      <Label>Confirme que os dados da versão anterior são seus antes de copiá-los para esta conta. Talvez seja necessário selecionar as fotos novamente.</Label>
      <Row><Button disabled={saving || offline} onPress={importCloset}>Importar minhas peças</Button>
        <Button secondary onPress={() => setPanel('')}>Cancelar</Button></Row>
    </Card>}
    {(panel === 'password' || panel === 'delete') && <Card>
      <Heading>{panel === 'delete' ? 'Confirmar exclusão da conta e de todos os dados' : 'Alterar senha'}</Heading>
      <Field label="Senha atual" secureTextEntry value={credentials.current} onChangeText={pass('current')} />
      {panel === 'password' && <Field label="Nova senha" secureTextEntry value={credentials.next} onChangeText={pass('next')} />}
      <Row><Button disabled={saving || offline} onPress={() => panel === 'delete' ?
        submit('/api/account', 'DELETE', { password: credentials.current }) :
        submit('/api/password', 'POST', credentials, 'Senha alterada.')}>Confirmar</Button>
        <Button secondary onPress={() => setPanel('')}>Cancelar</Button></Row>
    </Card>}
  </Page>;
}

function MenuItem({ label, icon, disabled, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.menuItem, (pressed || disabled) && styles.subdued]}>
    <Ionicons accessible={false} aria-hidden name={icon} size={19} color={palette.secundaryText} />
    <Text style={styles.menuLabel}>{label}</Text>
    <Ionicons accessible={false} aria-hidden name="chevron-forward" size={16} color={palette.muted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: 5, paddingVertical: 10 },
  avatar: { width: 93, height: 93, borderRadius: 47, marginBottom: 8, backgroundColor: palette.raised,
    borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center' },
  initials: { color: palette.accent, fontSize: 31, fontWeight: '600' },
  name: { color: palette.text, fontSize: 23, fontWeight: '700', textAlign: 'center' },
  email: { color: palette.secundaryText, fontSize: 13, textAlign: 'center' },
  numbers: { flexDirection: 'row', width: '100%', maxWidth: 400, marginTop: 12, paddingVertical: 5,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.border },
  number: { alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 55, flex: 1 },
  numberValue: { color: palette.text, fontSize: 21, fontWeight: '700' },
  menu: { borderWidth: 1, borderColor: palette.border, borderRadius: 13, backgroundColor: palette.card, overflow: 'hidden' },
  menuItem: { minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 13,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  menuLabel: { flex: 1, color: palette.text, fontSize: 14 },
  subdued: { opacity: 0.58 },
});
