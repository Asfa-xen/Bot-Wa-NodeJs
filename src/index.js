import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { mkdtemp, readFile, realpath, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { calculate } from "./calculator.js";
import { validateMediaUrl } from "./media-url.js";

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, "");
const PHONE_NUMBER = (process.env.PHONE_NUMBER || "").replace(/\D/g, "");
const AUTH_DIR = path.resolve(process.env.AUTH_DIR || ".baileys_auth");
const MAX_MEDIA_BYTES = 45 * 1024 * 1024;
const PAGE = await readFile(new URL("../web/index.html", import.meta.url));

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT harus berupa angka antara 1 dan 65535.");
}
if (process.env.PUBLIC_BASE_URL) {
  const baseUrl = new URL(PUBLIC_BASE_URL);
  if (!["http:", "https:"].includes(baseUrl.protocol)) {
    throw new Error("PUBLIC_BASE_URL harus menggunakan HTTP atau HTTPS.");
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://localhost");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");

  if (request.method === "GET" && url.pathname === "/") {
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'",
    });
    response.end(PAGE);
    return;
  }

  if (request.method === "GET" && url.pathname === "/health") {
    response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/calculate") {
    try {
      let body = "";
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 2048) throw new Error("Permintaan terlalu besar.");
      }
      const payload = JSON.parse(body);
      const result = calculate(payload.expression);
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ result }));
    } catch (error) {
      response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ error: error.message || "Permintaan tidak valid." }));
    }
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Tidak ditemukan.");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Web GUI aktif di port ${PORT}`);
});

function messageText(message) {
  let content = message.message;
  while (content?.ephemeralMessage?.message || content?.viewOnceMessage?.message) {
    content = content.ephemeralMessage?.message || content.viewOnceMessage?.message;
  }
  return content?.conversation ||
    content?.extendedTextMessage?.text ||
    content?.imageMessage?.caption ||
    content?.videoMessage?.caption ||
    "";
}

async function downloadAndSend(socket, jid, inputUrl) {
  const mediaUrl = validateMediaUrl(inputUrl);
  const directory = await mkdtemp(path.join(os.tmpdir(), "wa-media-"));
  const outputTemplate = path.join(directory, "media.%(ext)s");
  try {
    const { stdout } = await execFileAsync("yt-dlp", [
      "--no-warnings",
      "--no-playlist",
      "--max-filesize", "45M",
      "--match-filter", "duration <= 600",
      "--format", "best[height<=720]/best",
      "--output", outputTemplate,
      "--print", "after_move:filepath",
      mediaUrl,
    ], { timeout: 8 * 60 * 1000, maxBuffer: 1024 * 1024 });

    const filePath = stdout.trim().split(/\r?\n/).at(-1);
    if (!filePath) throw new Error("Tidak ada file yang berhasil diunduh.");
    const resolved = await realpath(filePath);
    if (!resolved.startsWith(`${await realpath(directory)}${path.sep}`)) {
      throw new Error("Lokasi file hasil unduhan tidak aman.");
    }
    const fileInfo = await stat(resolved);
    if (!fileInfo.isFile() || fileInfo.size > MAX_MEDIA_BYTES) {
      throw new Error("Ukuran file melebihi batas 45 MB.");
    }

    const buffer = await readFile(resolved);
    const extension = path.extname(resolved).toLowerCase();
    const mimeType = extension === ".mp4" ? "video/mp4" :
      extension === ".webm" ? "video/webm" : "application/octet-stream";
    if (extension === ".mp4") {
      await socket.sendMessage(jid, { video: buffer, mimetype: mimeType, caption: "Selesai. Unduh hanya konten yang Anda miliki atau berizin." });
    } else {
      await socket.sendMessage(jid, {
        document: buffer,
        mimetype: mimeType,
        fileName: `media${extension || ".bin"}`,
        caption: "Selesai. Unduh hanya konten yang Anda miliki atau berizin.",
      });
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function handleMessage(socket, message) {
  const text = messageText(message).trim();
  if (!text.startsWith(".")) return;
  const [command, ...args] = text.slice(1).trim().split(/\s+/);
  const jid = message.key.remoteJid;
  if (!jid) return;

  try {
    if (command === "info") {
      await socket.sendMessage(jid, {
        text: `Bot WhatsApp Baileys\nGUI: ${PUBLIC_BASE_URL}\nPerintah: .calculator [ekspresi], .info, .download <tautan>`,
      });
    } else if (command === "calculator") {
      if (args.length) {
        await socket.sendMessage(jid, { text: `${args.join(" ")} = ${calculate(args.join(""))}` });
      } else {
        await socket.sendMessage(jid, { text: `Buka kalkulator GUI: ${PUBLIC_BASE_URL}` });
      }
    } else if (command === "download") {
      if (!args.length) {
        await socket.sendMessage(jid, {
          text: "Format: .download <URL publik YouTube/Instagram/TikTok>. Hanya untuk konten milik sendiri atau yang Anda berizin unduh; batas 45 MB dan 10 menit.",
        });
        return;
      }
      await socket.sendMessage(jid, { text: "Memproses tautan publik. Mohon tunggu…" });
      await downloadAndSend(socket, jid, args[0]);
    }
  } catch (error) {
    console.error(`Gagal memproses .${command}:`, error.message);
    await socket.sendMessage(jid, { text: `Tidak berhasil: ${error.message}` });
  }
}

let reconnectTimer;
let currentSocket;
let stopping = false;

async function startBot() {
  if (stopping) return;
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const socket = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    markOnlineOnConnect: false,
  });
  currentSocket = socket;
  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const message of messages) {
      if (!message.key.fromMe && message.key.remoteJid !== "status@broadcast") {
        await handleMessage(socket, message);
      }
    }
  });
  socket.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") console.log("Bot WhatsApp tersambung.");
    if (connection === "close") {
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status === DisconnectReason.loggedOut) {
        console.error("Sesi logout. Hapus sesi auth secara manual lalu mulai ulang untuk pairing ulang.");
        return;
      }
      if (!stopping && !reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = undefined;
          startBot().catch((error) => console.error("Gagal menyambungkan ulang:", error));
        }, 3000);
      }
    }
  });

  if (!state.creds.registered) {
    if (!PHONE_NUMBER) {
      throw new Error("Set PHONE_NUMBER (kode negara + nomor, tanpa tanda + atau spasi) untuk pairing.");
    }
    try {
      const code = await socket.requestPairingCode(PHONE_NUMBER);
      console.log(`Kode pairing WhatsApp: ${code}`);
      console.log("Masukkan kode tersebut di WhatsApp > Perangkat tertaut > Tautkan perangkat.");
    } catch (error) {
      console.error("Gagal meminta pairing code:", error.message);
      throw error;
    }
  }
}

startBot().catch((error) => {
  console.error("Bot gagal dijalankan:", error);
  server.close(() => process.exit(1));
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    currentSocket?.end(undefined);
    server.close(() => process.exit(0));
  });
}
