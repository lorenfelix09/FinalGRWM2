# Publicação do GRWM

## API e PostgreSQL

O Dockerfile fica em `backend/`. Gere a imagem com `docker build -t grwm-api backend`. No ambiente de hospedagem, conecte-a a um PostgreSQL persistente com TLS e configure as variáveis de `backend/.env.example` no gerenciador de segredos da plataforma. Execute `npm run migrate` uma vez por lançamento antes de iniciar as réplicas. Configure backup e restauração do PostgreSQL. As imagens de até 2 MB ficam no mesmo banco e seguem o backup da conta.

Configure um domínio público HTTPS. Encaminhe o tráfego ao serviço na porta 3000. Use `TRUST_PROXY=1` quando houver exatamente um proxy confiável na frente da API. Defina `CORS_ORIGIN` com as origens autorizadas do app web. Use credenciais exclusivas do ambiente e um remetente SMTP verificado. Os limites por IP do Express são locais a cada processo. Para múltiplas réplicas, configure limites também no proxy ou gateway.

Monitore `GET /health`, que verifica a conexão com o banco. Configure alertas de disponibilidade e erros 5xx no provedor de hospedagem. A saída padrão registra falhas da API por tipo e código, sem tokens ou payloads. Valide senha, e-mail, upload, clima e IA com contas de teste no ambiente hospedado antes de publicar. Em volume maior, reavalie o armazenamento de fotos e a paginação das coleções.

O app web pode ser exportado com `npx expo export --platform web`. No host estático, direcione as rotas internas do SPA para `index.html`. Compile com a URL HTTPS da API em `EXPO_PUBLIC_API_URL`.

## Android e iOS

Os perfis EAS ficam em `mobile/eas.json`. Em `mobile/`, associe o projeto a uma conta Expo com `npx eas-cli@latest init` e defina a URL HTTPS da API nos ambientes EAS `preview` e `production`. Confira os identificadores de aplicativo em `app.json` e use os identificadores já registrados se estiver substituindo uma versão publicada.

| Saída | Comando |
| --- | --- |
| APK de teste | `npx eas-cli@latest build --platform android --profile preview` |
| Build iOS interno | `npx eas-cli@latest build --platform ios --profile preview` |
| Android para a loja | `npx eas-cli@latest build --platform android --profile production` |
| iOS para a loja | `npx eas-cli@latest build --platform ios --profile production` |

A distribuição iOS em aparelhos físicos exige conta Apple Developer e provisionamento dos aparelhos ou TestFlight. Para as lojas, revise SDK-alvo, identificadores, assinatura, política de privacidade, formulários de dados, instruções para revisão, screenshots e exclusão de conta. Preencha as informações reais do responsável pelo aplicativo e valide o binário em dispositivos. Use as contas das lojas para a submissão com `npx eas-cli@latest submit`.

A hospedagem, o domínio, a assinatura dos binários e o envio às lojas dependem das contas e credenciais do responsável pelo produto.
