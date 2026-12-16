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
  downloadContentFromMessage,
  Browsers,
  DisconnectReason
} = require('@whiskeysockets/baileys');

const app = express();
app.use(cors());
app.use(express.static(__dirname));

const LOGO_URL = 'https://postimg.cc';
const SELF_URL = 'https://onrender.com';
const SESS_ROOT = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESS_ROOT)) fs.mkdirSync(SESS_ROOT, { recursive: true });

const powerOffSet = new Set();
const secretVault = new Map();
const psychoTimers = new Map();

// Render Env থেকে পার্মানেন্ট সেশন রিস্টোর করা (যাতে রিস্টার্ট হলেও বট অফ না হয়)
if (process.env.PERMANENT_SESSION_JSON && process.env.PERMANENT_NUMBER) {
  try {
    const pDir = path.join(SESS_ROOT, process.env.PERMANENT_NUMBER);
    fs.mkdirSync(pDir, { recursive: true });
    const credsFile = path.join(pDir, 'creds.json');
    if (!fs.existsSync(credsFile)) {
      fs.writeFileSync(credsFile, Buffer.from(process.env.PERMANENT_SESSION_JSON, 'base64').toString('utf8'));
    }
  } catch (e) {}
}

function normalizePhone(raw) {
  let n = String(raw || '').replace(/[^0-9]/g, '');
  if (n.startsWith('01') && n.length === 11) n = '88' + n;
  if (n.startsWith('8800')) n = '880' + n.slice(4);
  if (n.startsWith('600')) n = '60' + n.slice(3);
  return n;
}

function toSmallCaps(str) {
  const normal = 'abcdefghijklmnopqrstuvwxyz';
  const small  = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';
  return str.replace(/(\.[a-z0-9_]+)|([a-z])/gi, (m, cmdPart, ch) => {
    if (cmdPart) return cmdPart;
    const idx = normal.indexOf(ch.toLowerCase());
    return idx !== -1 ? small[idx] : ch;
  });
}

function getMenuDashboard() {
  return `◢◤⚡ 𝐒𝐀𝐁𝐁𝐈𝐑 𝐗 𝐏𝐀𝐏𝐎𝐍 ⚡◥◣
╭─「 🛠️ 𝐓𝐎𝐎𝐋𝐒 𝐃𝐀𝐒𝐇𝐁𝐎𝐀𝐑𝐃 」
│ 👑 𝐎𝐰𝐧𝐞𝐫  : 𝐏𝐀𝐏𝐎𝐍 𝐗 𝐒𝐀𝐁𝐁𝐈𝐑
│ ⚡ 𝐁𝐎𝐓    : 𝟐𝟒/𝟕 𝐍𝐄𝐕𝐄𝐑 𝐒𝐋𝐄𝐄𝐏
╰───────────────────────

❖ ━━ 💎 𝐕𝐈𝐏 & 𝐄𝐗𝐂𝐋𝐔𝐒𝐈𝐕𝐄 ━━ ❖
◈ *.allmenu* — Sob command-er bistarito Banglish guide
◈ *.sessionbackup* — Permanent 24/7 session key nite
◈ *.ping* — Check 24/7 Cloud Bot Speed
◈ *.off / .on* — Lock/Unlock your device bot

❖ ━━ 🕌 𝐈𝐒𝐋𝐀𝐌𝐈𝐂 & 🕉️ 𝐒𝐀𝐍𝐀𝐓𝐀𝐍𝐈 ━━ ❖
◈ *.namaz* [city] | *.hadith* | *.ayat* | *.dua* | *.zakat*
◈ *.gita* | *.mantra* | *.krishna* | *.aarti* | *.puja*

❖ ━━ 🔥 𝐅𝐑𝐄𝐄 𝐅𝐈𝐑𝐄 & ✨ 𝐅𝐔𝐍 ━━ ❖
◈ *.ffid* | *.ffsensi* | *.ffname* | *.ffbooyah* | *.fftips*
◈ *.impress chokh* | *.angry* | *.loveanim* | *.bomb* | *.hack*
◈ *.ai* | *.tts* | *.tr* | *.vv* | *.tagall* | *.spin*

> *© POWERED BY ☣️SABBIR X PAPON☣️*`;
}

