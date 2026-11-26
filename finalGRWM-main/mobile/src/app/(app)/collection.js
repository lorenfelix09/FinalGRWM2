import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSession } from '../../features/session';
import { path, useData, today, formatDate } from '../../features/data';
import { Button, Card, Chip, EmptyState, Feedback, Field, Heading, IconButton, Label, Muted, Page, PhotoField, Row, palette } from '../../features/ui';
import { LookMosaic, WardrobeImage } from '../../features/wardrobe-ui';
import { CLOTHING_CATEGORIES, STYLE_OPTIONS, WEATHER_OPTIONS } from '../../../constants/categories';

const definitions = {
  clothing: ['Guarda-roupa', 'Nova peça', 'Nome, Categoria, Cor, Marca, Tipo de peça, Estilo, Temperatura, Ocasião, Descrição'],
  look: ['Looks', 'Novo look', 'Nome, Ocasião, Data, Descrição'],
  trip: ['Viagens', 'Nova viagem', 'Nome, Destino, Ida, Volta, Tipo de viagem, Descrição'],
  packing: ['Mala digital', 'Adicionar item', 'Nome, Categoria'],
  activity: ['Roteiro', 'Nova atividade', 'Nome, Data, Horário, Categoria, Local, Descrição'],
  event: ['Compromissos', 'Novo compromisso', 'Nome, Data, Categoria, Descrição'],
  inspiration: ['Inspirações', 'Nova inspiração', 'Nome, Categoria, Descrição'],
  wishlist: ['Wishlist', 'Novo item', 'Nome, Categoria, Descrição'],
};
const fields = {
  Nome: 'name', Categoria: 'category', Cor: 'color', Marca: 'brand', 'Tipo de peça': 'type',
  Estilo: 'style', Temperatura: 'temperature', Ocasião: 'occasion', Descrição: 'description',
  Data: 'date', Destino: 'destination', Ida: 'start', Volta: 'end', 'Tipo de viagem': 'type',
  Horário: 'time', Local: 'place',
};
const emptyLabels = {
  clothing: ['shirt-outline', 'Seu guarda-roupa está vazio', 'Cadastre a primeira peça para montar seus looks.'],
  look: ['sparkles-outline', 'Nenhum look por aqui', 'Combine suas peças e salve o resultado.'],
  trip: ['airplane-outline', 'Nenhuma viagem nesta lista', 'Adicione um destino para planejar looks, mala e roteiro.'],
  packing: ['briefcase-outline', 'Nenhum item nesta lista', 'Adicione peças do guarda-roupa ou itens pessoais.'],
  activity: ['map-outline', 'Roteiro vazio', 'Adicione a primeira atividade da sua viagem.'],
  event: ['calendar-outline', 'Sem compromissos', 'Inclua um evento para planejar seu look.'],
  inspiration: ['images-outline', 'Sua pasta de inspirações está vazia', 'Salve uma referência de estilo para consultar depois.'],
  wishlist: ['bag-handle-outline', 'Sua wishlist está vazia', 'Adicione uma peça que você quer encontrar.'],
};
const compare = (a, b) => a.localeCompare(b, 'pt-BR');
const normalize = value => String(value || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
function Options({ label, options, value, onChange }) {
  return <><Label>{label}</Label><Row>{options.map(option => <Chip key={option} selected={value === option}
    onPress={() => onChange(value === option ? '' : option)}>{option}</Chip>)}</Row></>;
}

export default function Collection() {
  const params = useLocalSearchParams();
  const kind = params.kind === 'lookFavorites' ? 'look' : params.kind;
  if (!Object.hasOwn(definitions, kind)) return <Page title="Organizador"><Muted>Área indisponível.</Muted></Page>;
  return <Records key={[params.kind, params.trip, params.edit, params.date, params.pieces, params.create, params.view, params.focus].join('|')} kind={kind} params={params} />;
}
function Records({ kind, params }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { authorized } = useSession();
  const [title, newLabel, labels] = definitions[kind];
  const trip = typeof params.trip === 'string' ? params.trip : '';
  const wantsClothing = ['look', 'packing'].includes(kind);
  const wantsLooks = ['activity', 'event'].includes(kind);
  const paths = [path(kind), ...(wantsClothing ? [path('clothing')] : []), ...(wantsLooks ? [path('look')] : [])];
  const { values, busy, error, offline, refresh } = useData(paths);
  const rows = values[path(kind)] || [];
  const pieces = values[path('clothing')] || [];
  const looks = (values[path('look')] || []).filter(row => !trip || !row.data.trip || row.data.trip === trip);
  const records = rows.filter(row => (!trip || row.data.trip === trip) && (params.kind !== 'lookFavorites' || row.data.favorite));
  const [draft, setDraft] = useState(() => params.create === '1' ? fresh() : null);
  const target = params.edit && rows.find(row => row.id === params.edit);
  const [handled, setHandled] = useState(false);
  const current = draft || (!handled && target ? { id: target.id, ...target.data } : null);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [sort, setSort] = useState(false);
  const [pending, setPending] = useState(false);
  const [history, setHistory] = useState(false);
  const [filters, setFilters] = useState(false);
  const [preview, setPreview] = useState(typeof params.view === 'string' ? params.view : '');
  function refreshNow() { return refresh(); }
  function fresh() {
    return {
      ...(trip ? { trip } : {}),
      ...(['activity', 'event'].includes(kind) ? { date: params.date || today() } : {}),
      ...(kind === 'look' ? { date: params.date || '', name: params.name || '', occasion: params.occasion || '',
        pieces: typeof params.pieces === 'string' ? params.pieces.split(',').filter(Boolean) : [],
        favorite: params.kind === 'lookFavorites' } : {}),
    };
  }
  const set = key => value => setDraft({ ...current, [key]: value });
  async function run(action, success, close = false) {
    setSaving(true); setStatus('');
    try {
      await action();
      if (close) { setHandled(true); setDraft(null); }
      setConfirm('');
      if (success) { setStatus(success); await refresh(); }
    } catch (failure) { setStatus(failure.message); }
    finally { setSaving(false); }
  }
  function save() {
    const { id, ...data } = current;
    return run(() => authorized(path(kind) + (id ? '/' + id : ''), id ? 'PUT' : 'POST', data), 'Registro salvo.', true);
  }
  function analyze() {
    return run(async () => {
      const result = await authorized('/api/vision', 'POST', { image: current.image });
      setDraft({ ...current, ...result });
      setStatus('Sugestão preenchida. Revise os campos antes de salvar.');
    });
  }
  const categories = [...new Set(records.map(row => row.data.category).filter(Boolean))].sort(compare);
  const visualCollection = ['clothing', 'wishlist', 'inspiration'].includes(kind);
  const empty = search || category || color || pending ? ['search-outline', 'Nenhum registro coincide com os filtros'] :
    params.kind === 'lookFavorites' ? ['heart-outline', 'Nenhum look favorito', 'Marque um look como favorito para encontrá-lo aqui.'] : emptyLabels[kind];
  const colors = [...new Set(records.map(row => row.data.color).filter(Boolean))].sort(compare);
  const shown = records.filter(({ data }) =>
    (!category || data.category === category) && (!color || data.color === color) &&
    (!pending || !data.packed) && (kind !== 'trip' || (data.end < today()) === history) &&
    normalize([data.name, data.category, data.destination, data.description, data.occasion, data.brand].join(' ')).includes(normalize(search)));
  if (sort || kind === 'packing' || kind === 'activity') shown.sort((a, b) =>
    kind === 'activity' ? compare(a.data.date + a.data.time, b.data.date + b.data.time) :
    kind === 'packing' ? compare(a.data.category, b.data.category) || compare(a.data.name, b.data.name) :
    compare(a.data.name, b.data.name));
  const favoriteList = params.kind === 'lookFavorites';
  const cancelEdit = () => { setDraft(null); setHandled(true); };
  const heading = favoriteList ? 'Favoritos' : kind === 'clothing' ? 'Meu guarda-roupa' : title;
  const feedback = status || error || (offline ? 'Consulta offline. Alterações precisam de internet.' : '');
  const match = preview && records.find(row => row.id === preview);
  const grid = visualCollection || kind === 'look';
  const columnCount = kind === 'clothing' ? (width >= 710 ? 4 : width >= 340 ? 3 : 2) :
    grid ? (width >= 710 ? 3 : 2) : 1;
  const cardWidth = `${100 / columnCount}%`;
  const imageIcon = emptyLabels[kind][0];
  const buttonDisabled = saving || offline;

  function remove(id) {
    return run(async () => {
      await authorized(path(kind) + '/' + id, 'DELETE');
      if (preview === id) setPreview('');
    }, 'Registro excluído.', current?.id === id);
  }

  function actions(id, data) {
    return <>
      <Row>
        {kind === 'trip' && <Button onPress={() => router.push({ pathname: '/travel', params: { id } })}>Abrir viagem</Button>}
        {kind === 'packing' && <Button secondary disabled={buttonDisabled} onPress={() =>
          run(() => authorized(path(kind) + '/' + id, 'PUT', { ...data, packed: !data.packed }), 'Mala atualizada.')}>
          {data.packed ? 'Desmarcar' : 'Marcar como separado'}</Button>}
        {kind === 'activity' && !!data.place && <Button secondary onPress={() =>
          Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(data.place)).catch(() => setStatus('Mapa indisponível.'))}>Mapa</Button>}
        <Button secondary icon="create-outline" disabled={buttonDisabled} onPress={() => { setConfirm(''); setDraft({ id, ...data }); }}>Editar</Button>
        <Button secondary icon="trash-outline" disabled={buttonDisabled} onPress={() => setConfirm(id)}>Excluir</Button>
      </Row>
      {confirm === id && <Card>
        <Label>{kind === 'trip' ? 'Excluir a viagem, seus looks, atividades e mala?' : 'Confirma a exclusão?'}</Label>
        <Row><Button disabled={buttonDisabled} onPress={() => remove(id)}>Confirmar exclusão</Button>
          <Button secondary onPress={() => setConfirm('')}>Cancelar</Button></Row>
      </Card>}
    </>;
  }

  if (current) {
    const paper = kind === 'look';
    const formTitle = current.id ? (paper ? 'Editar look' : 'Editar registro') : (paper ? 'Criar look' : newLabel);
    return <Page title={formTitle} onBack={cancelEdit} scrollKey={current.id || 'new'}
      actions={<Button link disabled={buttonDisabled} onPress={save}>Salvar</Button>}>
      <Feedback busy={busy || saving} message={feedback} />
      <Card paper={paper} style={styles.form}>
        {kind === 'look' && <><Heading paper>Peças do look</Heading>
          {!!pieces.length && <View style={styles.pieceGrid}>{pieces.map(item => {
            const ids = current.pieces || [];
            const selected = ids.includes(item.id);
            return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.data.name}
              accessibilityState={{ selected }} aria-pressed={selected} style={[styles.pieceChoice, selected && styles.pieceSelected]}
              onPress={() => set('pieces')(selected ? ids.filter(id => id !== item.id) : [...ids, item.id])}>
              <WardrobeImage data={item.data} size={20} style={styles.pieceImage} />
              <Text numberOfLines={2} style={styles.pieceName}>{item.data.name}</Text>
              {selected && <View style={styles.check}><Ionicons accessible={false} aria-hidden name="checkmark" color={palette.white} size={12} /></View>}
            </Pressable>;
          })}</View>}
          {!pieces.length && <Muted paper>Cadastre peças no guarda-roupa.</Muted>}
        </>}
        {kind === 'packing' && <><Heading>Peças do guarda-roupa</Heading><Row>
          <Chip selected={!current.clothing} onPress={() => setDraft({ ...current, clothing: '', name: '', category: '' })}>Item pessoal</Chip>
          {pieces.map(item => <Chip key={item.id} selected={current.clothing === item.id}
            onPress={() => setDraft({ ...current, clothing: item.id, name: item.data.name, category: item.data.category })}>{item.data.name}</Chip>)}
        </Row></>}
        {kind === 'clothing' && <PhotoField value={current.image} onChange={set('image')} />}
        {kind === 'clothing' && !!current.image && <Button secondary disabled={buttonDisabled} onPress={analyze}>Preencher com análise de IA</Button>}
        {(!current.clothing || kind !== 'packing') && labels.split(', ').map(label => {
          const key = fields[label];
          const options = kind === 'clothing' && ({ category: CLOTHING_CATEGORIES, style: STYLE_OPTIONS, temperature: WEATHER_OPTIONS })[key];
          if (options) return <Options key={key} label={label} options={options} value={current[key]} onChange={set(key)} />;
          const fieldLabel = ['date', 'start', 'end'].includes(key) ? label + ' (AAAA-MM-DD)' :
            key === 'time' ? 'Horário (HH:MM)' : label;
          return <Field key={key} paper={paper} label={fieldLabel} value={current[key]} onChangeText={set(key)}
            multiline={key === 'description'} maxLength={key === 'description' ? 4000 : 250} />;
        })}
        {['wishlist', 'inspiration'].includes(kind) && <PhotoField value={current.image} onChange={set('image')} />}
        {wantsLooks && <><Label>Look vinculado</Label><Row>
          <Chip selected={!current.look} onPress={() => set('look')('')}>Sem look</Chip>
          {looks.map(item => <Chip key={item.id} selected={current.look === item.id} onPress={() => set('look')(item.id)}>{item.data.name}</Chip>)}
        </Row></>}
        {(kind === 'look' || kind === 'event') && <Chip paper={paper} selected={kind === 'look' ? current.favorite : current.worn}
          icon={kind === 'look' ? (current.favorite ? 'heart' : 'heart-outline') : 'checkmark-circle-outline'}
          onPress={() => kind === 'look' ? set('favorite')(!current.favorite) : set('worn')(!current.worn)}>
          {kind === 'look' ? current.favorite ? 'Favorito' : 'Marcar como favorito' :
            current.worn ? 'Look utilizado' : 'Marcar look como utilizado'}
        </Chip>}
        <Button disabled={buttonDisabled} onPress={save}>{paper ? 'Salvar look' : 'Salvar registro'}</Button>
        <Button secondary paper={paper} disabled={saving} onPress={cancelEdit}>Cancelar</Button>
      </Card>
    </Page>;
  }

  if (match) {
    const { id, data } = match;
    const included = pieces.filter(item => data.pieces?.includes(item.id));
    const tags = [data.category, data.color, data.type, data.style, data.temperature, data.occasion,
      formatDate(data.date)].filter(Boolean);
    return <Page title={kind === 'look' ? 'Look' : kind === 'clothing' ? 'Detalhes da peça' : title}
      scrollKey={id} onBack={() => { setPreview(''); setConfirm(''); }}>
      <Feedback busy={saving} message={feedback} />
      {kind === 'look'
        ? <View style={styles.detailPieces}><LookMosaic pieces={included} /></View>
        : <WardrobeImage data={data} icon={imageIcon} size={55} cover style={styles.detailImage} />}
      <View style={styles.detailCopy}>
        <Text accessibilityRole="header" style={styles.detailTitle}>{data.name}</Text>
        {!!data.brand && <Muted>{data.brand}</Muted>}
      </View>
      {!!tags.length && <Row>{tags.map((tag, index) => <Text key={index} style={styles.detailTag}>{tag}</Text>)}</Row>}
      {!!data.description && <Label>{data.description}</Label>}
      {!!included.length && <><Heading>Peças utilizadas</Heading><View style={styles.pieceGrid}>
        {included.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.data.name} style={styles.pieceChoice}
          onPress={() => router.push({ pathname: '/collection', params: { kind: 'clothing', view: item.id } })}>
          <WardrobeImage data={item.data} size={20} style={styles.pieceImage} />
          <Text numberOfLines={2} style={styles.pieceName}>{item.data.name}</Text>
        </Pressable>)}
      </View></>}
      {kind === 'clothing' && <Button icon="add" disabled={buttonDisabled}
        onPress={() => router.push({ pathname: '/collection', params: { kind: 'look', create: '1', pieces: id } })}>Adicionar ao look</Button>}
      {kind === 'look' && <Button secondary icon={data.favorite ? 'heart' : 'heart-outline'} disabled={buttonDisabled} onPress={() =>
        run(async () => {
          await authorized(path(kind) + '/' + id, 'PUT', { ...data, favorite: !data.favorite });
          if (favoriteList && data.favorite) setPreview('');
        }, data.favorite ? 'Look removido dos favoritos.' : 'Look salvo nos favoritos.')}>
        {data.favorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
      </Button>}
      {actions(id, data)}
    </Page>;
  }

  const headerActions = <View style={styles.headerActions}>
    <IconButton label="Atualizar" icon="refresh-outline" disabled={busy} onPress={refreshNow} />
    <IconButton label={newLabel} icon="add" filled color={palette.accent} disabled={offline || busy} onPress={() => setDraft(fresh())} />
  </View>;
  const searchLabel = kind === 'clothing' ? 'Buscar no guarda-roupa' : kind === 'inspiration' ? 'Buscar inspirações' : 'Pesquisar';
  const categoryOptions = kind === 'clothing' ? [...new Set([...CLOTHING_CATEGORIES, ...categories])] : categories;

  return <Page title={heading} scrollKey={preview || 'list'} actions={headerActions}>
    <Feedback busy={busy || saving} message={feedback} />
    <View style={styles.searchRow}>
      <View style={styles.searchField}><Field hideLabel icon="search-outline" label={searchLabel} placeholder={searchLabel}
        autoFocus={params.focus === '1'} value={search} onChangeText={setSearch} /></View>
      <IconButton label="Filtros" icon="options-outline" filled selected={filters}
        color={filters || color || sort || pending || history ? palette.accent : palette.text}
        onPress={() => setFilters(!filters)} />
    </View>
    {!!categoryOptions.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.categories} accessibilityLabel="Categorias">
      <Chip selected={!category} onPress={() => setCategory('')}>Tudo</Chip>
      {categoryOptions.map(option => <Chip key={option} selected={category === option}
        onPress={() => setCategory(category === option ? '' : option)}>{option}</Chip>)}
    </ScrollView>}
    {filters && <Card>
      <Heading>Filtros</Heading>
      <Row>
        {kind === 'trip' && <Chip selected={history} onPress={() => setHistory(!history)}>{history ? 'Ver próximas viagens' : 'Ver viagens anteriores'}</Chip>}
        {kind === 'packing' && <Chip selected={pending} onPress={() => setPending(!pending)}>{pending ? 'Ver todos' : 'Somente pendentes'}</Chip>}
        {kind !== 'trip' && <Chip selected={sort} onPress={() => setSort(!sort)}>{sort ? 'Ordem padrão' : 'Ordenar por nome'}</Chip>}
      </Row>
      {!!colors.length && <Options label="Filtrar por cor" value={color} onChange={setColor} options={colors} />}
    </Card>}
    {!busy && !shown.length && <><EmptyState icon={empty[0]} title={empty[1]} description={empty[2]} />
      {!search && !category && !color && !pending && <Button icon="add" disabled={offline} onPress={() => setDraft(fresh())}>{newLabel}</Button>}
    </>}
    {!!shown.length && <Text style={styles.count}>{shown.length} {shown.length === 1 ? 'item' : 'itens'}</Text>}
    <View style={styles.records}>{shown.map(({ id, data }) => <View key={id} style={[styles.recordCell, { width: cardWidth }]}>
      {grid ? <Pressable accessibilityRole="button" accessibilityLabel={data.name}
        onPress={() => setPreview(id)} style={({ pressed }) => [styles.tile, kind === 'inspiration' && styles.inspirationTile, pressed && styles.pressed]}>
        {kind === 'look' ? <LookMosaic pieces={pieces.filter(item => data.pieces?.includes(item.id))} />
          : <WardrobeImage data={data} icon={imageIcon} cover={kind === 'inspiration'}
            style={kind === 'inspiration' ? styles.inspirationImage : styles.tileImage} />}
        <View style={styles.tileCopy}>
          <Text numberOfLines={2} style={[styles.tileName, kind === 'inspiration' && styles.inspirationText]}>{data.name}</Text>
          {!!(data.category || data.brand || data.occasion) && <Text numberOfLines={1}
            style={[styles.tileMeta, kind === 'inspiration' && styles.inspirationMeta]}>{data.category || data.brand || data.occasion}</Text>}
        </View>
        {data.favorite && <View style={styles.favorite}><Ionicons accessible={false} aria-hidden name="heart" size={14} color={palette.primary} /></View>}
      </Pressable> : <Card>
        <Heading>{data.name}</Heading>
        <Muted>{[data.category, data.color, data.brand, data.type, data.style, data.temperature,
          data.occasion, data.destination, formatDate(data.start), formatDate(data.end), formatDate(data.date), data.time, data.place].filter(Boolean).join(' · ')}</Muted>
        {!!data.description && <Muted>{data.description}</Muted>}
        {!!data.look && <Muted>{looks.find(item => item.id === data.look)?.data.name}</Muted>}
        {kind === 'packing' && <View style={styles.packingState}><Ionicons accessible={false} aria-hidden
          name={data.packed ? 'checkmark-circle' : 'ellipse-outline'} size={17} color={palette.accent} />
          <Label>{data.packed ? 'Separado' : 'Pendente'}</Label></View>}
        {actions(id, data)}
      </Card>}
    </View>)}</View>
  </Page>;
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  form: { gap: 14, padding: 15 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchField: { flex: 1 },
  categories: { gap: 6, paddingVertical: 2 },
  records: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: -4 },
  recordCell: { padding: 4 },
  count: { fontSize: 12, color: palette.secundaryText },
  tile: { flex: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: palette.paper, padding: 5 },
  tileImage: { aspectRatio: 1, borderRadius: 7 },
  tileCopy: { gap: 3, paddingHorizontal: 3, paddingVertical: 7 },
  tileName: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  tileMeta: { color: palette.inkMuted, fontSize: 11 },
  inspirationTile: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
  inspirationImage: { aspectRatio: 0.76, borderRadius: 7 },
  inspirationText: { color: palette.text },
  inspirationMeta: { color: palette.secundaryText },
  favorite: { position: 'absolute', top: 10, right: 10, padding: 6, borderRadius: 18, backgroundColor: palette.paper },
  detailImage: { width: '100%', maxHeight: 430, aspectRatio: 1.03, borderRadius: 14 },
  detailPieces: { padding: 8, borderRadius: 12, backgroundColor: palette.paper },
  detailCopy: { gap: 3 },
  detailTitle: { color: palette.text, fontSize: 25, fontWeight: '700', letterSpacing: -0.4 },
  detailTag: { backgroundColor: palette.raised, color: palette.text, overflow: 'hidden', borderRadius: 16,
    paddingHorizontal: 11, paddingVertical: 7, fontSize: 12 },
  pieceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pieceChoice: { width: 69, padding: 4, minHeight: 76, borderRadius: 8, backgroundColor: palette.paperInset,
    borderWidth: 1, borderColor: palette.paperBorder, gap: 4 },
  pieceSelected: { borderColor: palette.primary, backgroundColor: palette.paper },
  pieceImage: { height: 45, borderRadius: 5 },
  pieceName: { fontSize: 10, fontWeight: '600', color: palette.ink, textAlign: 'center' },
  check: { position: 'absolute', top: 3, right: 3, backgroundColor: palette.primary, borderRadius: 10, padding: 3 },
  packingState: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  pressed: { opacity: 0.68 },
});
