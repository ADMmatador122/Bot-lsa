const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, generateForwardMessageContent, prepareWAMessageMedia, generateWAMessageFromContent, generateMessageID, downloadContentFromMessage, makeInMemoryStore, jidDecode, proto } = require("@whiskeysockets/baileys");
const pino = require("pino");
const { Boom } = require("@hapi/boom");
const qrcode = require("qrcode-terminal");
const ytdl = require("ytdl-core");
const axios = require("axios");
const fs = require("fs");
const { exec } = require("child_process");
const path = require("path");

const store = makeInMemoryStore({ logger: pino().child({ level: "silent", stream: "store" }) });

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState("auth_info_baileys");
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`using Baileys v${version.join(".")}`);

    const sock = makeWASocket({
        version,
        logger: pino({ level: "silent" }),
        printQRInTerminal: true,
        auth: state,
        browser: ["Termux Bot", "Chrome", "1.0.0"]
    });

    store.bind(sock.ev);

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            qrcode.generate(qr, { small: true });
        }
        if (connection === "close") {
            let reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
            if (reason === DisconnectReason.badAuthToken) {
                console.log("Bad Session File, Please Delete Session and Scan Again");
                startBot();
            } else if (reason === DisconnectReason.connectionClosed) {
                console.log("Connection closed, reconnecting....");
                startBot();
            } else if (reason === DisconnectReason.connectionLost) {
                console.log("Connection Lost from Server, reconnecting...");
                startBot();
            } else if (reason === DisconnectReason.connectionReplaced) {
                console.log("Connection Replaced, Another New Session Opened, Please Close Current Session First");
                startBot();
            } else if (reason === DisconnectReason.loggedOut) {
                console.log("Device Logged Out, Please Delete Session and Scan Again.");
                startBot();
            } else if (reason === DisconnectReason.restartRequired) {
                console.log("Restart Required, Restarting...");
                startBot();
            } else if (reason === DisconnectReason.timedOut) {
                console.log("Connection TimedOut, Reconnecting...");
                startBot();
            } else {
                sock.end(`Unknown DisconnectReason: ${reason}|${lastDisconnect.error}`);
            }
        } else if (connection === "open") {
            console.log("opened connection");
        }
    });

    sock.ev.on("messages.upsert", async (chatUpdate) => {
        const mek = chatUpdate.messages[0];
        if (!mek.message) return;
        if (mek.key && mek.key.remoteJid === "status@broadcast") return;
        if (mek.key.fromMe) return;

        const type = Object.keys(mek.message)[0];
        const body = (type === "conversation" && mek.message.conversation) ? mek.message.conversation : (type === "imageMessage" && mek.message.imageMessage.caption) ? mek.message.imageMessage.caption : (type === "videoMessage" && mek.message.videoMessage.caption) ? mek.message.videoMessage.caption : (type === "extendedTextMessage" && mek.message.extendedTextMessage.text) ? mek.message.extendedTextMessage.text : "";

        const from = mek.key.remoteJid;
        const isGroup = from.endsWith("@g.us");
        const sender = isGroup ? (mek.key.participant ? mek.key.participant : mek.participant) : mek.key.remoteJid;

        const command = body.startsWith("!") ? body.slice(1).split(" ")[0].toLowerCase() : "";
        const args = body.split(" ").slice(1);
        const query = args.join(" ");

        console.log(`Received message from ${sender}: ${body}`);

        switch (command) {
            case "ping":
                await sock.sendMessage(from, { text: "Pong!" });
                break;

            case "tiktok":
                if (args.length === 0) {
                    await sock.sendMessage(from, { text: "Por favor, forneça um link do TikTok. Ex: !tiktok <link>" });
                    return;
                }
                const tiktokUrl = args[0];
                try {
                    await sock.sendMessage(from, { text: "Baixando vídeo do TikTok..." });
                    const response = await axios.get(`https://api.douyin.wtf/api?url=${tiktokUrl}`);
                    const videoUrl = response.data.nwm_video_url; 

                    if (videoUrl) {
                        const videoBuffer = await axios.get(videoUrl, { responseType: "arraybuffer" });
                        const fileName = `tiktok_${Date.now()}.mp4`;
                        fs.writeFileSync(fileName, videoBuffer.data);
                        await sock.sendMessage(from, { video: { url: fileName }, caption: "Aqui está seu vídeo do TikTok sem marca d\"água!" });
                        fs.unlinkSync(fileName); 
                    } else {
                        await sock.sendMessage(from, { text: "Não foi possível baixar o vídeo do TikTok. Verifique o link." });
                    }
                } catch (error) {
                    console.error("Erro ao baixar TikTok:", error);
                    await sock.sendMessage(from, { text: "Ocorreu um erro ao baixar o vídeo do TikTok." });
                }
                break;

            case "musica":
                if (!query) {
                    await sock.sendMessage(from, { text: "Por favor, forneça o nome da música ou artista. Ex: !musica <nome da musica>" });
                    return;
                }
                try {
                    await sock.sendMessage(from, { text: `Buscando música: ${query}...` });
                    // Using TheAudioDB to search for tracks
                    const searchResponse = await axios.get(`https://www.theaudiodb.com/api/v1/json/2/searchtrack.php?s=${encodeURIComponent(query)}`);
                    const tracks = searchResponse.data.track;

                    if (tracks && tracks.length > 0) {
                        const track = tracks[0]; // Get the first result
                        let message = `*Música Encontrada:*
`;
                        message += `Título: ${track.strTrack}\n`;
                        message += `Artista: ${track.strArtist}\n`;
                        message += `Álbum: ${track.strAlbum}\n`;
                        if (track.strMusicBrainzID) {
                            message += `Link MusicBrainz: https://musicbrainz.org/track/${track.strMusicBrainzID}\n`;
                        }


                        await sock.sendMessage(from, { text: message });
                    } else {
                        await sock.sendMessage(from, { text: "Nenhuma música encontrada com esse nome." });
                    }
                } catch (error) {
                    console.error("Erro ao buscar música:", error);
                    await sock.sendMessage(from, { text: "Ocorreu um erro ao buscar a música." });
                }
                break;

            case 'ban':
                if (!isGroup) {
                    await sock.sendMessage(from, { text: 'Este comando só pode ser usado em grupos.' });
                    return;
                }
                if (!mek.key.participant) {
                    await sock.sendMessage(from, { text: 'Não foi possível determinar o remetente da mensagem.' });
                    return;
                }
                // Check if the bot is admin and has ban permissions
                // This requires fetching group metadata and checking participant roles, which is more complex.
                // For simplicity, we'll assume admin rights for now.
                if (args.length === 0 && !mek.message.extendedTextMessage) {
                    await sock.sendMessage(from, { text: 'Marque o membro que deseja banir ou responda à mensagem dele com !ban.' });
                    return;
                }
                let usersToBan = [];
                if (mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo && mek.message.extendedTextMessage.contextInfo.participant) {
                    usersToBan.push(mek.message.extendedTextMessage.contextInfo.participant);
                } else if (mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo && mek.message.extendedTextMessage.contextInfo.mentionedJid) {
                    usersToBan = mek.message.extendedTextMessage.contextInfo.mentionedJid;
                } else if (args.length > 0) {
                    // Handle mentions in the message body
                    const mentioned = mek.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                    usersToBan = mentioned.filter(jid => jid.endsWith('@s.whatsapp.net'));
                }

                if (usersToBan.length === 0) {
                    await sock.sendMessage(from, { text: 'Nenhum membro para banir foi especificado.' });
                    return;
                }

                try {
                    await sock.groupParticipantsUpdate(from, usersToBan, 'remove');
                    await sock.sendMessage(from, { text: 'Membro(s) banido(s) com sucesso.' });
                } catch (error) {
                    console.error('Erro ao banir membro:', error);
                    await sock.sendMessage(from, { text: 'Ocorreu um erro ao banir o membro. Certifique-se de que o bot é administrador do grupo e tem permissão para banir.' });
                }
                break;

            case 'promote':
            case 'demote':
                if (!isGroup) {
                    await sock.sendMessage(from, { text: 'Este comando só pode ser usado em grupos.' });
                    return;
                }
                if (!mek.key.participant) {
                    await sock.sendMessage(from, { text: 'Não foi possível determinar o remetente da mensagem.' });
                    return;
                }
                // Check if the bot is admin and has promote/demote permissions
                if (args.length === 0 && !mek.message.extendedTextMessage) {
                    await sock.sendMessage(from, { text: `Marque o membro que deseja ${command} ou responda à mensagem dele com !${command}.` });
                    return;
                }
                let usersToModify = [];
                if (mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo && mek.message.extendedTextMessage.contextInfo.participant) {
                    usersToModify.push(mek.message.extendedTextMessage.contextInfo.participant);
                } else if (mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo && mek.message.extendedTextMessage.contextInfo.mentionedJid) {
                    usersToModify = mek.message.extendedTextMessage.contextInfo.mentionedJid;
                } else if (args.length > 0) {
                    const mentioned = mek.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
                    usersToModify = mentioned.filter(jid => jid.endsWith('@s.whatsapp.net'));
                }

                if (usersToModify.length === 0) {
                    await sock.sendMessage(from, { text: `Nenhum membro para ${command} foi especificado.` });
                    return;
                }

                try {
                    await sock.groupParticipantsUpdate(from, usersToModify, command);
                    await sock.sendMessage(from, { text: `Membro(s) ${command === 'promote' ? 'promovido(s)' : 'rebaixado(s)'} com sucesso.` });
                } catch (error) {
                    console.error(`Erro ao ${command} membro:`, error);
                    await sock.sendMessage(from, { text: `Ocorreu um erro ao ${command} o membro. Certifique-se de que o bot é administrador do grupo e tem permissão para ${command}.` });
                }
                break;

            case 'linkgrupo':
                if (!isGroup) {
                    await sock.sendMessage(from, { text: 'Este comando só pode ser usado em grupos.' });
                    return;
                }
                try {
                    const code = await sock.groupInviteCode(from);
                    await sock.sendMessage(from, { text: `Link do grupo: https://chat.whatsapp.com/${code}` });
                } catch (error) {
                    console.error('Erro ao obter link do grupo:', error);
                    await sock.sendMessage(from, { text: 'Ocorreu um erro ao obter o link do grupo. Certifique-se de que o bot é administrador do grupo.' });
                }
                break;

            case 'fechargrupo':
            case 'abrirgrupo':
                if (!isGroup) {
                    await sock.sendMessage(from, { text: 'Este comando só pode ser usado em grupos.' });
                    return;
                }
                // Check if the bot is admin
                try {
                    await sock.groupSettingUpdate(from, command === 'fechargrupo' ? 'announcement' : 'not_announcement');
                    await sock.sendMessage(from, { text: `Grupo ${command === 'fechargrupo' ? 'fechado' : 'aberto'} com sucesso.` });
                } catch (error) {
                    console.error(`Erro ao ${command} o grupo:`, error);
                    await sock.sendMessage(from, { text: `Ocorreu um erro ao ${command} o grupo. Certifique-se de que o bot é administrador do grupo.` });
                }
                break;

            case 'ytmp4':
                if (args.length === 0) {
                    await sock.sendMessage(from, { text: 'Por favor, forneça um link do YouTube para baixar o vídeo. Ex: !ytmp4 <link do youtube>' });
                    return;
                }
                const youtubeVideoLink = args[0];
                if (!ytdl.validateURL(youtubeVideoLink)) {
                    await sock.sendMessage(from, { text: 'Link do YouTube inválido.' });
                    return;
                }
                try {
                    await sock.sendMessage(from, { text: 'Baixando vídeo do YouTube...' });
                    const videoStream = ytdl(youtubeVideoLink, { filter: 'audioandvideo' });
                    const videoFileName = `video_${Date.now()}.mp4`;
                    videoStream.pipe(fs.createWriteStream(videoFileName));
                    videoStream.on('end', async () => {
                        await sock.sendMessage(from, { video: { url: videoFileName }, mimetype: 'video/mp4' });
                        fs.unlinkSync(videoFileName);
                    });
                } catch (error) {
                    console.error('Erro ao baixar vídeo do YouTube:', error);
                    await sock.sendMessage(from, { text: 'Ocorreu um erro ao baixar o vídeo do YouTube.' });
                }
                break;

            case 'audio':
                if (args.length === 0) {
                    await sock.sendMessage(from, { text: "Por favor, forneça um link do YouTube para baixar o áudio. Ex: !audio <link do youtube>" });
                    return;
                }
                const youtubeLink = args[0];
                if (!ytdl.validateURL(youtubeLink)) {
                    await sock.sendMessage(from, { text: "Link do YouTube inválido." });
                    return;
                }
                try {
                    await sock.sendMessage(from, { text: "Baixando áudio do YouTube..." });
                    const audioStream = ytdl(youtubeLink, { filter: 'audioonly' });
                    const audioFileName = `audio_${Date.now()}.mp3`;
                    audioStream.pipe(fs.createWriteStream(audioFileName));
                    audioStream.on('end', async () => {
                        await sock.sendMessage(from, { audio: { url: audioFileName }, mimetype: 'audio/mp4' });
                        fs.unlinkSync(audioFileName);
                    });
                } catch (error) {
                    console.error("Erro ao baixar áudio do YouTube:", error);
                    await sock.sendMessage(from, { text: "Ocorreu um erro ao baixar o áudio do YouTube." });
                }
                break;

            case 'gif':
                if (mek.message.videoMessage) {
                    await sock.sendMessage(from, { text: 'Convertendo vídeo para GIF...' });
                    const stream = await downloadContentFromMessage(mek.message.videoMessage, 'video');
                    let buffer = Buffer.from([]);
                    for await(const chunk of stream) {
                        buffer = Buffer.concat([buffer, chunk]);
                    }
                    const inputFileName = `./temp_video_input_${Date.now()}.mp4`;
                    const outputFileName = `./temp_gif_output_${Date.now()}.gif`;
                    fs.writeFileSync(inputFileName, buffer);

                    const { exec } = require('child_process');
                    exec(`ffmpeg -i ${inputFileName} -vf "fps=10,scale=320:-1:flags=lanczos" -c:v gif -f gif ${outputFileName}`, async (error, stdout, stderr) => {
                        if (error) {
                            console.error(`exec error: ${error}`);
                            await sock.sendMessage(from, { text: 'Ocorreu um erro ao converter o vídeo para GIF.' });
                            fs.unlinkSync(inputFileName);
                            return;
                        }
                        await sock.sendMessage(from, { video: { url: outputFileName }, mimetype: 'video/gif' });
                        fs.unlinkSync(inputFileName);
                        fs.unlinkSync(outputFileName);
                    });
                } else {
                    await sock.sendMessage(from, { text: 'Envie um vídeo com a legenda !gif para converter em GIF.' });
                }
                break;

            case 'sticker':
                if (mek.message.videoMessage) {
                    await sock.sendMessage(from, { text: 'Criando figurinha animada...' });
                    const stream = await downloadContentFromMessage(mek.message.videoMessage, 'video');
                    let buffer = Buffer.from([]);
                    for await(const chunk of stream) {
                        buffer = Buffer.concat([buffer, chunk]);
                    }
                    const inputFileName = `./temp_animated_sticker_input_${Date.now()}.mp4`;
                    const outputFileName = `./temp_animated_sticker_output_${Date.now()}.webp`;
                    fs.writeFileSync(inputFileName, buffer);

                    const { exec } = require("child_process");
                    exec(`ffmpeg -i ${inputFileName} -vf scale=512:512,fps=10 -vframes 100 -loop 0 -c:v libwebp -lossless 1 -compression_level 6 -q:v 75 -an -vsync 0 -s 512x512 -preset default -f webp ${outputFileName}`, async (error, stdout, stderr) => {
                        if (error) {
                            console.error(`exec error: ${error}`);
                            await sock.sendMessage(from, { text: "Ocorreu um erro ao converter o vídeo para figurinha animada." });
                            fs.unlinkSync(inputFileName);
                            return;
                        }
                        await sock.sendMessage(from, { sticker: { url: outputFileName } });
                        fs.unlinkSync(inputFileName);
                        fs.unlinkSync(outputFileName);
                    });
                } else 
                if (mek.message.imageMessage) {
                    await sock.sendMessage(from, { text: 'Criando figurinha...' });
                    const stream = await downloadContentFromMessage(mek.message.imageMessage, 'image');
                    let buffer = Buffer.from([]);
                    for await(const chunk of stream) {
                        buffer = Buffer.concat([buffer, chunk]);
                    }
                    const fileName = `./temp_static_sticker_${Date.now()}.webp`;
                    fs.writeFileSync(fileName, buffer);
                    await sock.sendMessage(from, { sticker: { url: fileName } });
                    fs.unlinkSync(fileName);
                } else {
                    await sock.sendMessage(from, { text: 'Envie uma imagem com a legenda !sticker para criar uma figurinha.' });
                }
                break;

            case 'help':
                const helpMessage = `*Comandos Disponíveis:*

!ping - Verifica se o bot está online.
!tiktok <link> - Baixa vídeo do TikTok sem marca d'água.
!musica <nome da musica> - Busca informações sobre uma música.
!audio <link do youtube> - Baixa o áudio de um vídeo do YouTube.
!ytmp4 <link do youtube> - Baixa o vídeo do YouTube.
!sticker - Cria figurinha a partir de imagem ou vídeo (responda a uma mídia ou envie com a legenda).
!gif - Converte vídeo para GIF (responda a um vídeo ou envie com a legenda).

*Comandos de Administração de Grupo:*
!ban <@membro> - Bane um membro do grupo.
!promote <@membro> - Promove um membro a administrador.
!demote <@membro> - Rebaixa um administrador a membro.
!linkgrupo - Obtém o link de convite do grupo.
!fechargrupo - Fecha o grupo (apenas administradores podem enviar mensagens).
!abrirgrupo - Abre o grupo (todos podem enviar mensagens).

_Mais comandos em breve!_`;
                await sock.sendMessage(from, { text: helpMessage });
                break;

            default:
                await sock.sendMessage(from, { text: 'Comando desconhecido. Digite !help para ver os comandos disponíveis.' });
                break;
        }
    });
}

startBot();