function getFullAllMenu() {
  const raw = `◢◤⚡ 𝐒𝐀𝐁𝐁𝐈𝐑 𝐗 𝐏𝐀𝐏𝐎𝐍 ⚡◥◣
◈ 𝐎𝐰𝐧𝐞𝐫 : 𝐏𝐀𝐏𝐎𝐍 𝐗 𝐒𝐀𝐁𝐁𝐈𝐑
◈ 𝐁𝐎𝐓    : 𝐏𝐔𝐁𝐋!𝐂 (𝟐𝟒/𝟕 𝐍𝐄𝐕𝐄𝐑 𝐒𝐋𝐄𝐄𝐏)
┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄

❖ ━━ 🎵 𝟏. 𝐌𝐔𝐒𝐈𝐂 & 𝐕𝐈𝐃𝐄𝐎 ━━ ❖
➤ *.ms / .song / .ly* [naam] — Gaan o lyrics search korbe.
➤ *.yt / .tt / .fb / .ig* [link] — Video link dile download dibe.

❖ ━━ 🕌 𝟐. 𝐈𝐒𝐋𝐀𝐌𝐈𝐂 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.namaz* [city] — Ajker 5 waqt namazer somoy dekhabo.
➤ *.hadith / .ayat / .dua / .zakat* — Islamic info o zakat hisab.

❖ ━━ 🕉️ 𝟑. 𝐒𝐀𝐍𝐀𝐓𝐀𝐍𝐈 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.gita / .shloka / .mantra / .krishna / .aarti / .puja* — Sanatani shloka o bani.

❖ ━━ 🔥 𝟒. 𝐅𝐑𝐄𝐄 𝐅𝐈𝐑𝐄 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.ffid* [UID] | *.ffsensi* | *.ffname* [naam] | *.ffbooyah* | *.fftips*

❖ ━━ 👻 𝟓. 𝐏𝐑𝐀𝐍𝐊, 𝐀𝐈 & 𝐕𝐈𝐏 ━━ ❖
➤ *.angry / .loveanim / .bomb / .ghost / .hack / .psycho*
➤ *.secret* 1234 | msg (*.unlock* 1234) | *.vv* | *.vv2*
➤ *.ai* [proshno] | *.tts* [lekha] | *.tr* [lekha] | *.tagall*
➤ *.impress chokh* @user | *.sessionbackup* | *.off / .on*

> *© POWERED BY ☣️SABBIR X PAPON☣️*`;
  return toSmallCaps(raw);
}

