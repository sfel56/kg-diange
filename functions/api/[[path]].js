export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;

  // 音频流代理
  if (pathname === '/api/stream') {
    const id = url.searchParams.get('id');
    if (!id) return new Response(JSON.stringify({ code: 400, msg: '缺少id参数' }), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    try {
      const params = new URLSearchParams({ apikey: '256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe', id });
      const r = await fetch(`https://cyapi.top/API/kugou_music.php?${params.toString()}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const j = await r.json();
      if (!j.data?.url) throw new Error('未获取到播放地址');
      const playUrl = j.data.url;
      const ar = await fetch(playUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.kugou.com/' }
      });
      if (!ar.ok) throw new Error(`音频获取失败: ${ar.status}`);
      const ct = ar.headers.get('content-type') || 'audio/flac';
      const cl = ar.headers.get('content-length');
      return new Response(ar.body, {
        status: ar.status,
        headers: { 'Content-Type': ct, 'Accept-Ranges': 'bytes', ...(cl ? { 'Content-Length': cl } : {}) }
      });
    } catch (e) {
      console.error('Stream error:', e);
      return new Response(JSON.stringify({ code: 500, msg: '音频加载失败', error: String(e) }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    }
  }

  // 搜索/播放元数据
  const params = new URLSearchParams({
    apikey: '256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe'
  });
  const msg = url.searchParams.get('msg');
  const id = url.searchParams.get('id');
  if (msg) params.append('msg', msg);
  if (id) params.append('id', id);
  const target = `https://cyapi.top/API/kugou_music.php?${params.toString()}`;
  const r = await fetch(target, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const text = await r.text().then(t => t.replace(/http:\/\/(imge\.kugou\.com|singerimg\.kugou\.com)\//g, 'https://$1/'));
  return new Response(text, {
    status: r.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
