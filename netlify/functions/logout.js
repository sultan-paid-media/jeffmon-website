// netlify/functions/logout.js
// Cookie ko expire karo (httpOnly hai isliye server se clear karna zaroori) → gate pe wapas.

const COOKIE_NAME = "jeffmon_auth";

exports.handler = async () => {
  const cookie =
    COOKIE_NAME + "=" +
    "; Path=/" +
    "; HttpOnly" +
    "; Secure" +
    "; SameSite=Lax" +
    "; Max-Age=0";

  return {
    statusCode: 302,
    headers: {
      "Set-Cookie": cookie,
      "Location": "/",
    },
    body: "",
  };
};
