import express from "express";
import axios from "axios";
import { WHATSAPP_TOKEN, PHONE_NUMBER_ID, VERIFY_TOKEN } from "./config.js";

const app = express();
app.use(express.json());

// ⭐ הודעת פתיחה – גרסה כללית ויפה
const WELCOME_MESSAGE = `היי 😊
אני הבוט של עלי־אקספרס ואעזור לכם למצוא כל מוצר שתרצו.

פשוט כתבו מה מחפשים.

לדוגמה:
• ברז למטבח
• מנורה לפינת אוכל
• שטיח גדול לסלון ✨`;

// ⭐ מייצר 3 קישורים עם aff_fcid (קישור שותף) בלי לכתוב שזה שותף
function generateLinks(query) {
  const encoded = encodeURIComponent(query.trim());

  return [
    `https://www.aliexpress.com/wholesale?SearchText=${encoded}&SortType=total_tranpro_desc&aff_fcid=Danieli`,
    `https://www.aliexpress.com/wholesale?SearchText=${encoded}&SortType=price_asc&aff_fcid=Danieli`,
    `https://www.aliexpress.com/wholesale?SearchText=${encoded}&SortType=price_desc&aff_fcid=Danieli`,
  ];
}

// ⭐ נסיון לשלוף תמונה מתוך דף אליאקספרס (עובד ברוב המקרים)
async function getProductImage(url) {
  try {
    const response = await axios.get(url, {
      headers: {
        // מדמה דפדפן רגיל
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      },
    });

    const html = response.data;

    // מחפש תמונה מה-CDN של אלי
    const match = html.match(/https:\/\/ae01\.alicdn\.com\/[^"]+/);

    if (match && match[0]) {
      console.log("🖼️ Found product image:", match[0]);
      return match[0];
    }
  } catch (err) {
    console.log("❌ Error scraping image:", err.message);
  }

  return null; // אם לא נמצאה תמונה
}

// ⭐ שליחת טקסט
async function sendText(to, body) {
  try {
    await axios.post(
      `https://graph.facebook.com/v17.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body },
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (err) {
    console.error("❌ Error sending text:", err.response?.data || err.message);
  }
}

// ⭐ שליחת תמונה
async function sendImage(to, imageUrl, caption) {
  try {
    await axios.post(
      `https://graph.facebook.com/v17.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "image",
        image: {
          link: imageUrl,
          caption: caption,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (err) {
    console.error("❌ Error sending image:", err.response?.data || err.message);
  }
}

// ⭐ אימות Webhook
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✔ Webhook verified");
    return res.status(200).send(challenge);
  }

  console.log("❌ Webhook verify failed");
  return res.sendStatus(403);
});

// ⭐ קבלת הודעות מהבוט
app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];

    if (!message || !message.text) {
      return res.sendStatus(200);
    }

    const from = message.from;
    const text = (message.text.body || "").trim();

    console.log("📩 Got message:", text);

    // אם כותבים "היי/שלום" → שולח פתיחה
    if (["היי", "הי", "שלום", "hello", "hi"].includes(text.toLowerCase())) {
      await sendText(from, WELCOME_MESSAGE);
      return res.sendStatus(200);
    }

    // מכין 3 קישורים
    const links = generateLinks(text);

    const reply =
      `🔎 מצאתי מוצרים לחיפוש: "${text}"\n\n` +
      `🔗 קישור 1:\n${links[0]}\n\n` +
      `🔗 קישור 2:\n${links[1]}\n\n` +
      `🔗 קישור 3:\n${links[2]}`;

    // שולח טקסט עם 3 קישורים
    await sendText(from, reply);

    // מנסה לשלוח תמונה של המוצר
    const img = await getProductImage(links[0]);

    if (img) {
      await sendImage(from, img, `תמונה שקשורה לחיפוש: "${text}"`);
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("❌ Webhook error:", err.response?.data || err.message);
    res.sendStatus(500);
  }
});

// ⭐ הפעלת השרת
app.listen(3000, () => {
  console.log("🚀 Bot is running on port 3000");
});
