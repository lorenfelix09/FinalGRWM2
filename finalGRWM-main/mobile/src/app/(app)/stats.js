import { View } from 'react-native';
import { path, useData, formatDate } from '../../features/data';
import { Card, Feedback, Heading, Label, Muted, Page, palette } from '../../features/ui';

export default function Stats() {
  const { values, busy, error, offline } = useData(['clothing', 'look', 'event'].map(path));
  const pieces = values[path('clothing')] || [];
  const looks = values[path('look')] || [];
  const worn = (values[path('event')] || []).filter(row => row.data.worn && (row.data.wornLook || row.data.look));
  const use = new Map(pieces.map(row => [row.id, 0]));
  for (const event of worn) {
    const look = looks.find(row => row.id === event.data.look);
    for (const id of event.data.wornPieces || look?.data.pieces || []) {
      if (use.has(id)) use.set(id, use.get(id) + 1);
    }
  }
  const counts = new Map();
  for (const row of pieces) {
    const category = row.data.category;
    counts.set(category, (counts.get(category) || 0) + use.get(row.id));
  }
  const sorted = [...pieces].sort((a, b) => use.get(b.id) - use.get(a.id));
  const max = Math.max(1, ...counts.values());
  return <Page title="Estatísticas">
    <Feedback busy={busy} message={error || (offline ? 'Consulta offline.' : '')} />
    <Card><Label>{pieces.length} peças cadastradas</Label><Label>{looks.length} looks criados</Label><Label>{worn.length} usos registrados</Label></Card>
    <Card><Heading>Utilização por categoria</Heading>
      {!counts.size && <Muted>Cadastre peças para acompanhar a utilização.</Muted>}
      {[...counts].sort((a, b) => b[1] - a[1]).map(([label, count]) => <View key={label} accessible accessibilityLabel={label + ', ' + count + ' usos'}>
        <Label>{label} · {count}</Label>
        <View style={{ height: 9, borderRadius: 5, backgroundColor: palette.placeholder }}>
          <View style={{ height: 9, borderRadius: 5, backgroundColor: palette.primary, width: (100 * count / max) + '%' }} />
        </View>
      </View>)}
    </Card>
    {!!pieces.length && <><Card><Heading>Peças mais usadas</Heading>{sorted.filter(row => use.get(row.id) > 0).slice(0, 5)
      .map(row => <Label key={row.id}>{row.data.name} · {use.get(row.id)}</Label>)}
      {!worn.length && <Muted>Marque looks como utilizados no calendário para ver esta lista.</Muted>}</Card>
      <Card><Heading>Peças menos usadas</Heading>{[...sorted].reverse().slice(0, 5)
        .map(row => <Label key={row.id}>{row.data.name} · {use.get(row.id)}</Label>)}</Card></>}
    <Card><Heading>Histórico de combinações</Heading>{looks.map(row =>
      <Label key={row.id}>{row.data.name} · {formatDate(row.data.date || row.createdAt.slice(0, 10))} · {
        row.data.pieces.map(id => pieces.find(piece => piece.id === id)?.data.name).filter(Boolean).join(', ')
      }</Label>)}{!looks.length && <Muted>Nenhum look salvo.</Muted>}</Card>
  </Page>;
}
