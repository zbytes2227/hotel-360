import { Client, LocalAuth, MessageMedia } from "whatsapp-web.js";
import qrcode from "qrcode";
import { ensureDirSync } from "fs-extra";
import * as path from "path";
import fs from "fs";
import { parse } from "csv-parse/sync";

// --- Paths ---
const SESSION_DIR = path.join(process.cwd(), ".wwebjs_auth");

// Ensure auth dir exists
ensureDirSync(SESSION_DIR);

// --- WhatsApp Client ---
let client = null;
let qrCodeBase64 = null;
let jobActive = false;

// --- Helpers ---
function randomBetween(min, max) {
  return (
    Math.floor(Math.random() * (parseInt(max) - parseInt(min) + 1)) +
    parseInt(min)
  );
}

async function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- Media MIME type ---
function mimeTypeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
  };
  return types[ext] || null;
}

// --- Initialize Client ---
function initClient() {
  if (client) return;

  client = new Client({
    authStrategy: new LocalAuth({ dataPath: SESSION_DIR }),
    puppeteer: {
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    },
  });

  client.on("qr", async (qr) => {
    qrCodeBase64 = await qrcode.toDataURL(qr);
  });

  client.on("authenticated", () => {
    qrCodeBase64 = null;
  });

  client.on("ready", async () => {
    console.log("WhatsApp client is ready!");
  });

  client.on("disconnected", () => {
    console.log("WhatsApp client disconnected");
    client = null;
    initClient();
  });

  client.initialize();
}

// --- Main Handler ---
export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      initClient();
      await new Promise((resolve) => setTimeout(resolve, 1000));
      res.status(200).json({ qr: qrCodeBase64 });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  // --- Check client state ---
  if (!client) {
    res.status(400).json({ error: "Client not initialized. Please scan QR." });
    return;
  }

  if (jobActive) {
    res.status(423).json({ error: "A job is already running" });
    return;
  }

  jobActive = true;

  try {
    // --- Parse request body ---
    const { numbers, message, minDelay = 5, maxDelay = 25, sendMedia } = req.body;
    if (!numbers || !Array.isArray(numbers) || numbers.length === 0) {
      throw new Error("No numbers provided");
    }

    // --- Media handling ---
    let media = null;
    if (sendMedia) {
      const mediaPath = path.join(process.cwd(), "public", "poster.png");
      if (fs.existsSync(mediaPath)) {
        const mimeType = mimeTypeFromPath(mediaPath);
        if (mimeType) {
          media = await MessageMedia.fromFilePath(mediaPath, { mimeType });
        } else {
          console.log("Unsupported media format");
        }
      }
    }

    // --- Sending messages ---
    const report = [];

    for (const number of numbers) {
      const chatId = `${number.trim()}@c.us`;
      try {
        const isRegistered = await client.isRegisteredUser(chatId);
        if (!isRegistered) {
          report.push({ number, status: "failed", message: "Not registered on WhatsApp" });
          continue;
        }

        if (media) {
          await client.sendMessage(chatId, media, { caption: message });
          report.push({ number, status: "success", message: "Media message sent" });
        } else if (message) {
          await client.sendMessage(chatId, message);
          report.push({ number, status: "success", message: "Text message sent" });
        }

        // --- Random delay ---
        const thisDelay = randomBetween(minDelay, maxDelay);
        await delay(thisDelay * 1000);

      } catch (err) {
        report.push({ number, status: "failed", message: err.message });
      }
    }

    res.status(200).json({ status: "done", report });

  } catch (err) {
    res.status(500).json({ error: err.message });

  } finally {
    jobActive = false;
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "10mb",
    },
  },
};
