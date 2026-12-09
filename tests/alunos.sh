#!/bin/bash
export DB=/tmp/al.db PORT=3116; rm -f $DB; node server.js criar-admin a@a.com senha1234 >/dev/null
node server.js >/dev/null 2>&1 & P=$!; sleep 1; B=localhost:3116; ok(){ [ "$1" = "$2" ] && echo "OK  $3" || echo "FALHA $3 (obteve $1)"; }; code(){ curl -s -o /dev/null -w %{http_code} "$@"; }
curl -s -c /tmp/ca -XPOST $B/api/login -d '{"email":"a@a.com","senha":"senha1234"}' >/dev/null; A="-b /tmp/ca -H Content-Type:application/json"
ok $(code $B/api/public/turmas) 200 "visitante navega sem login"
ok $(code -XPOST $B/api/cadastro -d '{"nome":"Bia Souza","email":"bia@x.com","senha":"curta"}') 400 "senha curta recusada"
ok $(code -XPOST $B/api/cadastro -d '{"nome":"Kid","email":"k@x.com","senha":"senha1234","nasc":"2015-01-01"}') 400 "menor sem responsável recusado"
ok $(code -c /tmp/al -XPOST $B/api/cadastro -d '{"nome":"Bia Souza","email":"bia@x.com","senha":"senha1234","nasc":"2000-05-05","role":"admin"}') 200 "aluno se cadastra"
ok "$(curl -s -b /tmp/al $B/api/me | python3 -c 'import sys,json;print(json.load(sys.stdin)["role"])')" aluno "perfil sempre aluno (role do cliente ignorado)"
ok $(code -b /tmp/al $B/api/t/pessoas) 403 "aluno não lê dados de membros"
ok $(code -b /tmp/al $B/api/dashboard) 403 "aluno não vê dashboard"
ok $(code -b /tmp/al -XPUT $B/api/site/home/draft -d '{}') 403 "aluno não edita site"
ok $(code -b /tmp/al $B/api/aluno/minha) 200 "aluno vê a própria área"
ok $(code -XPOST $B/api/cadastro -d '{"nome":"Bia Souza","email":"bia@x.com","senha":"senha1234"}') 409 "e-mail repetido recusado"
ok $(code -XPOST $B/api/public/matricula -d '{"nome":"Caio Lima","email":"c@x.com","turma_id":1}') 400 "turma não pública recusada"
curl -s $A -XPUT $B/api/t/turmas/1 -d '{"nome":"Turma A","unidade_id":1,"modalidade_id":1,"publica":1}' >/dev/null
ok $(code -XPOST $B/api/public/matricula -d '{"nome":"Caio Lima","email":"c@x.com","turma_id":1}') 200 "visitante se matricula sem conta"
ok $(code -XPOST $B/api/public/matricula -d '{"nome":"Caio Lima","email":"c@x.com","turma_id":1}') 409 "matrícula repetida recusada"
ok $(code -XPOST $B/api/public/matricula -d '{"nome":"Caio Lima","email":"c@x.com","turma_id":1,"senha":"senha1234"}') 409 "não vincula conta a cadastro já existente"
ok "$(curl -s $A $B/api/t/matriculas | python3 -c 'import sys,json;print(json.load(sys.stdin)[0]["status"])')" Pendente "matrícula nasce pendente"
ok $(code $A -XPOST $B/api/matriculas/1/aprovar) 200 "admin aprova"
ok $(code $A -XPOST $B/api/matriculas/1/aprovar) 409 "aprovar de novo recusado"
ok $(code -XPOST $B/api/public/matricula -d '{"nome":"Dani Reis","email":"d@x.com","turma_id":1,"senha":"senha1234"}') 200 "matrícula + conta opcional"
kill $P
