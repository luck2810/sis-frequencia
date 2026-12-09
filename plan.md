# Plano de implementação — SIS FREQUÊNCIA

## Objetivo
Construir um sistema web administrativo em português brasileiro para gerir membros, unidades, modalidades, turmas, matrículas, atividades, frequência e relatórios, usando o servidor e o banco MySQL gerenciados do projeto. A autenticação será o Manus OAuth já fornecido pelo template, e as permissões de mutação serão verificadas no backend.

## Abordagem de implementação
- **Persistência:** Drizzle ORM sobre o MySQL gerenciado, com migrações versionadas para usuários, membros, funções, unidades, modalidades, turmas, matrículas, atividades, frequências, auditoria e arquivos/versões.
- **API:** tRPC protegido por sessão, com consultas de dashboard calculadas do banco e mutações administrativas para CRUD, matrícula, atividades e chamada.
- **Frontend:** React + Wouter + Tailwind, com layout responsivo de painel SaaS, menu lateral recolhível e páginas funcionais por módulo.
- **Integridade:** chaves estrangeiras, unicidade para CPF/nome e para uma frequência por aluno/atividade, validação Zod, filtros no servidor e registro de auditoria em ações administrativas.
- **Dados iniciais:** unidades São Bento do Sul/SC e Piên/PR; modalidades Voleibol, Futsal e Vôlei de praia; turmas A–D. Serão semeados apenas uma vez, preservando edições posteriores.
- **Escopo incremental:** nesta entrega serão implementados o núcleo operacional e os fluxos de maior valor: dashboard, cadastros, matrículas, atividades, chamada e relatórios resumidos. Downloads protegidos, configurações avançadas e permissões granulares ficam modelados e preparados para a próxima iteração quando dependerem de APIs de armazenamento/gestão adicionais.

## Estrutura principal
- `drizzle/schema.ts`: entidades e relações persistentes.
- `server/db.ts`: conexão resiliente, seed inicial e consultas de domínio.
- `server/routers.ts`: endpoints tRPC, validação, autorização e auditoria.
- `client/src/components/DashboardLayout.tsx`: navegação, autenticação e shell responsivo.
- `client/src/pages/Home.tsx`: dashboard e páginas de CRUD/fluxos operacionais.
- `public/manus-routes.json`: manifesto das rotas para o Preview e publicação.

## Design

### Direções consideradas
1. **Painel SaaS editorial azul-marinho e azul-cobalto** — probabilidade 0,04.
2. **Clínico branco com azul-céu e cartões compactos** — probabilidade 0,06.
3. **Escolhida: “mesa de operações azul-cobalto”** — probabilidade 0,90.

### Design Movement
Um painel SaaS editorial: branco, azul-cobalto e azul-marinho, com cartões de informação bem hierarquizados, bordas discretas e densidade confortável para uso administrativo diário.

### Princípios
- Clareza antes de decoração: cada tela começa com título, contexto e ação principal.
- Dados operacionais em primeiro plano, com status legíveis e filtros rápidos.
- Azul-cobalto para orientar ações, verde/âmbar/vermelho apenas para estados.
- Responsividade real: tabelas rolam dentro do cartão e a navegação vira drawer no celular.

### Filosofia de cor
O branco cria confiança e reduz fadiga em rotinas de chamada. O azul-cobalto sinaliza organização e continuidade; o azul-marinho ancora a marca e dá contraste aos números do dashboard. Estados têm cores semânticas suaves, nunca como decoração.

### Paradigma de layout
Shell com menu lateral estreito e recolhível, cabeçalho de contexto e conteúdo em coluna de leitura ampla. O dashboard usa uma faixa de indicadores e uma composição assimétrica de gráfico/atividades, evitando uma parede uniforme de cards.

### Elementos de assinatura
- Marca “SF” em um quadrado azul-marinho com detalhe ciano.
- Cards com linha superior azul-cobalto e números grandes.
- Badges de situação com fundo pastel e texto escuro.

### Interação e animação
Interações são rápidas e discretas: hover com elevação mínima, transições de 150–200 ms e skeletons simples durante consultas. Modais servem para operações curtas; fluxos longos usam página ou painel dedicado. Nada deve bloquear a leitura ou gerar animação permanente.

### Tipografia
Inter/system sans para leitura e operação. Títulos com peso 700 e espaçamento apertado; corpo 14–16 px; números de indicadores em 28–32 px; labels curtos, sempre em português brasileiro.

### Essência da marca
“Uma visão confiável da participação e da rotina esportiva, em um só lugar.” Personalidade: organizada, acolhedora, objetiva.

### Voz
Títulos são diretos e úteis. CTAs dizem exatamente o que acontecerá.
- “Registre a chamada da atividade selecionada.”
- “Cadastre o próximo participante sem duplicar dados.”

### Wordmark e cor proprietária
Wordmark em caixa alta “SIS FREQUÊNCIA”, acompanhado do monograma SF em bloco. Cor proprietária: azul-cobalto `#2457D6`, usada para ações e orientação.

## Riscos e limites conhecidos
A aplicação usa o banco gerenciado compartilhado entre desenvolvimento e publicação; migrações e dados de teste alteram o mesmo banco. O código-fonte exportável é o próprio projeto versionado, não um download fictício dentro do sistema. O armazenamento privado e a gestão de versões ficam preparados no modelo, mas qualquer upload deve passar pela API de storage autenticada e não expor chaves no navegador.