async function sendWithLogo(sock, from, caption, quoted) {
  try {
    const r = await fetch(LOGO_URL);
    const buf = Buffer.from(await r.arrayBuffer());
    await sock.sendMessage(from, { image: buf, caption }, { quoted });
  } catch (e) {
    await sock.sendMessage(from, { text: caption }, { quoted });
  }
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
    keepAliveIntervalMs: 20000
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      try {
        await sendWithLogo(sock, sock.user.id, `🛡️ *SABBIR X PAPON 24/7 BOT ACTIVE!*\n✅ Never-Sleep Mode ON.\n📌 Permanent backup key nite likhun: *.sessionbackup*`);
      } catch (e) {}
    } else if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(() => startBotSession(cleanNum, false), 2000);
      } else if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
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

      const clean = raw.replace(/^\.\s+/, '.');
      const lowerRaw = clean.toLowerCase();
      const isChokhDirect = lowerRaw.startsWith('impress chokh') || lowerRaw.startsWith('.impress chokh');
      if (!clean.startsWith('.') && !isChokhDirect) continue;

      const parts = (clean.startsWith('.') ? clean.slice(1) : clean).trim().split(/\s+/);
      const cmd = (parts[0] || '').toLowerCase();
      const args = parts.slice(1).join(' ');

      if (cmd === 'off') {
        powerOffSet.add(cleanNum);
        await sock.sendMessage(from, { text: '🔴 *BOT OFF:* Ei device-er bot bondho hoyeche. Chalu korte *.on* likhun.' }, { quoted: m });
        continue;
      }
      if (cmd === 'on') {
        powerOffSet.delete(cleanNum);
        await sock.sendMessage(from, { text: '🟢 *BOT ON:* Ei device-er bot abar 24/7 chalu hoyeche!' }, { quoted: m });
        continue;
      }
      if (powerOffSet.has(cleanNum)) continue;

      const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });

      if (cmd === 'sessionbackup') {
        const cPath = path.join(dir, 'creds.json');
        if (fs.existsSync(cPath)) {
          const b64 = Buffer.from(fs.readFileSync(cPath, 'utf8')).toString('base64');
          await sock.sendMessage(sock.user.id, { text: `🔐 *PERMANENT_SESSION_JSON:*\n\n${b64}` });
          await reply('✅ Apnar personal inbox-e Permanent Session Key pathano hoyeche! Render Environment-e eta bosale bot jiboneo logout hobe na.');
        }
      } else if (cmd === 'menu' || cmd === 'help') {
        await sendWithLogo(sock, from, getMenuDashboard(), m);
      } else if (cmd === 'allmenu' || cmd === 'fullmenu') {
        await sendWithLogo(sock, from, getFullAllMenu(), m);
      } else if (cmd === 'ping') {
        await reply('⚡ *SABBIR X PAPON 24/7 CLOUD:* Never-Sleep Active!');
      } else if (cmd === 'owner') {
        await reply('👑 *OWNER:* PAPON X SABBIR\n📱 *Support:* +601173789004');
      } else if (cmd === 'impress') {
        const mentions = m.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        const tag = mentions[0] ? `@${mentions[0].split('@')[0]} ` : '';
        const lines = [
          '✨ 𝐂𝐡𝐨𝐤𝐡 𝐈𝐦𝐩𝐫𝐞𝐬𝐬 👀🌙',
          `${tag}Tomar chokher dike takale puro prithibi-ta theme jay... 💖`,
          `${tag}Oii duto mayabi chokh jeno amar sob kolponar rajkonna ✨`,
          `${tag}Hajar tarar majheo tomar chokher alo sobcheye beshi ujjol 🌙`,
          `${tag}Ekbar chokh tule takale moner sob kosto nimishei haray 💫`
        ];
        for (let i = 0; i < lines.length; i++) {
          setTimeout(() => { sock.sendMessage(from, { text: lines[i], mentions }); }, i * 5000);
        }
      } else if (cmd === 'namaz') {
        const city = args || 'Dhaka';
        try {
          const r = await fetch(`https://aladhan.com{encodeURIComponent(city)}&country=Bangladesh&method=1`);
          const p = await r.json();
          const t = p.data.timings;
          await reply(`🕌 *${city} Namaz Time:*\n🌅 Fajr: ${t.Fajr}\n☀️ Dhuhr: ${t.Dhuhr}\n🌤️ Asr: ${t.Asr}\n🌇 Maghrib: ${t.Maghrib}\n🌙 Isha: ${t.Isha}`);
        } catch (e) {
          await reply('🕌 *Dhaka Namaz Time:*\n🌅 Fajr: 05:15 | ☀️ Dhuhr: 11:55 | 🌤️ Asr: 15:38 | 🌇 Maghrib: 17:15 | 🌙 Isha: 18:33');
        }
      } else if (cmd === 'hadith') {
        await reply('🕌 *Sahih Bukhari:*\n"Tomader moddhe sorbottam sei bekti, jar choritro sobcheye sundor."');
      } else if (cmd === 'ayat') {
        await reply('📖 *Surah Al-Inshirah (94:5):*\n"Fa inna ma\'al usri yusra" — Nishchoy koshter sathei swasti royeche.');
      } else if (cmd === 'dua') {
        await reply('🤲 *Dua:* "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-nar."');
      } else if (cmd === 'zakat') {
        const amt = parseFloat(args);
        await reply(amt ? `💰 *Zakat (2.5%):* ${(amt * 0.025).toFixed(2)} Taka` : '💰 Taka likhun: `.zakat 100000`');
      } else if (cmd === 'gita' || cmd === 'shloka') {
        try {
          const ch = Math.floor(Math.random() * 18) + 1;
          const r = await fetch(`https://github.io{ch}/1/`);
          const data = await r.json();
          await reply(`🕉️ *Bhagavad Gita (${ch}.1):*\n${data.slok}\n\n✨ ${data.siva?.et || ''}`);
        } catch (e) {
          await reply('🕉️ *Bhagavad Gita (2.47):*\n"Karmanyevadhikaraste Ma Phaleshu Kadachana" — Kebol kaj korar opor tomar odhikar ache.');
        }
      } else if (cmd === 'mantra') {
        await reply('🕉️ *Gayatri Mantra:*\n"Om Bhur Bhuvah Svah Tat Savitur Varenyam Bhargo Devasya Dhimahi Dhiyo Yo Nah Prachodayat."');
      } else if (cmd === 'krishna') {
        await reply('🦚 *Sri Krishna Bani:*\n"Poriborton-i songsarer niyom. Shanto mone nijer kortobyo palon kore jao."');
      } else if (cmd === 'aarti') {
        await reply('🪔 *Aarti:* "Om Jai Jagdish Hare, Swami Jai Jagdish Hare..." 🙏✨');
      } else if (cmd === 'puja' || cmd === 'ekadashi') {
        await reply('🪔 *Sanatani Panjika:* Ekadashi broto o Sri Vishnur aradhona-te shanti o mangal lav hoy. Hare Krishna! 🙏');
      } else if (cmd === 'ffid') {
        const uid = args.replace(/[^0-9]/g, '') || '123456789';
        await reply(`🔥 *FF ID Info:*\n🆔 UID: \`${uid}\`\n🌍 Region: BD Server\n🏆 Status: Active`);
      } else if (cmd === 'ffsensi') {
        await reply('🔥 *FF One-Tap Sensi:*\n• General: 195 | Red Dot: 188 | 2x: 175 | 4x: 168 | Fire Button: 44%');
      } else if (cmd === 'ffname') {
        const n = args || 'PAPON FF';
        await reply(`✨ *FF Names:*\n1. ꧁༒☬${n}☬༒꧂\n2. 亗『${n}』亗\n3. ☠️ 么 ${n} 么 ☠️`);
      } else if (cmd === 'ffbooyah') {
        await reply(`🏆 *BOOYAH!!* 🔥 MVP: *${args || 'PAPON FF ☠️'}*`);
      } else if (cmd === 'fftips') {
        await reply('🎯 *FF Pro Tip:* Cover niye right-peek kore drag headshot marun ar sit-up gloo wall use korun!');
      } else if (['angry', 'loveanim', 'bomb', 'ghost'].includes(cmd)) {
        const frames = cmd === 'bomb' ? ['💣', '💣 3...', '💣 2...', '💣 1...', '💥 BOOM!!'] :
                       cmd === 'loveanim' ? ['❤️', '💖💓', '💘💝💞', '❤️‍🔥 Love You Forever!'] :
                       cmd === 'ghost' ? ['👻', '👻 Boo!!', '💀👻 Bhoot Ashche!'] : ['😠', '😡', '🤬🔥'];
        const sent = await reply(frames[0]);
        for (let i = 1; i < frames.length; i++) {
          await new Promise(r => setTimeout(r, 900));
          await sock.sendMessage(from, { text: frames[i], edit: sent.key });
        }
      } else if (cmd === 'hack') {
        const target = args || 'Target User';
        const sent = await reply(`💻 Hacking ${target}... 10%`);
        for (const step of [`💻 Bypassing security... 55%`, `📂 Extracting chats... 90%`, `✅ ${target} Hacked! 😂`]) {
          await new Promise(r => setTimeout(r, 1000));
          await sock.sendMessage(from, { text: step, edit: sent.key });
        }
      } else if (cmd === 'secret') {
        const [pin, msgTxt] = args.split('|').map(x => (x || '').trim());
        if (!pin || !msgTxt) { await reply('🔐 Use: `.secret 1234 | Gopon kotha`'); continue; }
        secretVault.set(pin, msgTxt);
        await reply(`🔒 *Secret Message Locked!* Porte likhun: \`.unlock ${pin}\``);
      } else if (cmd === 'unlock') {
        const val = secretVault.get(args.trim());
        if (!val) { await reply('❌ Wrong PIN or already unlocked!'); continue; }
        secretVault.delete(args.trim());
        await reply(`🔓 *Secret Message:*\n\n${val}`);
      } else if (cmd === 'vv' || cmd === 'vv2') {
        const q = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const vo = q?.viewOnceMessageV2?.message || q?.viewOnceMessage?.message || q;
        const img = vo?.imageMessage;
        const vid = vo?.videoMessage;
        if (!img && !vid) { await reply('👁️ ViewOnce photo ba video-te reply diye `.vv` likhun!'); continue; }
        const dest = cmd === 'vv2' ? sock.user.id : from;
        const stream = await downloadContentFromMessage(img || vid, img ? 'image' : 'video');
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        await sock.sendMessage(dest, img ? { image: buf, caption: '🔓 ViewOnce Unlocked' } : { video: buf, caption: '🔓 ViewOnce Unlocked' });
      } else if (cmd === 'ai' || cmd === 'gpt') {
        if (!args) { await reply('🤖 Proshno likhun: `.ai Kemon acho?`'); continue; }
        try {
          const r = await fetch(`https://pollinations.ai{encodeURIComponent(args)}`);
          const txt = await r.text();
          await reply(`🤖 *AI:* ${txt.trim()}`);
        } catch (e) { await reply('❌ AI busy, ektu por abar try korun.'); }
      } else if (cmd === 'tts') {
        if (!args) { await reply('🗣️ Lekha din: `.tts Ami bhalo achi`'); continue; }
        const lang = /[\u0980-\u09FF]/.test(args) ? 'bn' : 'en';
        const url = `https://google.com{encodeURIComponent(args.slice(0, 180))}&tl=${lang}&client=tw-ob`;
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const buf = Buffer.from(await r.arrayBuffer());
        await sock.sendMessage(from, { audio: buf, mimetype: 'audio/mpeg', ptt: true }, { quoted: m });
      } else if (cmd === 'tr') {
        if (!args) { await reply('🌐 Lekha din: `.tr How are you?`'); continue; }
        const r = await fetch(`https://googleapis.com{encodeURIComponent(args)}`);
        const g = await r.json();
        await reply(`🌐 *Bangla:* ${g[0].map(x => x[0]).join('')}`);
      } else if (cmd === 'ms' || cmd === 'song' || cmd === 'ly') {
        if (!args) { await reply(`🎵 Gaaner naam likhun: \`.${cmd} Kesariya\``); continue; }
        await reply(`🎵 *${args}*\n🔗 https://youtube.com{encodeURIComponent(args)}`);
      } else if (cmd === 'tagall' || cmd === 'hidetag') {
        if (!from.endsWith('@g.us')) { await reply('👥 Eta shudhu group-e kaj korbe!'); continue; }
        const meta = await sock.groupMetadata(from);
        const all = meta.participants.map(p => p.id);
        await sock.sendMessage(from, { text: args || '📢 *Attention Everyone!*', mentions: all });
      } else if (cmd === 'spin') {
        await reply(`🎡 *Spin Result:* ${Math.random() > 0.5 ? '✅ 100% Bhalo!' : '⚠️ Ektu Sabdhan!'}`);
      }
    }
  });

  return sock;
}

try {
  for (const dir of fs.readdirSync(SESS_ROOT)) {
    if (fs.existsSync(path.join(SESS_ROOT, dir, 'creds.json'))) {
      startBotSession(dir, false).catch(() => {});
    }
  }
} catch (e) {}

app.get('/health', (req, res) => res.status(200).send('OK'));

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

// প্রতি ৯ মিনিট পরপর অটো সেলফ-পিং যাতে Render সার্ভার কখনো ঘুমাতে না পারে
setInterval(() => {
  fetch(SELF_URL).catch(() => {});
}, 9 * 60 * 1000);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Cyber 24/7 Never-Sleep Bot active on port ' + PORT));
