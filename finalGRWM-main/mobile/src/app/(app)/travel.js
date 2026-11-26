import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { daysBetween, formatDate, path, today, useData } from '../../features/data';
import { useSession } from '../../features/session';
import { Button, Card, EmptyState, Feedback, Heading, IconButton, Label, Muted, Page, Row, palette } from '../../features/ui';
import { LookMosaic } from '../../features/wardrobe-ui';

function weatherLabel(code) {
  if (code === 0) return 'Céu limpo';
  if (code <= 3) return 'Nublado';
  if (code <= 48) return 'Neblina';
  if (code <= 57) return 'Garoa';
  if (code <= 67 || (code >= 80 && code <= 82)) return 'Chuva';
  if (code <= 86) return 'Neve';
  return 'Trovoadas';
}
export default function Travel() {
  const { id } = useLocalSearchParams();
  if (typeof id !== 'string') return <TravelHome />;
  return <Trip key={id} id={id} />;
}
function TravelHome() {
  const router = useRouter();
  const { values, busy, error, offline } = useData([path('trip')]);
  const trips = (values[path('trip')] || []).filter(row => row.data.end >= today());
  const create = () => router.push({ pathname: '/collection', params: { kind: 'trip', create: '1' } });
  return <Page title="Viagens" actions={<IconButton filled label="Nova viagem" icon="add" color={palette.accent} disabled={offline} onPress={create} />}>
    <Feedback busy={busy} message={error || (offline ? 'Consulta offline.' : '')} />
    {!busy && !error && !trips.length && <EmptyState icon="airplane-outline" title="Nenhuma viagem próxima"
      description="Adicione um destino para planejar looks, mala e roteiro." />}
    {trips.map(({ id, data }) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={'Abrir viagem ' + data.name}
      onPress={() => router.push({ pathname: '/travel', params: { id } })}>
      <Card style={styles.travelCard}>
        <View style={styles.travelIcon}><Ionicons accessible={false} aria-hidden name="airplane-outline" size={25} color={palette.accent} /></View>
        <View style={styles.travelContent}>
          <Heading>{data.name}</Heading>
          <Muted>{data.destination} · {formatDate(data.start)} a {formatDate(data.end)}</Muted>
        </View>
        <Ionicons accessible={false} aria-hidden name="chevron-forward" size={16} color={palette.muted} />
      </Card>
    </Pressable>)}
    <Button disabled={offline} icon="add" onPress={create}>Nova viagem</Button>
    <Button secondary onPress={() => router.push({ pathname: '/collection', params: { kind: 'trip' } })}>Minhas viagens</Button>
  </Page>;
}

