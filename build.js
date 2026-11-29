const fs = require('fs');

fs.rmSync('public', { recursive: true, force: true });
fs.mkdirSync('public', { recursive: true });

for (const name of ['index.html', 'styles.css', 'app.js', 'supabase-config.js']) {
  fs.copyFileSync(name, `public/${name}`);
}
fs.cpSync('supabase', 'public/supabase', { recursive: true });

const slug = value => String(value || '').toLowerCase().trim()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'all';

async function loadSeoData() {
  const supabaseUrl = 'https://gqnxcgdbafpxolwxdjhi.supabase.co';
  const key = 'sb_publishable_llBgjN5SeQNFY6PuISG3OA_Y4nD9c7G';
  const response = await fetch(`${supabaseUrl}/rest/v1/videos?select=video_title,Pornstar,tags,preload_image_url,video_link,views,date_added`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!response.ok) return [];
  return response.json();
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}

function createSeoPage(type, name, rows) {
  const s = slug(name);
  const dir = `public/${type}/${s}`;
  fs.mkdirSync(dir, { recursive: true });
  const title = type === 'pornstar' ? `${name} Videos — Frame` : `${name} Videos — Frame`;
  const description = type === 'pornstar'
    ? `Browse ${rows.length} videos featuring ${name}. Watch the latest featured clips, thumbnails, and catalog details.`
    : `Browse ${rows.length} videos tagged ${name}. Discover featured clips, thumbnails, duration, views, and more.`;
  const base = fs.readFileSync('index.html', 'utf8');
  const canonical = `https://meta-video-site.vercel.app/${type}/${s}/`;
  const ogImage = rows[0]?.preload_image_url || '';
  const itemList = rows.slice(0, 20).map((row, index) => ({
    '@type': 'ListItem', position: index + 1,
    url: row.video_link,
    name: row.video_title
  }));
  const structured = JSON.stringify({ '@context':'https://schema.org', '@type':'CollectionPage', name:title, description,
    mainEntity:{ '@type':'ItemList', itemListElement:itemList } });
  let html = base
    .replace('<title>All Videos — Frame</title>', `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace('</head>', `<link rel="canonical" href="${canonical}" /><meta property="og:title" content="${escapeHtml(title)}" /><meta property="og:description" content="${escapeHtml(description)}" /><meta property="og:url" content="${canonical}" /><meta property="og:type" content="website" />${ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : ''}<script type="application/ld+json">${structured}</script></head>`)
    .replace(/href="styles\.css[^\"]*"/, 'href="/styles.css"')
    .replace(/src="supabase-config\.js[^\"]*"/, 'src="/supabase-config.js"')
    .replace(/src="app\.js[^\"]*"/, 'src="/app.js"');
  fs.writeFileSync(`${dir}/index.html`, html);
}

(async () => {
  let rows = [];
  try { rows = await loadSeoData(); } catch (_) {}

  const tags = new Map();
  const pornstars = new Map();
  for (const row of rows) {
    for (const tag of Array.isArray(row.tags) ? row.tags : []) {
      if (!tag) continue;
      const key = String(tag).trim();
      if (!tags.has(key)) tags.set(key, []);
      tags.get(key).push(row);
    }
    const pornstar = row.Pornstar || row.pornstar;
    if (pornstar) {
      const key = String(pornstar).trim();
      if (!pornstars.has(key)) pornstars.set(key, []);
      pornstars.get(key).push(row);
    }
  }

  const urls = ['https://meta-video-site.vercel.app/'];
  for (const [name, matches] of tags) { createSeoPage('tag', name, matches); urls.push(`https://meta-video-site.vercel.app/tag/${slug(name)}/`); }
  for (const [name, matches] of pornstars) { createSeoPage('pornstar', name, matches); urls.push(`https://meta-video-site.vercel.app/pornstar/${slug(name)}/`); }

  fs.writeFileSync('public/robots.txt', 'User-agent: *\nAllow: /\nSitemap: https://meta-video-site.vercel.app/sitemap.xml\n');
  fs.writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url => `<url><loc>${url}</loc><changefreq>daily</changefreq><priority>${url === 'https://meta-video-site.vercel.app/' ? '1.0' : '0.8'}</priority></url>`).join('')}</urlset>`);
})();
