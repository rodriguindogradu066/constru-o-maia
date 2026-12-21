// ============================================================
// Contador IA da Maia Piscina e Construção — Cloudflare Worker
// Guarda a chave da API do Claude em segredo e só responde
// para o e-mail do dono logado no sistema (token do Firebase).
//
// Variáveis (Settings → Variables and Secrets do Worker):
//   ANTHROPIC_API_KEY  (Secret)  chave da Anthropic Console
//   ALLOWED_EMAIL      (Text)    e-mail Google do dono
//   FIREBASE_PROJECT   (Text)    maiaconstrucaoo-9e7d0
//   MODEL              (Text, opcional) padrão: claude-sonnet-5-5
// ============================================================
const ORIGENS = ['https://rodriguindogradu066.github.io', 'http://localhost:8765'];
const JWK_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(origin) ? origin : ORIGENS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (obj, status, origin) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

function b64urlToBytes(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }

async function verificarToken(token, env) {
  const [h, p, sig] = token.split('.');
  if (!sig) throw new Error('token inválido');
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  const { keys } = await (await fetch(JWK_URL, { cf: { cacheTtl: 3600 } })).json();
  const jwk = keys.find(k => k.kid === header.kid);
  if (!jwk) throw new Error('chave do token não encontrada');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(sig), new TextEncoder().encode(h + '.' + p));
  const agora = Math.floor(Date.now() / 1000);
  if (!ok) throw new Error('assinatura inválida');
  if (payload.aud !== env.FIREBASE_PROJECT || payload.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT) throw new Error('projeto errado');
  if (payload.exp < agora) throw new Error('token expirado — recarregue o sistema');
  if (!payload.email_verified || String(payload.email).toLowerCase() !== String(env.ALLOWED_EMAIL).toLowerCase()) throw new Error('e-mail sem permissão');
  return payload;
}

async function chamarClaude(env, body, comBusca) {
  const req = {
    model: env.MODEL || 'claude-sonnet-5-5',
    max_tokens: 2000,
    system: body.system,
    messages: body.messages,
  };
  if (comBusca) req.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify(req),
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (request.method !== 'POST') return json({ erro: 'Use POST' }, 405, origin);
    if (!ORIGENS.includes(origin)) return json({ erro: 'origem não permitida' }, 403, origin);
    try {
      const tok = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      await verificarToken(tok, env);
    } catch (e) { return json({ erro: 'Acesso negado: ' + e.message }, 401, origin); }

    let body; try { body = await request.json(); } catch { return json({ erro: 'corpo inválido' }, 400, origin); }
    if (!Array.isArray(body.messages) || !body.messages.length || typeof body.system !== 'string') return json({ erro: 'mensagens inválidas' }, 400, origin);
    if (JSON.stringify(body).length > 400000) return json({ erro: 'conversa muito longa — comece uma nova' }, 413, origin);

    let r = await chamarClaude(env, body, true);
    if (r.status === 400) r = await chamarClaude(env, body, false); // se a busca na web não estiver liberada na conta
    const data = await r.json();
    if (!r.ok) return json({ erro: data?.error?.message || ('erro ' + r.status) }, r.status, origin);
    const texto = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    return json({ texto, uso: data.usage }, 200, origin);
  },
};
