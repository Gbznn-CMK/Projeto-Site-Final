# NaHora

Aplicação Angular para encontrar estabelecimentos e profissionais, reservar serviços, avaliar atendimentos concluídos e gerenciar a agenda do prestador pela API NestJS.

O fluxo principal usa a API em `backend/`. A sessão persiste somente o JWT e os dados básicos e seguros do usuário; os dados de catálogo e agendamento são carregados do backend.

## Para começar rapidamente

### Pré-requisitos

- Node.js compatível com Angular 22.
- npm 11 (versão definida em `package.json`).

### Instalação e execução

Instale e inicie o backend em um terminal:

```bash
cd backend
npm install
npm run start:dev
```

Configure `MONGODB_URI`, `JWT_SECRET` e `FRONTEND_URL` no `backend/.env`. Para desenvolvimento local, `FRONTEND_URL` deve incluir `http://localhost:4200`.

Em outro terminal, inicie o frontend:

```bash
cd frontend
npm install
npm start
```

Abra `http://localhost:4200/`. A URL base da API é configurada em `src/environments/environment.ts`; o Swagger fica em `http://localhost:3000/api`.

Comandos disponíveis:

| Comando | Uso |
| --- | --- |
| `npm start` | Inicia o servidor local em modo de desenvolvimento |
| `npm run build` | Gera o build de produção em `dist/` |
| `npm run watch` | Gera o build continuamente em modo de desenvolvimento |
| `npm test -- --watch=false` | Executa os testes unitários com Vitest |

O projeto também pode ser executado usando diretamente o Angular CLI, por exemplo `npx ng serve`.

## Fluxo principal do produto

### Cliente

1. Acessa a página inicial e pesquisa prestadores por categoria ou texto.
2. Consulta estabelecimentos, serviços e profissionais associados.
3. Escolhe o serviço, o profissional e uma data/hora; a API valida conflitos ao reservar.
4. Acompanha e cancela agendamentos permitidos.
5. Avalia atendimentos concluídos.

### Prestador

1. Cria uma conta de prestador e cadastra o estabelecimento.
2. Cadastra, edita ou desativa serviços e associa profissionais existentes.
3. Consulta seus agendamentos em `GET /agendamentos/me`.
4. Confirma, conclui ou cancela agendamentos conforme o status.

O cadastro público aceita perfis `cliente` e `prestador`. Profissionais entram por vínculo do estabelecimento com um usuário existente; não podem elevar o próprio perfil pelo formulário público.

## Arquitetura do código

O código da aplicação está em [`src/`](./src/).

```text
src/
├── app/
│   ├── core/
│   │   ├── data/       # Fixtures ainda usadas por recursos sem endpoint no backend
│   │   ├── guards/     # Regras de acesso por autenticação e perfil
│   │   ├── models/     # Interfaces, tipos e constantes de domínio
│   │   ├── services/   # API HTTP, sessão, autenticação e serviços de domínio
│   │   └── utils/      # Utilitários compartilhados, incluindo storage
│   ├── features/       # Telas e fluxos específicos de cliente/prestador
│   ├── layouts/        # Estruturas de navegação de cliente e prestador
│   ├── components/     # Componentes de aplicação, como favoritos
│   └── shared/         # Componentes, pipes, páginas e utilitários reutilizáveis
├── main.ts             # Entrada do browser
├── main.server.ts      # Entrada SSR
└── server.ts           # Servidor Angular SSR
```

### Onde fazer cada alteração

- **Regra de domínio ou contrato de dados:** comece por [`src/app/core/models/types.ts`](./src/app/core/models/types.ts).
- **Integração HTTP:** use [`src/app/core/services/backend-api.service.ts`](./src/app/core/services/backend-api.service.ts) e mantenha os mapeamentos nos serviços de domínio.
- **Persistência e comportamento de negócio:** reutilize ou altere os serviços em [`src/app/core/services/`](./src/app/core/services/).
- **Nova tela ou fluxo:** crie a feature em [`src/app/features/`](./src/app/features/) e registre a rota em [`src/app/app.routes.ts`](./src/app/app.routes.ts).
- **Elementos usados por várias telas:** prefira [`src/app/shared/`](./src/app/shared/) ou [`src/app/components/`](./src/app/components/).
- **Estilos globais:** [`src/styles.css`](./src/styles.css) e [`src/app/shared/styles/global.css`](./src/app/shared/styles/global.css).
- **Imagens e arquivos públicos:** [`public/`](./public/).

