#!/bin/bash
export DB=/tmp/m.db PORT=3115; rm -f $DB; node server.js criar-admin a@a.com senha1234 >/dev/null
node server.js >/dev/null 2>&1 & P=$!; sleep 1; B=localhost:3115; ok(){ [ "$1" = "$2" ] && echo "OK  $3" || echo "FALHA $3 (obteve $1)"; }
curl -s -c /tmp/c5 -XPOST $B/api/login -d '{"email":"a@a.com","senha":"senha1234"}' >/dev/null; J="-b /tmp/c5 -H Content-Type:application/json"; code(){ curl -s -o /dev/null -w %{http_code} "$@"; }
curl -s $J -XPOST $B/api/t/pessoas -d '{"nome":"Ana","funcoes":"Aluno"}' >/dev/null
ok $(code $J -XPOST $B/api/t/matriculas -d '{"pessoa_id":1,"turma_id":1,"data":"2026-12-01"}') 200 "matricular"
ok $(code $J -XPOST $B/api/t/matriculas -d '{"pessoa_id":1,"turma_id":1}') 409 "matrícula ativa duplicada barrada"
ok $(code $J -XPOST $B/api/matriculas/1/transferir -d '{"turma_id":1}') 400 "transferir para a mesma turma barrado"
ok $(code $J -XPOST $B/api/matriculas/1/transferir -d '{"turma_id":2}') 200 "transferir"
ok "$(curl -s $J $B/api/t/matriculas | python3 -c 'import sys,json;print(",".join(x["status"] for x in sorted(json.load(sys.stdin),key=lambda x:x["id"])))')" "Transferida,Ativa" "histórico: antiga transferida, nova ativa"
ok $(code $J -XPOST $B/api/matriculas/1/encerrar) 409 "matrícula já transferida não encerra"
curl -s $J -XPOST $B/api/users -d '{"email":"p@a.com","senha":"professor1","role":"professor"}' >/dev/null; curl -s -c /tmp/p5 -XPOST $B/api/login -d '{"email":"p@a.com","senha":"professor1"}' >/dev/null
ok $(code -b /tmp/p5 -XPOST $B/api/matriculas/2/encerrar) 403 "professor não encerra matrícula"
ok $(code $J -XPOST $B/api/matriculas/2/encerrar) 200 "encerrar"
curl -s $J -XPOST $B/api/t/matriculas -d '{"pessoa_id":1,"turma_id":1}' >/dev/null
curl -s $J -XPOST $B/api/t/atividades -d '{"nome":"Aula","turma_id":1,"data":"2026-12-02","professor":"Prof. X"}' >/dev/null
curl -s $J -XPOST $B/api/freq -d '{"atividade_id":1,"registros":[{"pessoa_id":1,"status":"Presente"}]}' >/dev/null
n(){ curl -s $J "$B/api/relatorio?$1" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)))'; }
ok $(n "unidade=1&modalidade=1&professor=Prof&aluno=1") 1 "relatório com filtros que combinam"
ok $(n "unidade=2") 0 "filtro por outra unidade vazio"
ok $(n "professor=Outro") 0 "filtro por outro professor vazio"
ok $(n "aluno=99") 0 "filtro por outro aluno vazio"
kill $P
