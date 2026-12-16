const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const pino = require('pino');
const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, Browsers, DisconnectReason } = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.static(__dirname));

const SESS_ROOT = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESS_ROOT)) fs.mkdirSync(SESS_ROOT, { recursive: true });

async function startBotSession(cleanNum, fresh = false) {
  const dir = path.join(SESS_ROOT, cleanNum);
  if (fresh && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(dir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: Browsers.macOS('Desktop'),
    auth: state,
    syncFullHistory: false,
    markOnlineOnConnect: true
  });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      try {
        await sock.sendMessage(sock.user.id, {
          text: `🛡️ *SABBIR X PAPON CYBER BOT CONNECTED!*\n✅ Your WhatsApp is now linked 24/7.\n👑 Support: +601173789004`
        });
      } catch (e) {}
    } else if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(() => startBotSession(cleanNum, false), 2000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages?.[0];
    if (!m?.message || m.key.fromMe) return;
    const txt = (m.message.conversation || m.message.extendedTextMessage?.text || '').trim().toLowerCase();
    if (txt === '.ping') await sock.sendMessage(m.key.remoteJid, { text: '⚡ *SABBIR X PAPON:* Online 24/7!' }, { quoted: m });
    if (txt === '.menu') await sock.sendMessage(m.key.remoteJid, { text: '◢◤⚡ *SABBIR X PAPON BOT* ⚡◥◣\n• .ping\n• .menu\n• .owner (+601173789004)' }, { quoted: m });
  });

  return sock;
}

app.get('/api/pair', async (req, res) => {
  const num = String(req.query.number || '').replace(/[^0-9]/g, '');
  if (num.length < 10 || num.length > 15) {
    return res.status(400).json({ error: 'Enter valid number with country code (e.g. 88017XXXXXXXX)' });
  }
  try {
    const sock = await startBotSession(num, true);
    await new Promise(r => setTimeout(r, 3000));
    const code = await sock.requestPairingCode(num);
    res.json({ code: code?.match(/.{1,4}/g)?.join('-') || code });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Pairing failed, retry after 1 minute' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Cyber Pairing Engine active on port ' + PORT));
