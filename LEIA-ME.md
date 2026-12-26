# CIPTEA Rafael Fernandes

Sistema da Secretaria Municipal de Saúde de Rafael Fernandes/RN para pedir, analisar, emitir e verificar a Carteira de Identificação da Pessoa com Transtorno do Espectro Autista (Lei nº 12.764/2012, art. 3º-A).

## Páginas

- `index.html`: a família cria a conta, faz o pedido em 5 etapas, acompanha e baixa a carteira.
- `painel.html`: área da equipe (atendente, analista técnico, dirigente, encarregado de dados).
- `verificar.html`: página pública que o QR Code abre. Mostra só foto, nome abreviado, número, situação e validade.

## Hospedagem gratuita

- Telas: Firebase Hosting no endereço https://ciptearafaelfernandes.web.app (pasta `docs`). O endereço antigo no GitHub Pages leva automaticamente para o novo. Para publicar uma mudança: no Cloud Shell da conta do projeto, `git pull` e `firebase deploy --only hosting --project ciptea-rafael-fernandes`.
- Login e banco de dados: Firebase no plano Spark (gratuito, sem cartão). Foto e documentos ficam no próprio Firestore, em partes, porque o Cloud Storage exige o plano Blaze.

## Instalação

1. No Firebase, criar um projeto novo (sem Google Analytics). Fica no plano Spark.
2. Em Authentication, ativar o provedor E-mail/senha.
3. Em Firestore Database, criar o banco em modo de produção, local `southamerica-east1` (São Paulo).
4. Em Firestore > Regras, colar o conteúdo de `firestore.rules` e publicar.
5. Em Configurações do projeto > Seus apps, registrar um app da Web e copiar `apiKey`, `authDomain`, `projectId` e `appId` para `docs/js/config.js`.
6. Em Authentication > Configurações > Domínios autorizados, adicionar o domínio do GitHub Pages.
7. Publicar a pasta `docs` no GitHub Pages.
8. Primeiro dirigente: criar a conta em `painel.html`, confirmar o e-mail e, no console do Firestore, abrir `usuarios/<uid>` e trocar `perfil` de `pendente` para `dirigente`. A partir daí o dirigente libera os outros servidores na tela Equipe.

## Segurança

- Cada perfil só faz a sua etapa: triagem (atendente ou dirigente), análise do laudo (analista ou dirigente), emissão, renovação e cancelamento (só dirigente).
- Toda mudança de pedido grava, no mesmo lote, um registro na trilha de auditoria, que não pode ser editada nem apagada.
- O laudo só abre para o analista, o dirigente e quem enviou. A abertura pelo servidor fica registrada.
- O número da carteira sai de um contador anual, sem repetição. A renovação mantém o número e troca o código do QR, que passa a mostrar a carteira antiga como substituída.
- A verificação pública lê um código por vez e não permite listar carteiras.
- Só contas com e-mail confirmado fazem pedidos ou acessam o painel. O e-mail de confirmação vem de um endereço noreply do Firebase e pode cair no Spam: oriente servidores e famílias a procurar lá e marcar como "Não é spam".

Limites conhecidos: o plano gratuito não oferece verificação em duas etapas; o registro de leitura do laudo é feito pelo próprio painel (as regras do Firestore não registram leituras).

## Testes

Com os emuladores do Firebase rodando (Auth na porta 9099, Firestore na 8080):

- `node test/regras.test.mjs`: 48 verificações das regras de segurança.
- `sh test/e2e.sh`: 49 verificações das telas, do pedido da família até a verificação pública.

## Carteira em PDF

Com a carteira emitida, o painel (Ver carteira) e a área da família (Meus pedidos > Ver a carteira) oferecem "Baixar PDF para imprimir", com frente e verso em tamanho real numa folha A4, e "Baixar carteira digital", uma imagem para o celular. Carteiras canceladas saem marcadas como CANCELADA. Bibliotecas: html2canvas 1.4.1 e jsPDF 2.5.2 (licença MIT), em `docs/js/vendor`.
