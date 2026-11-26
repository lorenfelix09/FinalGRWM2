import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSession } from '../../features/session';
import { formatDate, path, useData } from '../../features/data';
import { Button, Card, Feedback, Field, Heading, Label, Muted, Page, PhotoField, Row } from '../../features/ui';

export default function Assistant() {
  const { trip } = useLocalSearchParams();
  const router = useRouter();
  const { authorized } = useSession();
  const { values, busy, error, offline, refresh } = useData(['chat', 'clothing', 'trip'].map(path));
  const [question, setQuestion] = useState('');
  const [city, setCity] = useState('');
  const [image, setImage] = useState('');
  const [vision, setVision] = useState(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const items = values[path('clothing')] || [];
  const title = (values[path('trip')] || []).find(row => row.id === trip)?.data.name;
  const history = (values[path('chat')] || []).filter(row => (row.data.trip || undefined) === trip);
  async function send(type, content) {
    setSending(true); setMessage('');
    try {
      const data = await authorized('/api/' + type, 'POST', content);
      if (type === 'vision') setVision(data);
      else { await refresh(); setQuestion(''); }
    } catch (failure) { setMessage(failure.message); }
    finally { setSending(false); }
  }
  return <Page title="GRWM AI">
    {!!title && <Heading>{title}</Heading>}
    <Feedback busy={busy || sending} message={message || error || (offline ? 'Histórico disponível offline.' : '')} />
    <Card>
      {!trip && <Field label="Cidade para referência de clima (opcional)" value={city} onChangeText={setCity} maxLength={180} />}
      <Field label="O que você quer vestir?" value={question} onChangeText={setQuestion} multiline maxLength={2000} />
      <Row><Button disabled={sending || offline || !question.trim()} onPress={() => send('assistant', { question, city, trip })}>Enviar</Button>
        {!!trip && <Button secondary disabled={sending || offline} onPress={() => send('assistant', {
          question: 'Planeje os looks por dia e compare as peças sugeridas com a minha mala.', trip,
        })}>Sugerir looks e mala</Button>}</Row>
    </Card>
    <Card><Heading>Analisar foto de um look</Heading>
      <PhotoField value={image} onChange={value => { setImage(value); setVision(null); }} />
      <Button secondary disabled={sending || offline || !image} onPress={() => send('vision', { image, question: question.slice(0, 600) })}>Analisar combinação</Button>
      {!!vision && <Label>{vision.description}</Label>}
    </Card>
    <Heading>Histórico</Heading>
    {!busy && !history.length && <Muted>Envie uma pergunta para começar.</Muted>}
    {history.map(({ id, data }) => <Card key={id}>
      <Heading>{data.question}</Heading>
      {data.mode === 'regras' && <Muted>Sugestão automática baseada no guarda-roupa</Muted>}
      <Label>{data.answer}</Label>
      {data.suggestions?.map((item, index) => {
        const owned = item.pieces.filter(id => items.some(row => row.id === id));
        if (!owned.length) return null;
        return <Card key={index}>
          <Label>{[item.name, item.occasion, formatDate(item.date)].filter(Boolean).join(' · ')}</Label>
          <Muted>{owned.map(id => items.find(row => row.id === id)?.data.name).join(', ')}</Muted>
          <Button secondary disabled={offline} onPress={() => router.push({ pathname: '/collection', params: {
            kind: 'look', create: '1', trip, date: item.date, name: item.name, occasion: item.occasion, pieces: owned.join(','),
          } })}>Revisar e salvar look</Button>
        </Card>;
      })}
      <Button secondary disabled={offline || sending} onPress={async () => {
        setSending(true);
        try { await authorized(path('chat') + '/' + id, 'DELETE'); await refresh(); }
        catch (failure) { setMessage(failure.message); }
        finally { setSending(false); }
      }}>Excluir conversa</Button>
    </Card>)}
  </Page>;
}
