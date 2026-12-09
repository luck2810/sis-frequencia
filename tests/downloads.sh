#!/bin/bash
export DB=/tmp/d.db PORT=3112; rm -f $DB; node server.js criar-admin a@a.com senha1234 >/dev/null
node server.js >/dev/null 2>&1 & P=$!; sleep 1; B=localhost:3112; ok(){ [ "$1" = "$2" ] && echo "OK  $3" || echo "FALHA $3 (obteve $1)"; }
curl -s -c /tmp/c2 -XPOST $B/api/login -d '{"email":"a@a.com","senha":"senha1234"}' >/dev/null
J="-b /tmp/c2 -H Content-Type:application/json"
ok $(curl -s -o /dev/null -w %{http_code} -XPOST $B/api/downloads -d '{}') 401 "visitante não envia arquivo"
ok $(curl -s -o /dev/null -w %{http_code} $J -XPOST $B/api/downloads -d "{\"nome\":\"a.txt\",\"versao\":\"1.0\",\"conteudo\":\"$(echo -n conteudo-teste | base64)\"}") 200 "admin envia arquivo"
ok "$(curl -s $J $B/api/downloads/1/file)" "conteudo-teste" "download devolve o mesmo conteúdo"
curl -s $J -XPOST $B/api/users -d '{"email":"p@a.com","senha":"professor1","role":"professor"}' >/dev/null
curl -s -c /tmp/p2 -XPOST $B/api/login -d '{"email":"p@a.com","senha":"professor1"}' >/dev/null
ok $(curl -s -o /dev/null -w %{http_code} -b /tmp/p2 $B/api/downloads/1/file) 403 "professor não baixa"
ok $(curl -s -o /dev/null -w %{http_code} -b /tmp/p2 $B/api/downloads) 403 "professor não lista"
echo -n "CSV: "; curl -s $J "$B/api/relatorio?formato=csv" | head -c 60 | tr '\n' '|'; echo
kill $P
