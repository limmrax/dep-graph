const r = await fetch('https://api.anthropic.com/v1/messages', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': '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',
    'anthropic-version': '2023-06-01'
  },
  body: JSON.stringify({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 200,
    messages: [{ role: 'user', content: 'Return this JSON only, no other text: [{"from":"A","to":"B","paramName":"id","reason":"test"}]' }]
  })
});
const d = await r.json();
console.log("STATUS:", r.status);
console.log("RESPONSE:", JSON.stringify(d, null, 2));