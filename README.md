# SIS FREQUÊNCIA

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

## GitHub Pages

O workflow em `.github/workflows/pages.yml` gera somente a interface estática e publica o conteúdo de `dist/public`. O GitHub Pages não executa o Express, o tRPC, o OAuth nem o banco MySQL; por isso, o sistema completo continua sendo executado no ambiente Manus. O Pages serve como demonstração visual do frontend.

## Firebase

É possível migrar a persistência para Firebase Firestore ou Realtime Database, mas isso exige uma alteração de arquitetura. Será necessário adaptar o schema Drizzle, as consultas tRPC, as regras de segurança e a estratégia de autenticação. A configuração atual usa o MySQL gerenciado do Manus e não deve receber credenciais Firebase no repositório público.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.
