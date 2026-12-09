# SIS FREQUÊNCIA

Requisitos: Node.js 22.5+ (sem dependências npm; banco SQLite embutido, arquivo `sis.db`).

## Executar
1. `node server.js criar-admin seu@email.com SenhaForte123` (cria o primeiro administrador)
2. `node server.js` e abra http://localhost:3000 (variáveis: `PORT`, `DB`)
3. Painel: botão "Painel" no site público.

## Publicar
Qualquer VPS/PaaS com Node 22 (ex.: Render, Railway, Fly.io) com disco persistente para `sis.db`. Coloque atrás de HTTPS. Custo: depende do provedor (há planos gratuitos/baratos); o sistema em si não usa serviços pagos.

## Testes
`bash tests/smoke.sh` (API: login, permissões, CPF duplicado, chamada, relatório, rascunho/publicação).

## Testes adicionais
`bash tests/downloads.sh` (upload/download restritos a administradores e exportação CSV).

`bash tests/imagens.sh` (upload de logotipo/imagens: só admin, só PNG/JPG/WebP/GIF até 5 MB).

`node tests/ui.test.js` (interface em jsdom: navegação, menu mobile, login, cadastro, publicação; requer `npm i jsdom` em /tmp/jt). Não valida layout visual.

`bash tests/matriculas.sh` (transferência, encerramento, matrícula duplicada, filtros do relatório).

`bash tests/alunos.sh` (cadastro de aluno, matrícula pública, permissões do perfil aluno).

## Status
Implementado e testado (API): autenticação (scrypt + sessão HttpOnly), perfis aplicados no servidor, CRUD de membros/módulos/modalidades/turmas/matrículas/atividades, frequência, relatório com filtros (turma, período) e exportação CSV (abre no Excel), dashboard, auditoria, Downloads do sistema (apenas admin), site público com rascunho → publicação → versões → restauração (apenas admin).
Interface testada em jsdom (comportamento). NÃO testada em navegador real nem nas 4 resoluções (layout visual).
Upload de logotipo e imagens (apenas admin; imagens servidas em /media/ID; use em logo_img, imagem e foto). Matrículas: transferência e encerramento com histórico por membro; atividades com calendário mensal e lista; relatório filtrável por aluno, turma, unidade, modalidade, professor e período.
Alunos: qualquer pessoa pode criar conta (perfil sempre "aluno", definido no servidor) e ver só a própria área; visitantes navegam sem login e podem pedir matrícula (fica "Pendente" até o admin aprovar/recusar; conta opcional; menores exigem responsável; limite de tentativas por IP).
Pendente: migração para Firebase (login/dados — decisão futura; hoje a autenticação está isolada no server.js), exportação PDF, recuperação de senha (exige e-mail externo), edição dos links da navegação, verificação visual em navegador real nas 4 resoluções.
