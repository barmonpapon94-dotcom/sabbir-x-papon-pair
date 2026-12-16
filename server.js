const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const pino = require('pino');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers,
  DisconnectReason
} = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.static(__dirname));

const SESS_ROOT = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESS_ROOT)) fs.mkdirSync(SESS_ROOT, { recursive: true });

const activeSockets = new Map();
const powerOffSet = new Set();

function normalizePhone(raw) {
  let n = String(raw || '').replace(/[^0-9]/g, '');
  if (n.startsWith('01') && n.length === 11) n = '88' + n;
  if (n.startsWith('8800')) n = '880' + n.slice(4);
  if (n.startsWith('600')) n = '60' + n.slice(3);
  return n;
}

function getMenuText() {
  return `◢◤⚡ 𝐒𝐀𝐁𝐁𝐈𝐑 𝐗 𝐏𝐀𝐏𝐎𝐍 ⚡◥◣
◈ 𝐎𝐰𝐧𝐞𝐫 : 𝐏𝐀𝐏𝐎𝐍 𝐗 𝐒𝐀𝐁𝐁𝐈𝐑
◈ 𝐁𝐎𝐓    : 𝟐𝟒/𝟕 𝐂𝐋𝐎𝐔𝐃 𝐏𝐔𝐁𝐋!𝐂
┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄

❖ ━━ 🤖 𝐌𝐀𝐈𝐍 & 𝐒𝐘𝐒𝐓𝐄𝐌 ━━ ❖
➤ *.menu* — Cloud Dashboard & Commands
➤ *.allmenu* — Full Detailed Banglish Guide
➤ *.ping* — Check 24/7 Cloud Bot Speed
➤ *.off / .on* — Lock/Unlock your device bot

❖ ━━ 🕌 𝐈𝐒𝐋𝐀𝐌𝐈𝐂 & 🕉️ 𝐒𝐀𝐍𝐀𝐓𝐀𝐍𝐈 ━━ ❖
➤ *.namaz* — Today's Dhaka 5 Waqt Prayer Time
➤ *.hadith* — Sahih Bukhari Hadith
➤ *.gita* — Srimad Bhagavad Gita Shloka
➤ *.mantra* — Gayatri & Mahamrityunjaya Mantra
➤ *.krishna* — Bhagavan Sri Krishna Bani

❖ ━━ 🔥 𝐅𝐑𝐄𝐄 𝐅𝐈𝐑𝐄 & ✨ 𝐅𝐔𝐍 ━━ ❖
➤ *.ffsensi* — Pro One-Tap Headshot Sensitivity
➤ *.ffname [name]* — Stylish FF ID Name
➤ *.impress chokh* — Romantic Chokh Impress Lines
➤ *.joke / .quote* — Fun Jokes & Quotes

┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
> *© POWERED BY ☣️SABBIR X PAPON☣️*`;
}

