import { useState } from 'react';
import { Redirect } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { request } from '../features/api';
import { useSession } from '../features/session';
import { Button, Feedback, Field, Page, palette } from '../features/ui';

function Brand() {
  return <View accessible accessibilityLabel="GRWM" style={styles.brand}>
    <View style={styles.swatchFrame}>
      <Image accessible={false} source={require('../../assets/logo.png')}
        style={styles.swatches} resizeMode="contain" />
    </View>
    <Text style={styles.wordmark}>GRWM</Text>
  </View>;
}

export default function Login() {
  const { session, change } = useSession();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const set = key => value => setForm(previous => ({ ...previous, [key]: value }));
  function open(next) { setMessage(''); setMode(next); }
  async function submit() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await request(null, '/auth/' + mode, 'POST', form);
      if (result.token) await change(result);
      else if (mode === 'forgot') {
        setMode('reset');
        setMessage('Se o e-mail estiver cadastrado, você receberá um código.');
      } else { setMode('login'); setMessage('Senha redefinida. Entre com a nova senha.'); }
      setForm(previous => ({ email: previous.email }));
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  if (session) return <Redirect href="/home" />;
  if (session === undefined) return <Page auth bodyStyle={styles.auth}><Feedback busy /></Page>;

  const labels = { login: 'Entrar', register: 'Criar conta', forgot: 'Enviar código', reset: 'Salvar nova senha' };
  const titles = { login: 'Já tem uma conta?', register: 'Crie sua conta', forgot: 'Recuperar senha', reset: 'Defina sua nova senha' };

  return <Page auth bodyStyle={styles.auth} scrollKey={mode}>
    <Brand />
    {mode === 'login' && <Text style={styles.tagline}>Seu guarda-roupa, com mais possibilidades.</Text>}
    <View style={styles.form}>
      <Text accessibilityRole="header" style={styles.formTitle}>{titles[mode]}</Text>
      {mode === 'register' && <Field hideLabel label="Nome" placeholder="Nome" icon="person-outline" value={form.name} onChangeText={set('name')} />}
      {mode !== 'reset' && <Field hideLabel label="E-mail" placeholder="E-mail" icon="mail-outline" autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={set('email')} />}
      {mode === 'reset' && <Field hideLabel label="Código recebido por e-mail" placeholder="Código recebido por e-mail" icon="key-outline" autoCapitalize="none" value={form.code} onChangeText={set('code')} />}
      {mode !== 'forgot' && <Field hideLabel label={mode === 'reset' ? 'Nova senha' : 'Senha'} placeholder={mode === 'reset' ? 'Nova senha' : 'Senha'}
        icon="lock-closed-outline" secureTextEntry value={form.password} onChangeText={set('password')} onSubmitEditing={submit} />}
      <Button disabled={busy} onPress={submit}>{labels[mode]}</Button>
      {mode === 'login' && <Button link onPress={() => open('forgot')}>Esqueci minha senha</Button>}
      <Feedback message={message} busy={busy} />
    </View>
    {mode === 'login' && <View style={styles.divider} />}
    <Button secondary onPress={() => open(mode === 'login' ? 'register' : 'login')}>
      {mode === 'login' ? 'Criar conta' : 'Voltar ao login'}
    </Button>
  </Page>;
}

const styles = StyleSheet.create({
  auth: { justifyContent: 'center', paddingVertical: 36, gap: 16 },
  brand: { alignItems: 'center', gap: 8 },
  swatchFrame: { width: 112, height: 68, alignItems: 'center', overflow: 'hidden' },
  swatches: { width: 205, height: 148, flexShrink: 0 },
  wordmark: { color: palette.text, fontSize: 40, fontWeight: '500', letterSpacing: 1.5 },
  tagline: { color: palette.secundaryText, fontSize: 17, lineHeight: 25, textAlign: 'center' },
  form: { gap: 10, marginTop: 10 },
  formTitle: { color: palette.text, textAlign: 'center', fontSize: 15, fontWeight: '600', marginBottom: 7 },
  divider: { height: 1, backgroundColor: palette.border, marginTop: -2, marginBottom: 3 },
});
