const API_BASE = '';

const api = {
  async parseLink(url) {
    const res = await fetch(`${API_BASE}/api/parse-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    if (!res.ok) throw new Error('解析失败');
    return res.json();
  },

  async fetchRss(url) {
    const res = await fetch(`${API_BASE}/api/fetch-rss`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    if (!res.ok) throw new Error('RSS 抓取失败');
    return res.json();
  }
};

window.api = api;
