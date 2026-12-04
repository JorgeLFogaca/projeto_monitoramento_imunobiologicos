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

// Armazenamento e controle dos alertas
const alertasEnviados = {};
const statusSensores = {};
const locaisSensores = {};

mqttClient.on('message', async (topic, message, packet) => {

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

    // =========================================
    // ALERTAS DE DESCONEXÃO
    // =========================================

    if (tipoDado === 'status') {

        const statusAtual = msgStr.trim().toUpperCase();
        const statusAnterior = statusSensores[sensorId];

        if (statusAtual !== 'ONLINE' &&
            statusAtual !== 'OFFLINE') {
            return;
        }

        // Atualiza o estado do sensor
        statusSensores[sensorId] = statusAtual;

        // Ignora notificações de mensagens retidas
        // recebidas ao se inscrever no broker
        if (packet.retain) return;

        // Envia somente na transição ONLINE → OFFLINE
        if (statusAnterior === 'ONLINE' &&
            statusAtual === 'OFFLINE') {

            try {

                await sendAlertEmail(
                    '🚨 ALERTA DE SENSOR OFFLINE',
                    `
Local: ${locaisSensores[sensorId] || 'Local não identificado'}
Status: OFFLINE
Data: ${payload.data}
Horário: ${payload.horario}

Possível interrupção de energia elétrica ou falha de comunicação com o dispositivo.
                    `
                );

            } catch (erro) {

                console.error(
                    'Erro ao enviar alerta offline:', erro
                );

            }
        }

        return;
    }

    // =========================================
    // ALERTAS DE TEMPERATURA
    // =========================================

    if (tipoDado !== 'temp') return;

    let payloadJson;

    try {

        payloadJson = JSON.parse(msgStr);

    } catch {

        console.error('JSON inválido:', msgStr);
        return;

    }

    // Armazena o local associado ao sensor
    if (payloadJson?.local) {

        locaisSensores[sensorId] = payloadJson.local;

    }

    // Verifica se existe um alerta de temperatura
    if (payloadJson?.alerta &&
        payloadJson.alerta !== 'NORMAL') {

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

                alertasEnviados[sensorId] = false;

                console.error(
                    'Erro ao enviar e-mail:', erro
                );

            }
        }

    } else if (payloadJson?.alerta === 'NORMAL') {

        // Permite um novo alerta após a normalização
        alertasEnviados[sensorId] = false;

    }
});

// Inicialização do servidor
server.listen(3000, '0.0.0.0', () => {
    console.log('🌐 Servidor rodando em http://localhost:3000');
});