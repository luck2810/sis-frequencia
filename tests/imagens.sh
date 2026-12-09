#!/bin/bash
export DB=/tmp/i.db PORT=3113; rm -f $DB; node server.js criar-admin a@a.com senha1234 >/dev/null
node server.js >/dev/null 2>&1 & P=$!; sleep 1; B=localhost:3113; ok(){ [ "$1" = "$2" ] && echo "OK  $3" || echo "FALHA $3 (obteve $1)"; }
PNG=iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==
curl -s -c /tmp/c3 -XPOST $B/api/login -d '{"email":"a@a.com","senha":"senha1234"}' >/dev/null
J="-b /tmp/c3 -H Content-Type:application/json"
ok $(curl -s -o /dev/null -w %{http_code} -XPOST $B/api/imagens -d '{}') 401 "visitante não envia imagem"
ok $(curl -s -o /dev/null -w %{http_code} $J -XPOST $B/api/imagens -d "{\"nome\":\"l.png\",\"mime\":\"image/png\",\"conteudo\":\"$PNG\"}") 200 "admin envia PNG"
ok $(curl -s -o /dev/null -w %{http_code} $J -XPOST $B/api/imagens -d '{"nome":"x.svg","mime":"image/svg+xml","conteudo":"PHN2Zz48L3N2Zz4="}') 400 "SVG recusado"
ok "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' $B/media/1)" "200 image/png" "imagem pública servida com tipo correto"
curl -s $J -XPOST $B/api/users -d '{"email":"p@a.com","senha":"professor1","role":"professor"}' >/dev/null
curl -s -c /tmp/p3 -XPOST $B/api/login -d '{"email":"p@a.com","senha":"professor1"}' >/dev/null
ok $(curl -s -o /dev/null -w %{http_code} -b /tmp/p3 -H Content-Type:application/json -XPOST $B/api/imagens -d "{\"nome\":\"l.png\",\"mime\":\"image/png\",\"conteudo\":\"$PNG\"}") 403 "professor não envia imagem"
curl -s $J -XPUT $B/api/site/geral/draft -d '{"logo":"SIS","logo_img":"/media/1","nav_home":"Home","nav_turmas":"Turmas","nav_quem":"Quem","nav_contato":"Contato","rodape":"r"}' >/dev/null; curl -s $J -XPOST $B/api/site/geral/publish >/dev/null
echo -n "logo publicado: "; curl -s $B/api/public/site/geral | grep -o '"logo_img":"[^"]*"'
kill $P
