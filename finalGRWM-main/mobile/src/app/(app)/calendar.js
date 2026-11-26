import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatDate, path, shift, today, useData } from '../../features/data';
import { Button, Card, Feedback, Heading, IconButton, Label, Muted, Page, Row, palette } from '../../features/ui';

export default function Calendar() {
  const router = useRouter();
  const [selected, select] = useState(today);
  const [month, setMonth] = useState(() => today().slice(0, 7) + '-01');
  const { values, busy, error, offline } = useData(['event', 'look', 'trip', 'activity'].map(path));
  const lookName = id => (values[path('look')] || []).find(row => row.id === id)?.data.name;
  const dayRows = date => ['event', 'look', 'activity', 'trip'].flatMap(kind => (values[path(kind)] || []).filter(row =>
    kind === 'trip' ? date >= row.data.start && date <= row.data.end : row.data.date === date));
  const first = shift(month, -new Date(month + 'T00:00:00Z').getUTCDay());
  function move(amount) {
    const next = new Date(month + 'T00:00:00Z');
    next.setUTCMonth(next.getUTCMonth() + amount);
    const date = next.toISOString().slice(0, 10);
    setMonth(date); select(date);
  }
  return <Page title="Calendário">
    <Feedback busy={busy} message={error || (offline ? 'Consulta offline.' : '')} />
    <Card><View style={styles.month}>
      <IconButton label="Anterior" icon="chevron-back" onPress={() => move(-1)} />
      <Heading>{new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month))}</Heading>
      <IconButton label="Próximo" icon="chevron-forward" onPress={() => move(1)} />
    </View>
      <View style={{ flexDirection: 'row' }}>{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day =>
        <Text key={day} style={{ width: '14.28%', textAlign: 'center', color: palette.secundaryText }}>{day}</Text>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Array.from({ length: 42 }, (_, index) => {
        const date = shift(first, index);
        return <View key={date} style={{ width: '14.28%', padding: 1, opacity: date.slice(0, 7) === month.slice(0, 7) ? 1 : 0.55 }}>
          <Button compact selected={selected === date} secondary={selected !== date} onPress={() => select(date)}>
            {Number(date.slice(-2))}{dayRows(date).length ? '•' : ''}
          </Button>
        </View>;
      })}</View>
    </Card>
    <Heading>{formatDate(selected)}</Heading>
    <Row><Button disabled={offline} onPress={() => router.push({ pathname: '/collection', params: { kind: 'event', date: selected, create: '1' } })}>Novo compromisso</Button>
      <Button secondary onPress={() => router.push({ pathname: '/collection', params: { kind: 'event' } })}>Todos os compromissos</Button></Row>
    {!busy && !dayRows(selected).length && <Muted>Sem compromissos, viagens ou looks neste dia.</Muted>}
    {dayRows(selected).map(({ id, kind, data }) => <Card key={id}>
      <Label>{[data.time, data.name, data.destination, lookName(data.look), data.worn && 'Utilizado'].filter(Boolean).join(' · ')}</Label>
      <Button secondary onPress={() => kind === 'trip' ? router.push({ pathname: '/travel', params: { id } }) :
        router.push({ pathname: '/collection', params: { kind, trip: data.trip, edit: id } })}>{kind === 'trip' ? 'Abrir viagem' : 'Ver registro'}</Button>
    </Card>)}
    <Heading>Histórico de looks utilizados</Heading>
    {(values[path('event')] || []).filter(row => row.data.worn && (row.data.wornLook || row.data.look)).sort((a, b) => b.data.date.localeCompare(a.data.date))
      .map(({ id, data }) => <Card key={id}><Label>{formatDate(data.date)} · {data.wornLook || lookName(data.look)} · {data.name}</Label></Card>)}
  </Page>;
}

const styles = StyleSheet.create({
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
