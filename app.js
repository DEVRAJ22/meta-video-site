// Supabase is the only catalog source; fallback sample data is intentionally disabled.
let videos = [];

function formatViews(views) { return views >= 1000000 ? `${(views / 1000000).toFixed(views % 1000000 ? 1 : 0)}M` : views >= 1000 ? `${Math.round(views / 1000)}K` : String(views); }
function normalizeVideo(row) {
  const views = Number(row.views || 0);
  const ageDays = Math.max(1, (Date.now() - new Date(row.date_added).getTime()) / 86400000);
  // Ranking uses view velocity and freshness.
  const trending = (views / ageDays) * .7 + (1 / Math.sqrt(ageDays)) * 100000 * .3;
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
      .select('video_link, duration, video_title, views, Pornstar, tags, preload_image_url, date_added')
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
function state(){let p=params();return {q:p.get('q')||'',category:p.get('category')||'',pornstar:p.get('pornstar')||'',feed:p.get('feed')||'',sort:p.get('sort')||$('#sort').value||'featured'}}
function setUrl(changes={}){let p=params();Object.entries(changes).forEach(([k,v])=>v?p.set(k,v):p.delete(k)); history.pushState({},'',`${location.pathname}?${p}`); page=1; render()}
function titleCase(s){return s.replace(/\b\w/g,c=>c.toUpperCase())}
function filtered(){let {q,category,pornstar,feed,sort}=state(), term=q.toLowerCase();let results=videos.filter(v=>(!term||v.video_title.toLowerCase().includes(term)||v.tags.join(' ').toLowerCase().includes(term)||String(v.Pornstar||v.pornstar||'').toLowerCase().includes(term))&&(!category||v.tags.map(x=>x.toLowerCase()).includes(category.toLowerCase()))&&(!pornstar||String(v.Pornstar||v.pornstar||'').toLowerCase()===pornstar.toLowerCase()));let by={views:(a,b)=>viewNum(b.views)-viewNum(a.views),recent:(a,b)=>new Date(b.date_added)-new Date(a.date_added),short:(a,b)=>mins(a.duration)-mins(b.duration),long:(a,b)=>mins(b.duration)-mins(a.duration),trending:(a,b)=>b.trending-a.trending,top:(a,b)=>viewNum(b.views)-viewNum(a.views)};return results.sort(by[sort]||by[feed]||((a,b)=>b.trending-a.trending))}
function card(v){const pornstar=v.Pornstar||v.pornstar||'';return `<a class="video-card" href="${v.video_link}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${v.video_title}" title="${v.video_title}"><div class="thumb"><img src="${v.preload_image_url}" loading="lazy" alt="${v.video_title}" /><span class="duration">${v.duration}</span></div><div class="video-info"><h2 title="${v.video_title}">${v.video_title}</h2><div class="video-meta">${pornstar?`<p class="pornstar">${pornstar}</p>`:''}<p class="views">${v.views} views</p></div></div></a>`}
function render(){let s=state(), results=filtered(); $('#sort').value=s.sort; let heading=s.q?`Search Results for “${s.q}”`:s.category?titleCase(s.category):s.feed==='trending'?'Trending':s.feed==='top'?'Top Videos':s.feed==='views'?'Most Viewed':'All Videos';document.title=`${heading} — Frame`;$('#page-title').textContent=heading;$('#result-count').textContent=`${results.length} ${results.length===1?'selected work':'selected works'}`;$('#filter-summary').textContent=s.category?`Category: ${titleCase(s.category)}`:s.q?`Matching “${s.q}”`:'Showing everything';grid.innerHTML=results.slice(0,page*12).map(card).join('');$('#empty-state').hidden=results.length>0;document.querySelectorAll('.nav-row a').forEach(a=>a.classList.toggle('active',(a.dataset.filter==='all'&&!s.feed&&!s.category&&!s.q)||a.dataset.filter===s.feed))}
function categories(){let tags=[...new Set(videos.flatMap(v=>v.tags))].sort();$('#category-list').innerHTML=tags.map(t=>{const slug=t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return `<a href="/tag/${slug}/">${t}</a>`}).join('')}
function pornstars(){let names=[...new Set(videos.map(v=>v.Pornstar||v.pornstar).filter(Boolean))].sort((a,b)=>a.localeCompare(b));$('#pornstar-list').innerHTML=names.map(name=>{const slug=name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return `<a href="/pornstar/${slug}/">${name}</a>`}).join('')}

function suggestions(){let q=search.value.trim().toLowerCase(), box=$('#suggestions');if(!q){box.classList.remove('visible');return}let tags=[...new Set(videos.flatMap(v=>v.tags).filter(tag=>tag.toLowerCase().includes(q)))].slice(0,5);box.innerHTML=tags.map(tag=>`<button class="suggestion" data-q="${tag}"><span>${tag}</span></button>`).join('')||'<div class="suggestion">No matching tags</div>';box.classList.add('visible')}
search.addEventListener('input',suggestions);
search.addEventListener('keydown',e=>{if(e.key==='Enter'){setUrl({q:search.value.trim(),category:''});$('#suggestions').classList.remove('visible')}});
$('#suggestions').addEventListener('click',e=>{let b=e.target.closest('[data-q]');if(b){search.value=b.dataset.q;setUrl({q:b.dataset.q,category:''});$('#suggestions').classList.remove('visible')}});
$('#sort').addEventListener('change',e=>setUrl({sort:e.target.value}));
$('#clear-search').addEventListener('click',()=>{history.pushState({},'',location.pathname);search.value='';render()});
$('#category-button').addEventListener('click',()=>{$('#category-list').classList.toggle('open');$('#category-button').setAttribute('aria-expanded',$('#category-list').classList.contains('open'))});
$('#pornstar-button')?.addEventListener('click',()=>{
  $('#pornstar-list')?.classList.toggle('open');
  $('#pornstar-button')?.setAttribute('aria-expanded',$('#pornstar-list')?.classList.contains('open')?'true':'false');
});
const existingThemeToggle=$('#theme-toggle');
if(existingThemeToggle)existingThemeToggle.remove();
window.addEventListener('popstate',render);
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus()}});
loadSupabaseVideos().finally(()=>{categories();pornstars();render()});
let loadingMore=false;
window.addEventListener('scroll',()=>{
  if(loadingMore)return;
  const results=filtered();
  if(page*12>=results.length)return;
  if(window.innerHeight+window.scrollY>=document.body.offsetHeight-500){
    loadingMore=true;page++;render();loadingMore=false;
  }
});