async function startBotSession(cleanNum, fresh = false) {
  const dir = path.join(SESS_ROOT, cleanNum);
  if (fresh && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(dir);
  const { version } = await fetchLatestBaileysVersion();
  const logger = pino({ level: 'silent' });

  const sock = makeWASocket({
    version,
    logger,
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger)
    },
    syncFullHistory: false,
    markOnlineOnConnect: true,
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 25000
  });

  activeSockets.set(cleanNum, sock);
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      try {
        await sock.sendMessage(sock.user.id, {
          text: `🛡️ *SABBIR X PAPON 24/7 CLOUD BOT ACTIVE!*\n✅ Termux charai apnar bot ekhon Cloud-e 24/7 on ache.\n📌 Type *.menu* or *.ping* to test!\n👑 Support: +601173789004`
        });
      } catch (e) {}
    } else if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(() => startBotSession(cleanNum, false), 2000);
      } else {
        activeSockets.delete(cleanNum);
        if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of (messages || [])) {
      if (!m?.message) continue;
      const from = m.key.remoteJid;
      const raw = (
        m.message.conversation ||
        m.message.extendedTextMessage?.text ||
        m.message.imageMessage?.caption ||
        m.message.videoMessage?.caption ||
        ''
      ).trim();
      if (!raw) continue;

      // . menu বা .menu উভয়ই ধরবে
      const clean = raw.replace(/^\.\s+/, '.');
      if (!clean.startsWith('.')) continue;

      const parts = clean.slice(1).trim().split(/\s+/);
      const cmd = (parts[0] || '').toLowerCase();
      const args = parts.slice(1).join(' ');

      if (cmd === 'off') {
        powerOffSet.add(cleanNum);
        await sock.sendMessage(from, { text: '🔴 *BOT OFF:* Ei device-er bot bondho kora hoyeche. Chalu korte *.on* likhun.' }, { quoted: m });
        continue;
      }
      if (cmd === 'on') {
        powerOffSet.delete(cleanNum);
        await sock.sendMessage(from, { text: '🟢 *BOT ON:* Ei device-er bot abar 24/7 chalu hoyeche!' }, { quoted: m });
        continue;
      }
      if (powerOffSet.has(cleanNum)) continue;

      const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });

      if (cmd === 'ping') {
        await reply('⚡ *SABBIR X PAPON 24/7 CLOUD:* Active & Ultra Fast!');
      } else if (cmd === 'menu' || cmd === 'help' || cmd === 'allmenu' || cmd === 'fullmenu') {
        await reply(getMenuText());
      } else if (cmd === 'owner') {
        await reply('👑 *OWNER:* PAPON X SABBIR\n📱 *Support:* +601173789004');
      } else if (cmd === 'namaz') {
        await reply('🕌 *Dhaka 5 Waqt Namaz:*\n🌅 Fajr: 05:15 AM\n☀️ Dhuhr: 11:55 AM\n🌤️ Asr: 03:38 PM\n🌇 Maghrib: 05:15 PM\n🌙 Isha: 06:33 PM');
      } else if (cmd === 'hadith') {
        await reply('🕌 *Sahih Bukhari:*\n"Tomader moddhe sorbottam sei bekti, jar choritro sobcheye sundor."');
      } else if (cmd === 'gita') {
        await reply('🕉️ *Srimad Bhagavad Gita (2.47):*\n"Karmanyevadhikaraste Ma Phaleshu Kadachana"\n✨ *Ortho:* Kebol kaj korar opor tomar odhikar ache, foler opor noy.');
      } else if (cmd === 'mantra') {
        await reply('🕉️ *Gayatri Mantra:*\n"Om Bhur Bhuvah Svah Tat Savitur Varenyam Bhargo Devasya Dhimahi Dhiyo Yo Nah Prachodayat."');
      } else if (cmd === 'krishna') {
        await reply('🦚 *Sri Krishna Bani:*\n"Poriborton-i songsarer niyom. Shanto mone nijer kortobyo palon kore jao."');
      } else if (cmd === 'ffsensi') {
        await reply('🔥 *Free Fire One-Tap Sensi:*\n• General: 195 | Red Dot: 188 | 2x: 175 | 4x: 168 | Fire Button: 44%');
      } else if (cmd === 'ffname') {
        const n = args || 'PAPON FF';
        await reply(`✨ *FF Stylish Names:*\n1. ꧁༒☬${n}☬༒꧂\n2. 亗『${n}』亗\n3. ☠️ 么 ${n} 么 ☠️`);
      } else if (cmd === 'impress') {
        await reply('👀✨ *"Tomar chokher dike takale puro prithibi-ta theme jay..."* 💖');
      } else if (cmd === 'joke') {
        await reply('😂 *Joke:* Teacher: Prithibi gol keno? Student: Charkona hole konay giye manush pore jeto!');
      } else if (cmd === 'quote') {
        await reply('✨ *"Dhoirjo emon ekti gach, jar sara gaye kata kintu fol onek mishti."*');
      }
    }
  });

  return sock;
}

// সার্ভার রিস্টার্ট হলে সেভ থাকা সেশনগুলো অটো চালু করা
try {
  for (const dir of fs.readdirSync(SESS_ROOT)) {
    if (fs.existsSync(path.join(SESS_ROOT, dir, 'creds.json'))) {
      startBotSession(dir, false).catch(() => {});
    }
  }
} catch (e) {}

app.get('/health', (req, res) => res.send('OK'));

app.get('/api/pair', async (req, res) => {
  const num = normalizePhone(req.query.number);
  if (num.length < 10 || num.length > 15) {
    return res.status(400).json({ error: 'Invalid number! Use country code (e.g. 88017XXXXXXXX)' });
  }
  try {
    const sock = await startBotSession(num, true);
    await new Promise(r => setTimeout(r, 3500));
    const code = await sock.requestPairingCode(num);
    res.json({ code: code?.match(/.{1,4}/g)?.join('-') || code });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server busy, wait 1 minute and retry.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Cyber 24/7 Bot & Pairing Engine active on port ' + PORT));