function Trip({ id }) {
  const router = useRouter();
  const { authorized } = useSession();
  const { values, busy, error, offline } = useData(['trip', 'look', 'activity', 'packing', 'clothing'].map(path));
  const trip = (values[path('trip')] || []).find(row => row.id === id);
  const [forecast, setForecast] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const collection = (kind, params = {}) => router.push({ pathname: '/collection', params: { kind, ...params } });
  if (!trip) return <Page title="Viagem"><Feedback busy={busy} message={error} />{!busy && !error && <Muted>Viagem indisponível.</Muted>}</Page>;
  const { name, destination, start, end, type, description } = trip.data;
  const rows = kind => (values[path(kind)] || []).filter(row => row.data.trip === id);
  const unpacked = rows('packing').filter(row => !row.data.packed).length;
  const linked = new Set(rows('activity').map(row => row.data.look));
  const relevantLooks = (values[path('look')] || []).filter(row => linked.has(row.id) || row.data.trip === id);
  const planned = [...new Set(relevantLooks.flatMap(row => row.data.pieces))];
  const missing = (values[path('clothing')] || []).filter(row => planned.includes(row.id) &&
    !rows('packing').some(item => item.data.clothing === row.id));
  async function checkWeather() {
    setFetching(true); setMessage('');
    try { setForecast(await authorized('/api/weather?city=' + encodeURIComponent(destination))); }
    catch (failure) { setMessage(failure.message); }
    finally { setFetching(false); }
  }
  async function addToBag(piece) {
    setPending(true);
    try {
      await authorized(path('packing'), 'POST', { trip: id, clothing: piece.id, name: piece.data.name, category: piece.data.category });
      collection('packing', { trip: id });
    } catch (failure) { setMessage(failure.message); }
    finally { setPending(false); }
  }
  const packing = rows('packing');
  const pieces = values[path('clothing')] || [];
  return <Page title="Viagem" actions={<IconButton label="Editar viagem" icon="create-outline" onPress={() => collection('trip', { edit: id })} />}>
    <Card style={styles.destination}>
      <View style={styles.travelIcon}><Ionicons accessible={false} aria-hidden name="location-outline" size={25} color={palette.accent} /></View>
      <Text accessibilityRole="header" style={styles.destinationTitle}>{name}</Text>
      <Label>{destination}</Label>
      <Muted>{formatDate(start)} a {formatDate(end)}{type ? ' · ' + type : ''}</Muted>
      {!!description && <Muted>{description}</Muted>}
    </Card>
    <Feedback busy={busy || fetching || pending} message={message || error || (offline ? 'Consulta offline.' : '')} />
    <View style={styles.travelSection}>
      <Heading>Looks da viagem</Heading>
      {!!relevantLooks.length && <View style={styles.lookGrid}>{relevantLooks.slice(0, 3).map(look =>
        <Pressable key={look.id} accessibilityRole="button" accessibilityLabel={look.data.name} style={styles.lookTile}
          onPress={() => collection('look', { ...(look.data.trip === id ? { trip: id } : {}), view: look.id })}>
          <LookMosaic pieces={pieces.filter(piece => look.data.pieces?.includes(piece.id))} />
          <Text numberOfLines={1} style={styles.lookName}>{look.data.name}</Text>
        </Pressable>
      )}</View>}
      <Button secondary icon="layers-outline" onPress={() => collection('look', { trip: id })}>Ver looks da viagem</Button>
    </View>
    <Card>
      <Heading>Checklist da mala</Heading>
      {packing.slice(0, 4).map(({ id: itemId, data }) => <View key={itemId} style={styles.packingRow}>
        <Ionicons accessible={false} aria-hidden name={data.packed ? 'checkmark-circle' : 'ellipse-outline'} size={19} color={palette.accent} />
        <Label>{data.name}</Label>
        <Text style={styles.packingStatus}>{data.packed ? 'Separado' : 'Pendente'}</Text>
      </View>)}
      {!packing.length && <Muted>Sua mala ainda está vazia.</Muted>}
      <Button secondary icon="briefcase-outline" onPress={() => collection('packing', { trip: id })}>{`Mala (${unpacked} pendentes)`}</Button>
    </Card>
    <Row>
      <Button icon="map-outline" onPress={() => collection('activity', { trip: id })}>Roteiro</Button>
      <Button secondary icon="sparkles-outline" onPress={() => router.push({ pathname: '/assistant', params: { trip: id } })}>Planejar com assistente</Button>
    </Row>
    <Card>
      <Heading>Previsão do destino</Heading>
      <Button secondary disabled={fetching || offline} onPress={checkWeather}>{forecast ? 'Atualizar previsão' : 'Consultar previsão'}</Button>
      {!!forecast && <Muted>{forecast.location}. A previsão cobre os próximos 16 dias.</Muted>}
    </Card>
    {!!missing.length && <Card><Heading>Peças dos looks fora da mala</Heading>{missing.map(piece => <Row key={piece.id}>
      <Label>{piece.data.name}</Label><Button secondary disabled={pending || offline} onPress={() => addToBag(piece)}>Adicionar à mala</Button>
    </Row>)}</Card>}
    <Heading>Calendário da viagem</Heading>
    {daysBetween(start, end).map(date => {
      const day = forecast?.days.find(item => item.date === date);
      const looks = rows('look').filter(row => row.data.date === date);
      const activities = rows('activity').filter(row => row.data.date === date).sort((a, b) => a.data.time.localeCompare(b.data.time));
      return <Card key={date}>
        <Heading>{formatDate(date)}</Heading>
        {!!forecast && <Muted>{day ? weatherLabel(day.code) + ' · ' + day.min + '°C a ' + day.max + '°C' : 'Sem previsão para esta data.'}</Muted>}
        {looks.map(row => <Label key={row.id}>{[row.data.name, row.data.occasion].filter(Boolean).join(' · ')}</Label>)}
        {activities.map(row => <Label key={row.id}>{row.data.time} · {row.data.name}{row.data.look ?
          ' · ' + ((values[path('look')] || []).find(item => item.id === row.data.look)?.data.name || '') : ''}</Label>)}
        <Row><Button secondary disabled={offline} onPress={() => collection('look', { trip: id, date, create: '1' })}>Novo look</Button>
          <Button secondary disabled={offline} onPress={() => collection('activity', { trip: id, date, create: '1' })}>Nova atividade</Button></Row>
      </Card>;
    })}
  </Page>;
}

const styles = StyleSheet.create({
  travelCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  travelIcon: { backgroundColor: palette.raised, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  travelContent: { flex: 1, gap: 3 },
  destination: { minHeight: 164, padding: 17, gap: 4 },
  destinationTitle: { color: palette.text, fontSize: 24, fontWeight: '700', marginTop: 5 },
  travelSection: { gap: 8 },
  lookGrid: { flexDirection: 'row', gap: 7 },
  lookTile: { flex: 1, maxWidth: '33.33%', minWidth: 0, padding: 5, borderRadius: 10, backgroundColor: palette.paper },
  lookName: { color: palette.ink, fontSize: 12, fontWeight: '600', padding: 4 },
  packingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  packingStatus: { color: palette.secundaryText, fontSize: 11 },
});
