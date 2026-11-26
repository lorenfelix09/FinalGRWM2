# GRWM

Aplicativo em português para organizar o guarda-roupa, montar looks, planejar viagens e acompanhar o uso das peças. O app usa Expo e React Native. A API usa Node.js, Express, Prisma e PostgreSQL.

## Teste local

Você precisa de Node.js 24, npm e Docker com Compose. Abra dois terminais na pasta do projeto depois de extrair o ZIP.

**Terminal 1 · banco, caixa de e-mail e API**

```sh
docker compose up -d --wait
cd backend
cp .env.example .env
npm ci
npm run migrate
npm run dev
```

No Windows com PowerShell, use `Copy-Item .env.example .env`. Quem já tem PostgreSQL e SMTP pode definir `DATABASE_URL` e `SMTP_URL` no arquivo `backend/.env` e iniciar direto pela instalação da API. Use um banco vazio para o primeiro teste.

**Terminal 2 · app**

```sh
cd mobile
cp .env.example .env
npm ci
npm run web
```

Abra o endereço que o Expo mostrar. Crie uma conta e cadastre duas peças para montar o primeiro look. O backend fica em `http://localhost:3000`. Veja o código de recuperação de senha na caixa local em `http://localhost:8025`.

### Banco local sem Docker

Dentro de `backend`, copie o arquivo de exemplo, execute `npm ci` e rode `npm run local`. Esse comando inicia um PostgreSQL de desenvolvimento na porta 55436, aplica as migrações e inicia a API. O banco permanece em `backend/.local-db`. Para testar recuperação de senha nesse modo, configure um SMTP acessível em `backend/.env`.

### Emulador ou celular

Execute `npm start` dentro de `mobile`. Use um Expo Go compatível com SDK 57 ou um build de desenvolvimento compatível. Ajuste `EXPO_PUBLIC_API_URL` em `mobile/.env` e reinicie o Expo:

| Onde roda o app | Endereço da API |
| --- | --- |
| Navegador ou simulador iOS no computador | `http://localhost:3000` |
| Emulador Android | `http://10.0.2.2:3000` |
| Celular na mesma rede do computador | `http://IP_DO_COMPUTADOR:3000` |
| Build de distribuição | A URL HTTPS do seu backend |

Para acesso pela rede local, libere a porta 3000 no firewall do computador. Builds de distribuição devem usar HTTPS. O [guia de publicação](docs/publicacao.md) descreve a configuração.

## O que testar

- **Conta e perfil.** Crie duas contas, altere foto, estilos, cores e recomendações. Confira se as peças de uma conta ficam invisíveis à outra. Teste alteração de senha, recuperação pelo e-mail local, logout e exclusão de conta.
- **Guarda-roupa e looks.** Cadastre uma peça com foto, filtre por categoria e cor, edite os detalhes e monte um look. Marque-o como favorito. Se a peça estiver vinculada a um look ou a uma mala, retire-a do vínculo antes de excluí-la.
- **Calendário e estatísticas.** Cadastre um compromisso, associe um look e marque-o como utilizado. Confira o histórico e o gráfico por categoria.
- **Travel.** Crie uma viagem, escolha um dia, monte looks, adicione atividades com local e horário, consulte a previsão e organize a mala. Adicione peças que estavam fora da mala pelo calendário da viagem. A previsão depende da janela de 16 dias do Open-Meteo.
- **Assistente.** Peça sugestões para uma ocasião e abra uma sugestão para ajustar e salvar. Na viagem, peça combinações por dia e confira as peças sugeridas que faltam na mala.
- **Inspirações e wishlist.** Cadastre, edite, filtre e exclua itens com foto.
- **Offline.** Abra as telas que deseja consultar antes de ficar sem internet. O app usa a última cópia disponível por conta e precisa de conexão para gravar. Sair da conta limpa a cópia local.

Para usar o modelo de texto e a análise de fotos, configure `OPENAI_API_KEY` em `backend/.env` e reinicie a API. Sem a chave, o assistente de texto oferece sugestões por regras usando as peças cadastradas. A chave fica no servidor. Ao usar o modelo, os dados de moda relevantes e a imagem selecionada, no caso da análise, são encaminhados ao provedor de IA.

### Dados da versão anterior

O perfil oferece **Importar peças da versão anterior** quando a instalação acessa o mesmo armazenamento local do protótipo. Confirme a titularidade antes de importar, pois esse armazenamento era compartilhado entre sessões do aparelho. Fotos disponíveis apenas como endereços temporários precisam ser selecionadas novamente. Dados de um Supabase anterior permanecem nesse projeto e exigem exportação e migração a partir da instância de origem. Os arquivos SQL e as notas do protótipo estão em `docs/legado`.

## Verificações

```sh
cd backend
npm test
```

A suíte inicia PostgreSQL temporário, aplica a migração e testa a API com duas contas. Usa respostas simuladas dos provedores para verificar os contratos de clima e visão sem consumir chaves. A porta padrão do banco de teste é 55437, configurável com `GRWM_TEST_DB_PORT`.

```sh
cd mobile
npm run lint
npm run typecheck
npx expo export --platform all
```
