// Replace this array with rows fetched from your database. Field names mirror the import spreadsheet.
const fallbackVideos = [
['The Quiet Geometry of a City','03:42','Architecture, Film','2.4M','https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=900&q=85','2025-02-18',96],
['A Day Below the Surface','12:08','Nature, Documentary','864K','https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=900&q=85','2025-01-08',91],
['Notes from the Ceramic Studio','06:17','Art, Design, Craft','521K','https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=900&q=85','2025-02-21',84],
['Sunrise on Route 1','09:24','Travel, Road','1.2M','https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85','2024-12-12',89],
['The Last Repair Shop','18:38','Documentary, Music','3.1M','https://images.unsplash.com/photo-1520523839897-bd0b52f945a0?auto=format&fit=crop&w=900&q=85','2025-02-26',99],
['In Search of Stillness','04:51','Nature, Travel','748K','https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=900&q=85','2025-01-29',87],
['Objects of Desire','07:33','Design, Art','409K','https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&fit=crop&w=900&q=85','2025-02-09',77],
['Tokyo at Blue Hour','11:12','Travel, City','1.8M','https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?auto=format&fit=crop&w=900&q=85','2025-02-25',94],
['The Language of Flowers','05:09','Nature, Art','630K','https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=85','2025-01-14',80],
['A Modernist Home in Mexico','14:22','Architecture, Travel','945K','https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=900&q=85','2025-02-23',92],
['The Deep End','08:45','Nature, Documentary','1.1M','https://images.unsplash.com/photo-1560275619-4662e36fa65c?auto=format&fit=crop&w=900&q=85','2024-11-19',81],
['Form Follows Feeling','04:06','Design, Craft','387K','https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=85','2025-02-06',76],
['After the Rain','06:49','Nature, City','712K','https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=85','2025-02-03',85],
['An Analog Summer','10:01','Film, Travel','1.4M','https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=900&q=85','2025-02-11',88]
].map(([video_title,duration,tags,views,preload_image_url,date_added,trending],i)=>({video_id:i+1,video_link:'#',duration,video_title,views,liked_by:Math.floor(2500+i*318),tags:tags.split(', '),preload_image_url,date_added,trending}));
let videos = [];

