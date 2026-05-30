# Bot de WhatsApp para Termux

Este é um bot de WhatsApp desenvolvido em Node.js para ser executado no Termux, com uma variedade de comandos úteis.

## Pré-requisitos

Antes de começar, certifique-se de ter o Termux instalado em seu dispositivo Android e os seguintes pacotes instalados no Termux:

- `nodejs`
- `npm`
- `ffmpeg`

Para instalar os pacotes necessários no Termux, execute os seguintes comandos:

```bash
pkg update && pkg upgrade
pkg install nodejs npm ffmpeg
```

## Instalação

1. **Clone o repositório (ou crie os arquivos manualmente):**

   Se você estiver clonando de um repositório Git:
   ```bash
git clone <URL_DO_SEU_REPOSITORIO>
cd <NOME_DO_SEU_REPOSITORIO>
   ```

   Se você estiver criando os arquivos manualmente, crie uma pasta `whatsapp-bot` e dentro dela crie o arquivo `index.js` e `package.json`.

2. **Navegue até o diretório do bot:**

   ```bash
cd whatsapp-bot
   ```

3. **Instale as dependências:**

   ```bash
npm install
   ```

## Como Usar

1. **Inicie o bot:**

   ```bash
node index.js
   ```

2. **Escaneie o QR Code:**

   Ao iniciar o bot pela primeira vez, um QR Code será exibido no terminal. Use seu aplicativo WhatsApp para escanear este QR Code (Vá em `WhatsApp > Aparelhos Conectados > Conectar um aparelho`).

3. **Comandos:**

   Envie os seguintes comandos para o bot no WhatsApp:

   - `!ping`: Verifica se o bot está online.
   - `!tiktok <link>`: Baixa vídeo do TikTok sem marca d'água.
   - `!musica <nome da musica>`: Busca informações sobre uma música.
   - `!audio <link do youtube>`: Baixa o áudio de um vídeo do YouTube.
   - `!ytmp4 <link do youtube>`: Baixa o vídeo do YouTube.
   - `!sticker`: Cria figurinha a partir de imagem ou vídeo (responda a uma mídia ou envie com a legenda `!sticker`).
   - `!gif`: Converte vídeo para GIF (responda a um vídeo ou envie com a legenda `!gif`).

   **Comandos de Administração de Grupo:**
   (O bot precisa ser administrador do grupo para que esses comandos funcionem)
   - `!ban <@membro>`: Bane um membro do grupo (mencione o membro ou responda à mensagem dele).
   - `!promote <@membro>`: Promove um membro a administrador.
   - `!demote <@membro>`: Rebaixa um administrador a membro.
   - `!linkgrupo`: Obtém o link de convite do grupo.
   - `!fechargrupo`: Fecha o grupo (apenas administradores podem enviar mensagens).
   - `!abrirgrupo`: Abre o grupo (todos podem enviar mensagens).

## Estrutura do Projeto

```
whatsapp-bot/
├── index.js
├── package.json
├── package-lock.json
└── auth_info_baileys/ (gerado após o primeiro login)
```

## Contribuição

Sinta-se à vontade para contribuir com novos comandos ou melhorias. Crie um fork do projeto, faça suas alterações e envie um Pull Request.

## Licença

Este projeto está licenciado sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes. (Se aplicável, crie um arquivo LICENSE no seu projeto)