const columnSlider=$('#columns'), columnValue=$('#columns-value');
function applyColumns(value){
  document.documentElement.style.setProperty('--columns',value);
  if(columnValue)columnValue.textContent=value;
  localStorage.setItem('frame-columns',value);
}
if(columnSlider){
  const savedColumns=localStorage.getItem('frame-columns')||'4';
  columnSlider.value=savedColumns;
  applyColumns(savedColumns);
  columnSlider.addEventListener('input',e=>applyColumns(e.target.value));
}

document.body.classList.add('dark');
const backToTop=$('#back-to-top');
if(backToTop){
  window.addEventListener('scroll',()=>backToTop.classList.toggle('visible',window.scrollY>500));
  backToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
}

// Close search and category popovers on outside interaction.
document.addEventListener('click',e=>{
  const searchWrap=e.target.closest('.search-wrap');
  if(!searchWrap)$('#suggestions')?.classList.remove('visible');
  const categoryMenu=e.target.closest('.category-menu');
  if(!categoryMenu){
    $('#category-list')?.classList.remove('open');
    $('#category-button')?.setAttribute('aria-expanded','false');
  }
  const pornstarMenu=e.target.closest('.pornstar-menu');
  if(!pornstarMenu){
    $('#pornstar-list')?.classList.remove('open');
    $('#pornstar-button')?.setAttribute('aria-expanded','false');
  }
});

// Keyboard navigate tag suggestions with arrow keys and Enter.
let suggestionIndex=-1;
search.addEventListener('keydown',e=>{
  const items=[...document.querySelectorAll('.suggestion[data-q]')];
  if(!items.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.prevent.preventDefault?.();
    e.preventDefault();
    suggestionIndex=(suggestionIndex+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
    items.forEach((item,i)=>item.classList.toggle('selected',i===suggestionIndex));
  }
  if(e.key==='Enter'&&suggestionIndex>=0){
    e.preventDefault();
    search.value=items[suggestionIndex].dataset.q;
    setUrl({q:search.value,category:''});
    $('#suggestions').classList.remove('visible');
    suggestionIndex=-1;
  }
});

const seoPath=location.pathname.match(/^\/(tag|pornstar)\/([^/]+)/);
if(seoPath){
  const value=decodeURIComponent(seoPath[2]).replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  history.replaceState({},'',`?${seoPath[1]==='tag'?'category':'pornstar'}=${encodeURIComponent(value)}`);
  document.title=seoPath[1]==='pornstar'?`${value} Pornstar Videos — Frame`:`${value} Videos — Frame`;
  let meta=document.querySelector('meta[name="description"]');
  if(!meta){meta=document.createElement('meta');meta.name='description';document.head.appendChild(meta)}
  meta.content=seoPath[1]==='pornstar'?`Watch ${value} videos, newest clips, thumbnails, duration, and views.`:`Browse ${value} videos, thumbnails, duration, views, and featured clips.`;
}