## Rotas relevantes

As rotas são definidas em [`src/app/app.routes.ts`](./src/app/app.routes.ts).

| Área | Rotas |
| --- | --- |
| Pública | `/login`, `/cadastro` |
| Cliente | `/home-cliente`, `/buscar`, `/agendamentos`, `/favoritos`, `/perfil` |
| Novo agendamento | `/agendamentos/novo/:prestadorId` |
| Prestador | `/home-prestador`, `/agenda-prestador`, `/servicos-prestador`, `/disponibilidade-prestador` |
| Compartilhada autenticada | `/suporte`, `/configuracoes` |

O acesso às áreas de cliente e prestador depende do `authGuard` e do perfil retornado pelo `AuthService`. Há aliases de rotas antigas para preservar links existentes.

## Sessão e limites atuais da API

- Login e cadastro usam `/auth/login` e `/auth/register`; após o cadastro, o frontend autentica a conta pela API.
- O `authInterceptor` envia o JWT como Bearer. Um `401` limpa a sessão e redireciona para o login.
- A configuração inicial remove chaves antigas do protótipo que continham usuários, senhas ou registros mockados.
- A API ainda não expõe endpoints para disponibilidade recorrente, atualização do perfil do usuário, favoritos ou suporte. A tela de disponibilidade e a edição do perfil informam essa limitação. Favoritos são salvos somente neste navegador e não sincronizam com a API; suporte permanece como protótipo local com dados de demonstração. Esses recursos não fazem parte dos fluxos integrados de autenticação, catálogo, agendamento e avaliação.
- Os detalhes de agendamento retornados pela API incluem IDs, duração, preço, horário e status. Como o endpoint não disponibiliza dados pessoais de outros clientes, a agenda do prestador mostra um identificador curto do cliente.

Durante SSR, o acesso ao armazenamento deve passar por [`getLocalStorage`](./src/app/core/utils/storage.ts), pois `localStorage` não existe no ambiente do servidor.

## Convenções para desenvolvimento

1. Preserve os tipos de domínio existentes; evite `any` e casts sem necessidade.
2. Coloque regras de negócio nos serviços, não diretamente nos templates.
3. Use os componentes e utilitários compartilhados antes de criar duplicações.
4. Ao adicionar ou alterar uma feature, atualize a rota, o guard (quando aplicável) e os testes relacionados.
5. Mantenha textos e rotas compatíveis com o idioma atual da aplicação (português).
6. Não trate dados mockados como uma camada de segurança ou como uma API real.
7. Antes de abrir uma alteração, execute `npm test` e `npm run build`.

## Orientações para agentes de IA

Antes de editar:

1. Leia este README, a rota envolvida e o serviço/modelo usado pelo fluxo.
2. Verifique o estado do Git para não sobrescrever alterações de outra pessoa.
3. Procure implementações semelhantes em `features`, `core/services` e `shared`.

Ao editar:

- Faça mudanças pequenas e coerentes com a arquitetura atual.
- Reutilize interfaces de `core/models/types.ts` e o padrão de componentes standalone.
- Considere os dois perfis (`cliente` e `prestador`) quando uma mudança afetar autenticação, navegação ou agendamentos.
- Preserve o comportamento de SSR e o uso seguro de `getLocalStorage`.
- Adicione ou atualize o teste `.spec.ts` da unidade alterada.
- Não introduza backend, bibliotecas ou mudanças de dependências sem necessidade explícita.

Ao finalizar:

- Execute os testes e o build.
- Informe arquivos alterados, comportamento implementado e comandos executados.
- Se uma validação não puder ser executada, registre claramente o motivo.

## Licença e estado do projeto

Este repositório é um projeto de desenvolvimento acadêmico/prototipal. Consulte os responsáveis pelo projeto antes de reutilizar código, imagens ou dados fora deste contexto.
## Conectar a API

O endereço-base fica em `src/environments/environment.ts` (`apiUrl`), com padrão `http://localhost:3000`. O backend precisa permitir a origem do Angular por `FRONTEND_URL` em `backend/.env`. Chamadas autenticadas usam o Bearer token pelo interceptor; `ApiErrorService` apresenta erros de conexão, autenticação, permissão, conflito e validação.
