require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mqtt = require('mqtt');

const { sendAlertEmail } = require('./mailer');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const brokerUrl = 'ws://broker.hivemq.com:8000/mqtt';

const mqttClient = mqtt.connect(brokerUrl, {
    clientId: 'monitor_web_' + Math.random().toString(16).substring(2, 8),
    connectTimeout: 30000,
    keepalive: 60,
});

const TOPICO_GERAL = 'projeto_iot/cidade/#';

mqttClient.on('connect', () => {
    console.log('✅ Conectado ao broker MQTT');

    mqttClient.subscribe(TOPICO_GERAL, (erro, granted) => {
        if (erro) {
            console.error('Erro na inscrição:', erro);
        } else {
            console.log('Inscrição realizada:', granted);
        }
    });
});

const alertasEnviados = {};

mqttClient.on('message', async (topic, message) => {

    const msgStr = message.toString();

    console.log('Tópico recebido:', topic);
    console.log('Mensagem recebida:', msgStr);

    const partes = topic.split('/');

    const sensorId = partes[2];
    const tipoDado = partes[3];

    if (!sensorId || !tipoDado) return;

    const agora = new Date();

    const payload = {
        sensorId,
        tipoDado,
        mensagem: msgStr,
        horario: agora.toLocaleTimeString('pt-BR'),
        data: agora.toLocaleDateString('pt-BR')
    };

    // Atualiza o painel imediatamente
    io.emit('mqttData', payload);

    // Processa somente mensagens de temperatura
    if (tipoDado !== 'temp') return;

    let payloadJson;

    try {
        payloadJson = JSON.parse(msgStr);
    } catch {
        console.error('JSON inválido:', msgStr);
        return;
    }

    // Verifica se existe um alerta
    if (payloadJson?.alerta && payloadJson.alerta !== 'NORMAL') {

        // Evita o envio repetitivo de e-mails
        if (!alertasEnviados[sensorId]) {

            alertasEnviados[sensorId] = true;

            try {
                await sendAlertEmail(
                    '🚨 ALERTA DE TEMPERATURA',
                    `
Local: ${payloadJson.local}
Temperatura: ${payloadJson.temp}°C
Alerta: ${payloadJson.alerta}
Data: ${payload.data}
Horário: ${payload.horario}
                    `
                );

            } catch (erro) {
                console.error('Erro ao enviar e-mail:', erro);
            }
        }

    } else if (payloadJson?.alerta === 'NORMAL') {

        // Permite um novo alerta quando a temperatura normalizar
        alertasEnviados[sensorId] = false;
    }
});

server.listen(3000, '0.0.0.0', () => {
    console.log('🌐 Servidor rodando em http://localhost:3000');
});