function formatViews(views) { return views >= 1000000 ? `${(views / 1000000).toFixed(views % 1000000 ? 1 : 0)}M` : views >= 1000 ? `${Math.round(views / 1000)}K` : String(views); }
function normalizeVideo(row) {
  const views = Number(row.views || 0);
  const likes = Number(row.liked_by || 0);
  const ageDays = Math.max(1, (Date.now() - new Date(row.date_added).getTime()) / 86400000);
  // Normalized ranking: recent view velocity (50%), engagement rate (30%), and freshness (20%).
  const trending = (views / ageDays) * .5 + (likes / Math.max(views, 1)) * 100000 * .3 + (1 / Math.sqrt(ageDays)) * 100000 * .2;
  return { ...row, views: formatViews(views), tags: Array.isArray(row.tags) ? row.tags : String(row.tags || '').split(',').map(t => t.trim()).filter(Boolean), trending };
}
async function loadSupabaseVideos() {
  const config = window.SUPABASE_CONFIG;
  if (!config?.url || !config?.anonKey || !window.supabase) {
    videos = [];
    return;
  }
  try {
    const client = window.supabase.createClient(config.url, config.anonKey);
    const { data, error } = await client
      .from('videos')
      .select('video_id, video_link, duration, video_title, views, liked_by, tags, preload_image_url, date_added')
      .order('date_added', { ascending: false });
    if (error) throw error;

    videos = (data || []).map(normalizeVideo);

    client.channel('videos-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'videos' }, () => loadSupabaseVideos())
      .subscribe();
  } catch (error) {
    console.warn('Supabase catalog unavailable.', error.message);
    videos = [];
  }
}

const $=s=>document.querySelector(s), grid=$('#video-grid'), search=$('#search'); let page=1;
const params=()=>new URLSearchParams(location.search);
const mins=d=>{const [m,s]=d.split(':').map(Number);return m*60+s};
const viewNum=v=>parseFloat(v)*(v.includes('M')?1e6:v.includes('K')?1e3:1);
function state(){let p=params();return {q:p.get('q')||'',category:p.get('category')||'',feed:p.get('feed')||'',sort:p.get('sort')||$('#sort').value||'featured'}}
function setUrl(changes={}){let p=params();Object.entries(changes).forEach(([k,v])=>v?p.set(k,v):p.delete(k)); history.pushState({},'',`${location.pathname}?${p}`); page=1; render()}
function titleCase(s){return s.replace(/\b\w/g,c=>c.toUpperCase())}
function filtered(){let {q,category,feed,sort}=state(), term=q.toLowerCase();let results=videos.filter(v=>(!term||v.video_title.toLowerCase().includes(term)||v.tags.join(' ').toLowerCase().includes(term))&&(!category||v.tags.map(x=>x.toLowerCase()).includes(category.toLowerCase())));let by={views:(a,b)=>viewNum(b.views)-viewNum(a.views),recent:(a,b)=>new Date(b.date_added)-new Date(a.date_added),short:(a,b)=>mins(a.duration)-mins(b.duration),long:(a,b)=>mins(b.duration)-mins(a.duration),trending:(a,b)=>b.trending-a.trending,top:(a,b)=>viewNum(b.views)-viewNum(a.views)};return results.sort(by[sort]||by[feed]||((a,b)=>b.trending-a.trending))}
function card(v){return `<a class="video-card" href="${v.video_link}" aria-label="Watch ${v.video_title}"><div class="thumb"><img src="${v.preload_image_url}" loading="lazy" alt="" /><span class="duration">${v.duration}</span></div><div class="video-info"><h2>${v.video_title}</h2><p>${v.views} views</p></div></a>`}
function render(){let s=state(), results=filtered(); $('#sort').value=s.sort; let heading=s.q?`Search Results for “${s.q}”`:s.category?titleCase(s.category):s.feed==='trending'?'Trending':s.feed==='top'?'Top Videos':s.feed==='views'?'Most Viewed':'All Videos';document.title=`${heading} — Frame`;$('#page-title').textContent=heading;$('#result-count').textContent=`${results.length} ${results.length===1?'selected work':'selected works'}`;$('#filter-summary').textContent=s.category?`Category: ${titleCase(s.category)}`:s.q?`Matching “${s.q}”`:'Showing everything';grid.innerHTML=results.slice(0,page*12).map(card).join('');$('#empty-state').hidden=results.length>0;$('#load-more').style.display=results.length>page*12?'block':'none';document.querySelectorAll('.nav-row a').forEach(a=>a.classList.toggle('active',(a.dataset.filter==='all'&&!s.feed&&!s.category&&!s.q)||a.dataset.filter===s.feed))}
function categories(){let tags=[...new Set(videos.flatMap(v=>v.tags))].sort();$('#category-list').innerHTML=tags.map(t=>`<a href="?category=${encodeURIComponent(t.toLowerCase())}">${t}</a>`).join('')}
function suggestions(){let q=search.value.trim().toLowerCase(), box=$('#suggestions');if(!q){box.classList.remove('visible');return}let matches=videos.filter(v=>v.video_title.toLowerCase().includes(q)||v.tags.join(' ').toLowerCase().includes(q)).slice(0,5);box.innerHTML=matches.map(v=>`<button class="suggestion" data-q="${v.video_title}"><span>${v.video_title}</span><small>${v.tags[0]}</small></button>`).join('')||'<div class="suggestion">No matching videos</div>';box.classList.add('visible')}
search.addEventListener('input',suggestions);search.addEventListener('keydown',e=>{if(e.key==='Enter'){setUrl({q:search.value.trim(),category:''});$('#suggestions').classList.remove('visible')}});$('#suggestions').addEventListener('click',e=>{let b=e.target.closest('[data-q]');if(b){search.value=b.dataset.q;setUrl({q:b.dataset.q,category:''});$('#suggestions').classList.remove('visible')}});$('#sort').addEventListener('change',e=>setUrl({sort:e.target.value}));$('#load-more').addEventListener('click',()=>{page++;render()});$('#clear-search').addEventListener('click',()=>{history.pushState({},'',location.pathname);search.value='';render()});$('#category-button').addEventListener('click',()=>{$('#category-list').classList.toggle('open');$('#category-button').setAttribute('aria-expanded',$('#category-list').classList.contains('open'))});$('#theme-toggle').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem('frame-theme',document.body.classList.contains('dark')?'dark':'light')});if(localStorage.getItem('frame-theme')==='dark')document.body.classList.add('dark');window.addEventListener('popstate',render);document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus()}});loadSupabaseVideos().finally(()=>{categories();render()});
