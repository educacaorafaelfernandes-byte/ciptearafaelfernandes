#!/bin/sh
# Copia o site para /tmp/webtest com os scripts empacotados (para o teste no jsdom).
rm -rf /tmp/webtest/* && cp -r /home/user/ciptea-oficial/docs/* /tmp/webtest/ && cd /tmp/webtest || exit 1
for a in familia painel verificar; do /tmp/fb/node_modules/.bin/esbuild js/app-$a.js --bundle --format=iife --outfile=js/b-$a.js --log-level=error; sed -i "s#<script type=\"module\" src=\"js/app-$a.js\"></script>#<script src=\"js/b-$a.js\"></script>#" *.html; done
