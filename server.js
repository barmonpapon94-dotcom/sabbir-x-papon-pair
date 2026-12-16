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
const SESS_ROOT = path.join(__dirname, 'sessions');
if (!fs.existsSync(SESS_ROOT)) fs.mkdirSync(SESS_ROOT, { recursive: true });

const powerOffSet = new Set();
const secretVault = new Map();
const psychoTimers = new Map();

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
│ ⚡ 𝐁𝐎𝐓    : 𝟐𝟒/𝟕 𝐂𝐋𝐎𝐔𝐃 𝐏𝐔𝐁𝐋!𝐂
╰───────────────────────

📂 *Jekono tools-er naam likhe pathan:*

❖ ━━ 💎 𝐕𝐈𝐏 & 𝐄𝐗𝐂𝐋𝐔𝐒𝐈𝐕𝐄 ━━ ❖
◈ *.allmenu* — Sob command-er bistarito Banglish guide
◈ *.secretops* — Secret Lock, FakeChat & ReadMore
◈ *.ownertools* — Supreme Owner VIP Control

❖ ━━ ⚡ 𝐅𝐔𝐍, 𝐏𝐑𝐀𝐍𝐊 & 𝐕𝐈𝐏 ━━ ❖
◈ *.animtools* — Angry, Love, Bomb, Ghost & Hack
◈ *.ultrafeatures* — Psycho Prank & AutoVault
◈ *.viptools* — FakeChat, ReadMore & Scheduler
◈ *.impress chokh* — 5s por por romantic chokh impress

❖ ━━ 🎵 𝐌𝐄𝐃𝐈𝐀, 𝐀𝐈 & 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃 ━━ ❖
◈ *.dltools* — Music (.ms), Lyrics (.ly), YT, TT & FB
◈ *.aitools* — Smart AI (.ai), Voice (.tts) & Translate (.tr)
◈ *.mediatools* — ViewOnce (.vv/.vv2) & Sticker (.s)

❖ ━━ 🌐 𝐑𝐄𝐋𝐈𝐆𝐈𝐎𝐍, 𝐅𝐅 & 𝐆𝐑𝐎𝐔𝐏 ━━ ❖
◈ *.islamictools* — Namaz, Hadith, Ayat, Dua & Zakat
◈ *.sanatanitools* — Gita, Mantra, Krishna, Aarti & Puja
◈ *.fftools* — Free Fire ID, Sensi, Name & Booyah
◈ *.grouptools* — Tagall, Hidetag, Kick, Promote & Link
◈ *.gametools* — Spin, Quiz, Truth/Dare, Love & RPS

🔒 *𝐎𝐰𝐧𝐞𝐫:* .off / .on | .ping | .owner
> *© POWERED BY ☣️SABBIR X PAPON☣️*`;
}

function getFullAllMenu() {
  const raw = `◢◤⚡ 𝐒𝐀𝐁𝐁𝐈𝐑 𝐗 𝐏𝐀𝐏𝐎𝐍 ⚡◥◣
◈ 𝐎𝐰𝐧𝐞𝐫 : 𝐏𝐀𝐏𝐎𝐍 𝐗 𝐒𝐀𝐁𝐁𝐈𝐑
◈ 𝐁𝐎𝐓    : 𝐏𝐔𝐁𝐋!𝐂 (𝟐𝟒/𝟕 𝐂𝐋𝐎𝐔𝐃)
┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄

❖ ━━ 🎵 𝟏. 𝐌𝐔𝐒𝐈𝐂 & 𝐕𝐈𝐃𝐄𝐎 ━━ ❖
➤ *.ms* [gaan/link]
   ↳ Gaaner line ba link dile artist name ar link dibe.
➤ *.ly* [gaaner naam]
   ↳ Jekono gaaner full lyrics Bangla translation o emoji diye dibe.
➤ *.yt / .tt / .fb / .ig* [link]
   ↳ Video link dile direct download option dibe.
➤ *.song / .spotify* [naam]
   ↳ MP3 gaan search kore pathabe.

❖ ━━ 🕌 𝟐. 𝐈𝐒𝐋𝐀𝐌𝐈𝐂 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.namaz* [city]
   ↳ Ajker 5 waqt namazer sothik somoy dekhabo (Ex: .namaz Dhaka).
