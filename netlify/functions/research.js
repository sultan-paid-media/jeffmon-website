// netlify/functions/research.js
// Modal "deep analysis" ke liye — API key server pe safe rehti hai

exports.handler = async function (event) {

  const apiKey = process.env.ANTHROPIC_Jeffmon_key;

  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: 'API key not configured' }) };
  }

  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let hed = '', deck = '', sources = '';
  try {
    const body = JSON.parse(event.body || '{}');
    hed     = body.hed     || '';
    deck    = body.deck    || '';
    sources = body.sources || '';
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  const systemPrompt = `You are the research analyst for Jeffmon Research, the intelligence portal of Jeffmon Alternative Investments — a Dubai-based alternative asset management firm.
Your readers are sophisticated investors with exposure to GCC equities, global macro, geopolitics, energy, and AI/tech infrastructure.
Write a tight 3-paragraph brief:
- Para 1: What happened and key verified facts
- Para 2: The "so what" — portfolio and market implications, specific to GCC/global AM context
- Para 3: What to watch next — specific triggers, levels, or dates
Use **bold** for key terms. Be direct. No filler. Analyst voice, not journalist voice.`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type':      'application/json',
        'x-api-key':         apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model:      'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system:     systemPrompt,
        messages: [{
          role: 'user',
          content: `Write a full research brief on: "${hed}"\n\nBackground: ${deck}\nSources: ${sources}`
        }]
      })
    });

    const data = await r.json();
    const txt  = data.content?.[0]?.text || deck;

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: txt })
    };

  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Generation failed', detail: err.message })
    };
  }
};
