// netlify/functions/site.js
// Cookie verify → brochure serve. Fail → gate (/) redirect. No external deps.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const COOKIE_NAME = "jeffmon_auth";

// cookie header parse (simple, safe)
function getCookie(header, name) {
  if (!header) return null;
  const parts = header.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return part.slice(idx + 1).trim();
  }
  return null;
}

// token verify: signature sahi hai? expire to nahi hua?
function verifyToken(token, secret) {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot === -1) return false;

  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  // timing-safe signature compare (lengths equal hone chahiye)
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  if (!crypto.timingSafeEqual(a, b)) return false;

  // signature sahi → ab expiry check
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || Date.now() > data.exp) return false;
  } catch (e) {
    return false;
  }
  return true;
}

function redirectToGate() {
  return {
    statusCode: 302,
    headers: { Location: "/" },
    body: "",
  };
}

exports.handler = async (event) => {
  const SECRET = process.env.AUTH_SECRET;
  const PASS = process.env.SITE_PASSWORD;
  if (!SECRET || !PASS) {
    return { statusCode: 500, body: "Server not configured." };
  }

  const cookieHeader = event.headers.cookie || event.headers.Cookie;
  const token = getCookie(cookieHeader, COOKIE_NAME);

  if (!verifyToken(token, SECRET + PASS)) {
    return redirectToGate();
  }

  // authorized → brochure padho aur return karo
  try {
    const filePath = path.join(__dirname, "..", "..", "protected", "site.html");
    const html = fs.readFileSync(filePath, "utf8");
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        // logged-in page cache na ho (private content)
        "Cache-Control": "no-store, must-revalidate",
      },
      body: html,
    };
  } catch (e) {
    return { statusCode: 500, body: "Could not load site." };
  }
};
