export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname;

  const commonHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (pathname === '/api/stream') {
    const id = url.searchParams.get('id');
    if (!id) return new Response(JSON.stringify({ code: 400, msg: '缺少id参数' }), { status: 400, headers: commonHeaders });
    try {
      const params = new URLSearchParams({ apikey: '256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe', id });
      const r = await fetch(`https://cyapi.top/API/kugou_music.php?${params.toString()}`, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
        signal: AbortSignal.timeout(10000)
      });
      const j = await r.json();
      if (!j.data?.url) throw new Error('未获取到播放地址');
      const playUrl = j.data.url;
      const ar = await fetch(playUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.kugou.com/'
        }
      });
      if (!ar.ok) throw new Error(`音频获取失败: ${ar.status}`);
      const ct = ar.headers.get('content-type') || 'audio/flac';
      const cl = ar.headers.get('content-length');
      return new Response(ar.body, {
        status: ar.status,
        headers: {
          'Content-Type': ct,
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
          ...(cl ? { 'Content-Length': cl } : {}),
        }
      });
    } catch (e) {
      console.error('Stream error:', e);
      return new Response(JSON.stringify({ code: 500, msg: '音频加载失败', error: String(e) }), { status: 500, headers: commonHeaders });
    }
  }

  const params = new URLSearchParams({
    apikey: '256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe'
  });
  const msg = url.searchParams.get('msg');
  const id = url.searchParams.get('id');
  if (msg) params.append('msg', msg);
  if (id) params.append('id', id);
  const target = `https://cyapi.top/API/kugou_music.php?${params.toString()}`;
  try {
    const r = await fetch(target, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
      signal: AbortSignal.timeout(10000)
    });
    const text = await r.text().then(t => t.replace(/http:\/\/(imge\.kugou\.com|singerimg\.kugou\.com)\//g, 'https://$1/'));
    return new Response(text, {
      status: r.status,
      headers: commonHeaders
    });
  } catch (e) {
    console.error('API error:', e);
    return new Response(JSON.stringify({ code: 500, msg: 'API请求失败', error: String(e) }), { status: 500, headers: commonHeaders });
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    }
  });
}
