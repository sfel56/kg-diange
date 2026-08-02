const express = require('express');
const path = require('path');
const { Readable } = require('stream');
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const app = express();
const PORT = process.env.PORT || 3000;

const API_BASE = 'https://cyapi.top/API/kugou_music.php';
const API_KEY = '256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe';

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/music', async (req, res) => {
  const params = new URLSearchParams({ apikey: API_KEY });
  if (req.query.msg) params.append('msg', String(req.query.msg));
  if (req.query.id) params.append('id', String(req.query.id));
  try {
    const target = `${API_BASE}?${params.toString()}`;
    console.log('Proxy ->', target);
    const r = await fetch(target, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const text = await r.text().then(t => t.replace(/http:\/\/(imge\.kugou\.com|singerimg\.kugou\.com)\//g, 'https://$1/'));
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(r.status).send(text);
  } catch (e) {
    console.error('Proxy error:', e);
    res.status(500).json({ code: 500, msg: 'proxy error', error: String(e) });
  }
});

app.get('/api/stream', async (req, res) => {
  const id = req.query.id;
  if (!id) return res.status(400).json({ code: 400, msg: '缺少id参数' });
  try {
    const params = new URLSearchParams({ apikey: API_KEY, id });
    const r = await fetch(`${API_BASE}?${params.toString()}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const j = await r.json();
    if (!j.data?.url) throw new Error('未获取到播放地址');
    const playUrl = j.data.url;
    console.log('Stream ->', playUrl);
    const ar = await fetch(playUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Referer': 'https://www.kugou.com/'
      }
    });
    if (!ar.ok) throw new Error(`音频获取失败: ${ar.status}`);
    res.setHeader('Content-Type', ar.headers.get('content-type') || 'audio/flac');
    res.setHeader('Accept-Ranges', 'bytes');
    const cl = ar.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);
    Readable.fromWeb(ar.body).pipe(res);
  } catch (e) {
    console.error('Stream error:', e);
    res.status(500).json({ code: 500, msg: '音频加载失败', error: String(e) });
  }
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
