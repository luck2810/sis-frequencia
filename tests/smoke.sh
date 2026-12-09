#!/bin/bash
# Teste de fumaça: sobe o servidor com banco temporário e verifica regras principais
export DB=/tmp/t.db PORT=3111; rm -f $DB; node server.js criar-admin a@a.com senha1234 >/dev/null
node server.js & P=$!; sleep 1; B=localhost:3111; ok(){ [ "$1" = "$2" ] && echo "OK  $3" || echo "FALHA $3 (obteve $1)"; }
ok $(curl -s -o /dev/null -w %{http_code} $B/api/public/turmas) 200 "turmas públicas"
ok $(curl -s -o /dev/null -w %{http_code} $B/api/t/pessoas) 401 "painel bloqueado sem login"
ok $(curl -s -o /dev/null -w %{http_code} -XPUT $B/api/site/home/draft -d '{}') 401 "visitante não edita site"
ok $(curl -s -o /dev/null -w %{http_code} -XPOST $B/api/login -d '{"email":"a@a.com","senha":"x"}') 401 "senha errada"
curl -s -c /tmp/c -XPOST $B/api/login -d '{"email":"a@a.com","senha":"senha1234"}' >/dev/null
J="-b /tmp/c -H Content-Type:application/json"
curl -s $J -XPOST $B/api/t/pessoas -d '{"nome":"Ana","cpf":"1","funcoes":"Aluno"}'; echo
ok $(curl -s -o /dev/null -w %{http_code} $J -XPOST $B/api/t/pessoas -d '{"nome":"Ana2","cpf":"1"}') 409 "CPF duplicado barrado"
curl -s $J -XPOST $B/api/t/matriculas -d '{"pessoa_id":1,"turma_id":1,"data":"2026-12-09"}'; echo
curl -s $J -XPOST $B/api/t/atividades -d '{"nome":"Aula 1","turma_id":1,"data":"2026-12-09"}'; echo
curl -s $J $B/api/freq?atividade=1; echo
curl -s $J -XPOST $B/api/freq -d '{"atividade_id":1,"registros":[{"pessoa_id":1,"status":"Presente"}]}' >/dev/null
curl -s $J $B/api/relatorio; echo
curl -s $J -XPUT $B/api/site/home/draft -d '{"titulo":"NOVO","frase":"f","sobre":"s"}' >/dev/null
echo -n "antes de publicar: "; curl -s $B/api/public/site/home | head -c 40; echo
curl -s $J -XPOST $B/api/site/home/publish >/dev/null
echo -n "depois: "; curl -s $B/api/public/site/home | head -c 40; echo
curl -s $J -XPOST $B/api/users -d '{"email":"p@a.com","senha":"professor1","role":"professor"}' >/dev/null
curl -s -c /tmp/p -XPOST $B/api/login -d '{"email":"p@a.com","senha":"professor1"}' >/dev/null
ok $(curl -s -o /dev/null -w %{http_code} -b /tmp/p -XPUT $B/api/site/home/draft -d '{}') 403 "professor não edita site"
ok $(curl -s -o /dev/null -w %{http_code} -b /tmp/p -XPOST $B/api/t/turmas -d '{"nome":"X"}') 403 "professor não cria turma"
kill $P
