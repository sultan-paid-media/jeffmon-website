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

// mobile/tablet detect (user-agent)
function isMobileOrTablet(ua) {
  if (!ua) return false;
  return /Mobi|Android|iPhone|iPad|iPod|Tablet|BlackBerry|Windows Phone/i.test(ua);
}

// mobile ke liye: PNG ko base64 embed kar ke ek zoom-able page do
function buildMobilePage(base64png) {
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />',
    '<title>JeffMon Alternative Investments</title>',
    '<meta name="robots" content="noindex, nofollow" />',
    '<style>',
    '* { margin:0; padding:0; box-sizing:border-box; }',
    'body { background:#3A2B1D; }',
    '.brochure { display:block; width:100%; height:auto; }',
    '.exit-bar { text-align:center; padding:1.5rem; background:#3A2B1D; }',
    '.exit-link { font-family:"Cinzel",Georgia,serif; font-size:0.7rem; letter-spacing:0.28em; text-transform:uppercase; color:#C9B896; text-decoration:none; border-bottom:1px solid transparent; padding-bottom:2px; }',
    '.exit-link:hover { color:#B8935A; border-bottom-color:#B8935A; }',
    '</style>',
    '</head>',
    '<body>',
    '<img class="brochure" src="data:image/png;base64,' + base64png + '" alt="JeffMon Alternative Investments" />',
    '<div class="exit-bar"><a class="exit-link" href="/logout">Exit</a></div>',
    '</body>',
    '</html>',
  ].join('\n');
}

exports.handler = async (event) => {
  // GATE TOGGLE: gate ON by default; sirf GATE_ENABLED="false" se OFF.
    // OFF → cookie check skip, brochure sabko (public). Reversible:
    // Netlify env GATE_ENABLED flip + netlify.toml "/" redirect revert.
  const GATE_ENABLED = process.env.GATE_ENABLED !== "false";

  if (GATE_ENABLED) {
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
  }

  const ua = event.headers["user-agent"] || event.headers["User-Agent"] || "";

  const view = (event.queryStringParameters && event.queryStringParameters.view) || "";

  // MOBILE/TABLET → PNG (base64 embed) zoom-able page
  // (view=png → PNG force; masquerading iPad guard redirect isse hit karta hai)
  if (view === "png" || isMobileOrTablet(ua)) {
    try {
      const imgPath = path.join(__dirname, "..", "..", "protected", "brochure.png");
      const base64png = fs.readFileSync(imgPath).toString("base64");
      return {
        statusCode: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, must-revalidate",
        },
        body: buildMobilePage(base64png),
      };
    } catch (e) {
      return { statusCode: 500, body: "Could not load site image." };
    }
  }

  // DESKTOP → normal brochure HTML
  try {
    const filePath = path.join(__dirname, "..", "..", "protected", "site.html");
    let html = fs.readFileSync(filePath, "utf8");

    // iPad desktop-mode masquerade guard:
    // iPadOS Safari "Request Desktop" UA se "iPad" gayab (Macintosh ban jaati).
    // Real Mac: maxTouchPoints 0 → kuch nahi. iPad: >1 → PNG view redirect.
    var ipadGuard = '<script>(function(){try{if(navigator.maxTouchPoints>1&&/Macintosh/i.test(navigator.userAgent)){window.location.replace("/site?view=png");}}catch(e){}})();</script>';
    html = html.replace("</head>", ipadGuard + "</head>");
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
