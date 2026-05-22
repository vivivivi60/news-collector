const https = require('https');
const http = require('http');
const cheerio = require('cheerio');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', async () => {
    try {
      const { url } = JSON.parse(body);
      if (!url) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'URL is required' }));
        return;
      }

      const html = await fetchHtml(url);
      const $ = cheerio.load(html);

      const result = {
        title: getMeta($, 'og:title') || $('title').text() || '',
        description: getMeta($, 'og:description') || getMeta($, 'description') || '',
        image: getMeta($, 'og:image') || '',
        siteName: getMeta($, 'og:site_name') || new URL(url).hostname
      };

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
  });
};

function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, { timeout: 10000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchHtml(new URL(res.headers.location, url).href).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => reject(new Error('Request timeout')));
  });
}

function getMeta($, property) {
  const attr = property.startsWith('og:') ? 'property' : 'name';
  return $(`meta[${attr}="${property}"]`).attr('content') || '';
}
