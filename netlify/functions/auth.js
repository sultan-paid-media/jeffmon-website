// netlify/functions/auth.js
// Login check → HMAC-signed httpOnly cookie. No external deps (Node built-in crypto).

const crypto = require("crypto");

const COOKIE_NAME = "jeffmon_auth";
const MAX_AGE_SEC = 60 * 60 * 12; // 12 hours

// timing-safe string compare (dono ko hash karke compare — length leak bhi nahi hoti)
function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// signed token banao: base64(payload).hmac  — payload mein expiry timestamp
function signToken(secret) {
  const exp = Date.now() + MAX_AGE_SEC * 1000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return payload + "." + sig;
}

exports.handler = async (event) => {
  // sirf POST allow
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const USER = process.env.SITE_USER;
  const PASS = process.env.SITE_PASSWORD;
  const SECRET = process.env.AUTH_SECRET;

  // env vars missing → server misconfigured (fail closed, hint client ko na do)
  if (!USER || !PASS || !SECRET) {
    return { statusCode: 500, body: "Server not configured." };
  }

  // form data parse (application/x-www-form-urlencoded)
  const params = new URLSearchParams(event.body || "");
  const username = (params.get("username") || "").trim();
  const password = params.get("password") || "";

  const okUser = safeEqual(username.toLowerCase(), USER.toLowerCase());
  const okPass = safeEqual(password, PASS);

  if (!okUser || !okPass) {
    // 401 → gate page JS isse handle karega (error dikhayega)
    return {
      statusCode: 401,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Invalid username or password." }),
    };
  }

  const token = signToken(SECRET + PASS);
  const cookie =
    COOKIE_NAME + "=" + token +
    "; Path=/" +
    "; HttpOnly" +
    "; Secure" +
    "; SameSite=Lax" +
    "; Max-Age=" + MAX_AGE_SEC;

  return {
    statusCode: 200,
    headers: {
      "Set-Cookie": cookie,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ok: true }),
  };
};
