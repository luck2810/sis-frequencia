# TODO — SIS FREQUÊNCIA

## 1. Shell responsivo e navegação
- [ ] O sistema deve ter tema predominantemente branco, fundo claro, cartões brancos, bordas discretas, sombras suaves, azul como destaque, tipografia legível, menu lateral recolhível, cabeçalho e área principal.
- [ ] Todo o sistema deve estar em português brasileiro, sem botões ou mensagens em inglês.
- [ ] O sistema deve funcionar em computadores, notebooks, tablets e celulares, sem rolagem horizontal desnecessária.

## 2. Banco, autenticação e segurança
- [ ] Usar o banco nativo gerenciado do projeto, com dados persistentes após sair e voltar ao sistema.
- [ ] Proteger rotas administrativas por autenticação real e verificar permissões no servidor e no banco, não somente ocultando elementos.
- [ ] Validar formulários, evitar duplicidades, registrar alterações e proteger dados pessoais.

## 3. Dashboard
- [ ] Exibir totais reais de membros, alunos ativos, professores, voluntários, estagiários, turmas, modalidades, matrículas ativas e atividades.
- [ ] Calcular frequência geral e apresentar gráficos de frequência/participação com dados reais.
- [ ] Exibir atividades recentes vindas do banco.

## 4. Membros e funções
- [ ] Permitir cadastrar, editar, visualizar, pesquisar, filtrar, ativar/desativar e consultar membros.
- [ ] Uma mesma pessoa pode possuir mais de uma função e não deve haver duplicidade evidente por CPF.
- [ ] Manter nome, CPF, nascimento, telefone, e-mail, endereço, cadastro, funções, unidade, situação e observações.

## 5. Unidades, modalidades e turmas
- [ ] Cadastrar e editar unidades; iniciar com São Bento do Sul/SC e Piên/PR.
- [ ] Cadastrar e editar modalidades; iniciar com Voleibol, Futsal e Vôlei de praia.
- [ ] Cadastrar, editar e desativar turmas A, B, C e D, vinculando unidade, modalidade e responsável.

## 6. Matrículas
- [ ] Criar matrícula selecionando aluno existente, unidade, modalidade, turma e data.
- [ ] Permitir consultar, filtrar, editar, transferir e encerrar matrícula.
- [ ] Impedir duas matrículas ativas do mesmo aluno na mesma turma.

## 7. Atividades
- [ ] Cadastrar, editar, cancelar e consultar atividades com tipo, data, horários, unidade, modalidade, turma, responsável, descrição e situação.
- [ ] Permitir visualizar atividades futuras e anteriores em lista, com filtros.

## 8. Frequência
- [ ] Selecionar uma atividade e carregar automaticamente os alunos matriculados na turma.
- [ ] Registrar presente, ausente e falta justificada; marcar todos como presentes; editar chamada.
- [ ] Impedir frequência duplicada por aluno/atividade e registrar autor/data da alteração.

## 9. Relatórios
- [ ] Filtrar por membro, unidade, modalidade, turma, professor, tipo e período.
- [ ] Exibir atividades, presenças, ausências, justificadas e percentual de frequência usando dados reais.
- [ ] Preparar exportação CSV/PDF sem inventar resultados; marcar pendências quando a plataforma exigir uma etapa adicional.

## 10. Área administrativa e arquivos
- [ ] Exibir área administrativa com usuários, permissões, configurações, auditoria e downloads.
- [ ] Modelar versões e arquivos como registros persistentes, mantendo downloads privados e sem incluir segredos ou dados pessoais.
- [ ] Não afirmar que há exportação de código-fonte se a plataforma não a oferecer; usar o projeto versionado como fonte real.

## 11. Validação e entrega
- [ ] Executar diagnóstico TypeScript, checagem do projeto, build e verificações HTTP.
- [ ] Verificar os fluxos principais sem declarar aprovação de testes não executados.
- [ ] Salvar a entrega em checkpoint do projeto e relatar funcionalidades, pendências, banco, persistência, custos, backup e publicação.