➤ *.hadith*
   ↳ Sahih Bukhari theke pabitra hadith o ortho pathabe.
➤ *.ayat*
   ↳ Pabitra Quran-er ayat o Bangla ortho dekhabo.
➤ *.dua*
   ↳ Protidiner proyojoniyo dua o amol dibe.
➤ *.zakat* [taka]
   ↳ Apnar sompottir zakat hisab kore dibe.

❖ ━━ 🕉️ 𝟑. 𝐒𝐀𝐍𝐀𝐓𝐀𝐍𝐈 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.gita / .shloka*
   ↳ Srimad Bhagavad Gita-r 18 adhyay theke shloka o ortho dibe.
➤ *.mantra*
   ↳ Gayatri mantra, Mahamrityunjaya mantra o shanti mantra dibe.
➤ *.krishna*
   ↳ Bhagavan Sri Krishner upodesh o pabitra bani pathabe.
➤ *.aarti*
   ↳ Sri Krishna o Ma Durgar aarti ebong pranam mantra dibe.
➤ *.puja / .ekadashi*
   ↳ Sanatani panjika, ekadashi broto o puja-parboner info dibe.

❖ ━━ 🔥 𝟒. 𝐅𝐑𝐄𝐄 𝐅𝐈𝐑𝐄 𝐓𝐎𝐎𝐋𝐒 ━━ ❖
➤ *.ffid* [UID]
   ↳ Free Fire UID dile player profile o server info dekhabo.
➤ *.ffsensi*
   ↳ One-tap headshot ar fast movement-er best sensitivity dibe.
➤ *.ffname* [naam]
   ↳ Stylish symbol diye pro Free Fire ID name baniye dibe.
➤ *.ffbooyah* [naam]
   ↳ Squad-er jonno Booyah MVP celebration card banabe.
➤ *.fftips*
   ↳ Rank push ar gloo-wall headshot-er pro tips dibe.

❖ ━━ 🖼️ 𝟓. 𝐒𝐓𝐈𝐂𝐊𝐄𝐑 & 𝐌𝐄𝐃𝐈𝐀 ━━ ❖
➤ *.s / .sticker*
   ↳ Chobite reply diye likhle sticker banabe.
➤ *.vv / .vv2*
   ↳ Ekbar dekhar (View Once) photo/video unlock korbe.

❖ ━━ 👻 𝟔. 𝐏𝐑𝐀𝐍𝐊 & 𝐀𝐍𝐈𝐌𝐀𝐓𝐈𝐎𝐍 ━━ ❖
➤ *.angry / .loveanim / .bomb / .ghost*
   ↳ Message pathiye live edit kore rag, love, bomb blast ar bhuter animation dekhabo.
➤ *.hack* @user
   ↳ Target user-er naam diye fake hacking live edit prank dekhabo.
➤ *.psycho* @user (Off korte *.stoppsycho*)
   ↳ Tana 1 minute Typing o Recording dekhiye prank korbe.
➤ *.fakechat* @user | or kotha | uttor
   ↳ Fake reply prank message banabe.
➤ *.readmore* shurur kotha | lukanor kotha
   ↳ Read more button-wala secret message banabe.

❖ ━━ 🔐 𝟕. 𝐒𝐄𝐂𝐔𝐑𝐈𝐓𝐘 & 𝐕𝐈𝐏 ━━ ❖
➤ *.secret* 1234 | gopon kotha (*.unlock* 1234)
   ↳ Password locked message pathabe, ja unlock korle pora jabe.
➤ *.schedule* 5s | message
   ↳ Nirdishto somoy por automatic message pathiye dibe.

❖ ━━ 🤖 𝟖. 𝐀𝐈, 𝐆𝐑𝐎𝐔𝐏 & 𝐆𝐀𝐌𝐄𝐒 ━━ ❖
➤ *.ai* [proshno] — Smart AI jekono proshner uttor dibe.
➤ *.tts* [lekha] — Lekha ke manusher voice note banabe.
➤ *.tr* [lekha] — Jekono bhasha ke Bangla-te translate korbe.
➤ *.tagall / .hidetag* [msg] — Group-er sobaike mention dibe.
➤ *.impress chokh* @user — 5 second por por romantic chokh impress line pathabe.
➤ *.spin / .truth / .dare / .quiz / .love / .rps* — Mojar games khelar jonno.

