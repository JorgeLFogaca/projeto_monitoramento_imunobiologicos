Sistema de Monitoramento de Câmaras Frias de Imunobiológicos
Protótipo IoT desenvolvido para monitoramento remoto de temperatura e conectividade de dispositivos, com painel web em tempo real e notificações por e-mail.
1. Pré-requisitos
- Node.js (versão LTS): https://nodejs.org/pt-br/download
- NPM: instalado juntamente com o Node.js.
- Conexão com a internet: necessária para acesso ao broker MQTT e ao serviço de e-mail.
- Conta Gmail: necessária para o envio de notificações, com verificação em duas etapas e senha de aplicativo, quando disponível.
- Wokwi (opcional): simulação do ESP32 e do DHT22, utilizando o circuito e o firmware do projeto. https://wokwi.com/
- Cloudflared (opcional): acesso remoto ao painel via Cloudflare Tunnel. https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
- Git (opcional): caso o projeto seja obtido pelo GitHub. https://git-scm.com/
Não é necessário instalar um banco de dados nem um broker MQTT local para executar a versão atual.
2. Instalação das dependências
Abra o Prompt de Comando (CMD) na pasta raiz do projeto, onde estão server.js e package.json. Se necessário, ajuste o caminho abaixo:
cd /d C:\projeto_monitoramento_imunobiologicos
Verifique a instalação do Node.js e do NPM:
node -v
npm -v
Instale as dependências registradas no package-lock.json:
npm ci
Caso o arquivo package-lock.json não esteja disponível, utilize npm install.
