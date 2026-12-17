const http = require('http');
const MAX = 8; // pessoas da família
const salas = new Map(); // sala -> Map(id -> {t, ft, frame, nome})
function limpar() {
  const agora = Date.now();
  for (const [s, m] of salas) {
    for (const [id, v] of m) if (agora - v.t > 15000) m.delete(id);
    if (!m.size) salas.delete(s);
  }
}
setInterval(limpar, 5000).unref();
const vivo = v => v.frame && Date.now() - v.ft < 6000;
http.createServer((req, res) => {
  const fim = (c, b) => { res.writeHead(c, { 'Cache-Control': 'no-store' }); res.end(b); };
  const r = req.url.match(/^\/([fp])\/([a-f0-9]{64})\/([a-f0-9]{16})(?:\/([a-f0-9]{16}))?$/);
  if (!r) return fim(req.url === '/' ? 200 : 404, 'Tela da Familia: servidor ligado');
  const [, tipo, sala, id, alvo] = r;
  if (req.method === 'GET') {
    const v = salas.get(sala)?.get(alvo);
    return v && vivo(v) ? fim(200, v.frame) : fim(204);
  }
  if (req.method === 'DELETE') { const v = salas.get(sala)?.get(id); if (v) v.frame = null; return fim(204); }
  if (req.method !== 'POST') return fim(405);
  const partes = []; let n = 0;
  req.on('data', d => { n += d.length; if (n > 600000) req.destroy(); else partes.push(d); });
  req.on('end', () => {
    limpar();
    let s = salas.get(sala);
    if (!s) { if (salas.size >= 5) return fim(503); salas.set(sala, s = new Map()); }
    if (!s.has(id)) { if (s.size >= MAX) return fim(403); s.set(id, { t: 0, ft: 0, nome: '' }); }
    const eu = s.get(id); eu.t = Date.now();
    const corpo = Buffer.concat(partes);
    if (tipo === 'f') { eu.frame = corpo; eu.ft = Date.now(); return fim(204); }
    eu.nome = corpo.toString('hex').slice(0, 400);
    let lista = '';
    for (const [outro, v] of s) if (outro !== id) lista += `${outro} ${vivo(v) ? 2 : 1} ${v.nome}\n`;
    fim(200, lista);
  });
}).listen(process.env.PORT || 3000);
