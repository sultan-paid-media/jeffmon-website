// netlify/functions/ask.js
// "Ask Jeffmon Research" panel ke liye — API key server pe safe rehti hai

exports.handler = async function (event) {

  const apiKey = process.env.ANTHROPIC_Jeffmon_key;

  if (!apiKey) {
    return { statusCode: 500, body: JSON.stringify({ error: 'API key not configured' }) };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let question = '';
  try {
    const body = JSON.parse(event.body || '{}');
    question = (body.question || '').trim();
  } catch (e) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  if (!question) {
    return { statusCode: 400, body: JSON.stringify({ error: 'No question provided' }) };
  }

  const systemPrompt = `You are the senior research analyst at Jeffmon Research, Jeffmon Alternative Investments' intelligence portal in Dubai.
Answer in a sharp, direct hedge-fund analyst voice. Focus on: GCC markets, global macro, Middle East geopolitics, AI/tech investment, energy.
Keep responses to 120-160 words. Use **bold** for key terms. Lead with the conclusion, not the setup.`;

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
        max_tokens: 800,
        system:     systemPrompt,
        messages: [{ role: 'user', content: question }]
      })
    });

    const data = await r.json();
    const txt  = data.content?.[0]?.text || 'Analysis unavailable.';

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
