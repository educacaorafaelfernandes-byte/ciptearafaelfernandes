#!/bin/sh
# Roda o teste das telas contra os emuladores (auth em 9099, firestore em 8080).
cd /home/user/ciptea-oficial
for f in /home/user/ciptea-oficial/docs/*.html /home/user/ciptea-oficial/docs/css /home/user/ciptea-oficial/docs/img; do cp -r "$f" /tmp/webnode/; done
find docs/js -maxdepth 1 -name "*.js" -exec cp {} /tmp/webnode/js/ \;
curl -s -X DELETE "http://127.0.0.1:8080/emulator/v1/projects/demo-ciptea/databases/(default)/documents" >/dev/null
curl -s -X DELETE "http://127.0.0.1:9099/emulator/v1/projects/demo-ciptea/accounts" >/dev/null
R=test/roteiros
node test/pagina.mjs "index.html?emulador" $PWD/$R/1-familia.mjs
node test/pagina.mjs "painel.html?emulador" $PWD/$R/2-atendente.mjs
node test/pagina.mjs "index.html?emulador" $PWD/$R/3-familia-corrige.mjs
node test/pagina.mjs "painel.html?emulador" $PWD/$R/4-atendente-confere.mjs
OUT=$(node test/pagina.mjs "painel.html?emulador" $PWD/$R/5-dirigente.mjs); echo "$OUT"
TOK=$(echo "$OUT" | grep RESULTADO | sed 's/.*"token":"\([0-9A-Z]*\)".*/\1/')
node test/pagina.mjs "verificar.html?c=$TOK&emulador" $PWD/$R/6-verificar.mjs
node test/pagina.mjs "index.html?emulador" $PWD/$R/7-familia-carteira.mjs
