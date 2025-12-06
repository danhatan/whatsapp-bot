// aliexpress.js – יצירת קישורי שותף + תמונה אחת

import axios from "axios";
import { ALI_TRACKING_ID } from "./config.js";

const BASE_SEARCH_URL = "https://www.aliexpress.com/wholesale";

// בניית קישורי שותף בסיסיים
export function buildAffiliateLinks(query) {
  const encoded = encodeURIComponent(query.trim());

  // קישור פופולרי
  const popularLink =
    `${BASE_SEARCH_URL}?SearchText=${encoded}` +
    `&SortType=total_tranpro_desc` +
    `&aff_fcid=${ALI_TRACKING_ID}`;

  // קישור זול
  const cheapLink =
    `${BASE_SEARCH_URL}?SearchText=${encoded}` +
    `&SortType=price_asc` +
    `&aff_fcid=${ALI_TRACKING_ID}`;

  return {
    popular: popularLink,
    cheap: cheapLink,
  };
}

// ניסיון להביא תמונה אחת מתאימה מהחיפוש
export async function getSearchImage(query) {
  try {
    const searchUrl = `${BASE_SEARCH_URL}?SearchText=${encodeURIComponent(
      query.trim()
    )}`;

    const { data: html } = await axios.get(searchUrl, {
      headers: {
        // מדמה דפדפן רגיל כדי שאלי-אקספרס יחזיר דף תקין
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      },
    });

    // נסיון למצוא og:image – הרבה אתרים משתמשים בזה לתמונת תצוגה
    const match = html.match(/property="og:image"\s*content="([^"]+)"/i);
    if (match && match[1]) {
      return match[1];
    }

    console.log("ℹ️ No og:image found for query:", query);
    return null;
  } catch (err) {
    console.error("❌ Error getting image from AliExpress:", err.message);
    return null;
  }
}