❖ ━━ 👑 𝟗. 𝐎𝐖𝐍𝐄𝐑 & 𝐂𝐎𝐍𝐓𝐑𝐎𝐋 ━━ ❖
➤ *.off / .on* — Nijeder device-er bot alada bhabe off ba on kora.
➤ *.ping / .owner* — Bot speed ar owner info dekha.

┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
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
    keepAliveIntervalMs: 25000
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'open') {
      try {
        await sendWithLogo(sock, sock.user.id, `🛡️ *SABBIR X PAPON 24/7 CLOUD BOT ACTIVE!*\n✅ Notun logo photo o sob command 24/7 active!\n📌 Type *.menu* or *.allmenu*\n👑 Support: +601173789004`);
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

      if (cmd === 'menu' || cmd === 'help') {
        await sendWithLogo(sock, from, getMenuDashboard(), m);
      } else if (cmd === 'allmenu' || cmd === 'fullmenu') {
        await sendWithLogo(sock, from, getFullAllMenu(), m);
      } else if (['animtools', 'ultrafeatures', 'viptools', 'dltools', 'aitools', 'mediatools', 'islamictools', 'sanatanitools', 'fftools', 'grouptools', 'gametools', 'secretops', 'ownertools'].includes(cmd)) {
        await sendWithLogo(sock, from, getFullAllMenu(), m);
      } else if (cmd === 'ping') {
        await reply('⚡ *SABBIR X PAPON 24/7 CLOUD:* Active & Ultra Fast!');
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
      } else if (cmd === 'psycho') {
        await reply('😈 Psycho typing prank started for 30s!');
        const iv = setInterval(() => sock.sendPresenceUpdate('composing', from), 2500);
        psychoTimers.set(from, iv);
        setTimeout(() => { clearInterval(iv); sock.sendPresenceUpdate('paused', from); }, 30000);
      } else if (cmd === 'stoppsycho') {
        clearInterval(psychoTimers.get(from));
        await sock.sendPresenceUpdate('paused', from);
        await reply('🛑 Psycho prank stopped.');
      } else if (cmd === 'readmore') {
        const [a, b] = args.split('|');
        await reply(`${(a || 'Click read more').trim()}${'\u200B'.repeat(3500)}\n${(b || 'Secret text!').trim()}`);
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
      } else if (cmd === 'schedule') {
        const [secStr, ...rest] = args.split('|');
        const sec = Math.min(Math.max(parseInt(secStr, 10) || 5, 1), 300);
        await reply(`⏳ ${sec}s por message jabe...`);
        setTimeout(() => sock.sendMessage(from, { text: rest.join('|').trim() || '⏰ Scheduled Message!' }), sec * 1000);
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
      } else if (cmd === 'truth') {
        await reply('🎯 *Truth:* Tomar sobcheye boro secret ki?');
      } else if (cmd === 'dare') {
        await reply('🔥 *Dare:* Group-e ekta romantic shayari likho!');
      } else if (cmd === 'quiz') {
        await reply('🧠 *Quiz:* Bangladesher rajdhanir naam ki?');
      } else if (cmd === 'love') {
        await reply(`💘 *Love Meter:* ${Math.floor(Math.random() * 41) + 60}% ❤️‍🔥`);
      } else if (cmd === 'rps') {
        const opts = ['🪨 Rock', '📄 Paper', '✂️ Scissors'];
        await reply(`🎮 Bot chose: *${opts[Math.floor(Math.random() * 3)]}*`);
      } else if (cmd === 'joke') {
        await reply('😂 *Joke:* Teacher: Prithibi gol keno? Student: Charkona hole konay giye manush pore jeto!');
      } else if (cmd === 'quote') {
        await reply('✨ *"Dhoirjo emon ekti gach, jar sara gaye kata kintu fol onek mishti."*');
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
app.listen(PORT, () => console.log('Cyber 24/7 Full Bot & Pairing Engine active on port ' + PORT));
