import {readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, renameSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {APPS, TOOLS} from '../src/data/apps';
import {PROJECTS} from '../src/data/projects';
import {WORKS} from '../src/data/works';
import {FEATURED, FEATURED_DESCRIPTION} from '../src/data/featured';
import {EVENTS} from '../src/data/events';
import {LINKS} from '../src/data/links';

const origin='https://harys.is-a.dev';
const escape=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const link=(text:string,url:string)=>`<a href="${escape(url.startsWith('#')?'/'+url.slice(1):url)}">${escape(text)}</a>`;
const article=(card:any)=>`<article><h2>${escape(card.n)}</h2><p>${escape(card.tag||'')}</p>${card.image?`<img src="${escape(card.image)}" alt="${escape(card.imageAlt)}" width="1120" height="700" loading="lazy" style="max-width:100%;height:auto">`:''}${card.d.map((p:string)=>`<p>${escape(p)}</p>`).join('')}${card.role?`<p>${escape(card.role)}</p>`:''}${(card.chips||[]).length?`<p>${card.chips.map(escape).join(' · ')}</p>`:''}<p>${(card.l||[[card.cta,card.url]]).map(([text,url]:string[])=>link(text,url)).join(' · ')}</p></article>`;
const raw=(page:string)=>readFileSync(`src/pages/html/${page}.html`,'utf8').replace(/<button\b[^>]*data-open="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g,'<a href="/$1">$2</a>');
const tools=TOOLS.map(([slug,title])=>`<article><h2>${link(String(title),'/tool/'+slug)}</h2><p>${escape(title)} - a free browser tool by Harys.</p></article>`).join('');
const events=EVENTS.map(([id,title,description])=>`<article><h2>${link(title,'/'+id)}</h2><p>${escape(description)}</p></article>`).join('');
const games='<h1>Games</h1><p>Three small games for a break. Play with keyboard or touch.</p>'+[['snake','Snake'],['dino','Dino Run'],['traffic','Traffic Run']].map(([id,title])=>`<p>${link(title,'/game/'+id)}</p>`).join('');

type ShareCard = {
  title: string;
  description: string;
  links: [string, string][];
};

const shareCards: Record<string, ShareCard> = {
  contact: {
    title: 'Contact',
    description: 'Collaboration, questions or just saying hello.\n\nEmail is the best way to reach me.\n\n`contact@harys.is-a.dev`',
    links: [
      ['Discord', 'https://discord.com/users/1203357768610746385'],
      ['Email', '/contact'],
      ['GitHub', 'https://github.com/harys722/'],
      ['Links', '/links'],
    ],
  },
  projects: {
    title: 'Projects by Harys',
    description: "A few things I've built, including Free Domains, Profilie, and GitHub DevInsights.",
    links: [['View projects', '/projects'], ['GitHub', 'https://github.com/harys722/'], ['About', '/about']],
  },
  featured: {
    title: 'Featured projects',
    description: FEATURED_DESCRIPTION,
    links: [['Explore featured projects', '/featured'], ['My projects', '/projects']],
  },
  tools: {
    title: 'Free browser tools',
    description: 'Build a Discord embed, generate a timestamp, or try one of my other free browser tools.',
    links: [['Browse tools', '/tools'], ['Embed Builder', '/tool/discord-embed-builder'], ['Timestamp Generator', '/tool/timestamp-generator']],
  },
};

const discordTag = /<script id="discord:component-embed" type="application\/json">([\s\S]*?)<\/script>/;

export function prerender(){
  const shell=readFileSync('dist/index.html','utf8');
  const rootEmbed = shell.match(discordTag);
  if (!rootEmbed) throw new Error('Missing root Discord card in index.html');
  const embeds = new Map<string, string>();
  for (const [name, card] of Object.entries(shareCards)) {
    const payload = JSON.parse(rootEmbed[1]);
    const components = payload.component.components;
    const section = components.find(part => part.type === 9);
    section.components = [{type: 10, content: '# ' + card.title + '\n' + card.description}];
    const actions = components.find(part => part.type === 1);
    actions.components = card.links.map(([label, href]) => ({
      type: 2, style: 5, label, url: new URL(href, origin).href,
    }));
    const json = JSON.stringify(payload).replace(/</g, '\\u003c');
    embeds.set(name, `<script id="discord:component-embed" type="application/json">${json}</script>`);
  }
  const content:Record<string,string>={
    '':raw('about')+'<h2>Projects</h2>'+PROJECTS.map(article).join('')+'<h2>Free tools</h2>'+tools,
    about:raw('about'),contact:raw('contact'),servers:raw('servers'),tools:raw('tools')+tools,
    projects:'<h1>Projects</h1>'+PROJECTS.map(article).join(''),works:'<h1>Works</h1>'+WORKS.map(article).join(''),
    featured:'<h1>Featured Projects</h1>'+FEATURED.map(article).join(''),events:'<h1>Events</h1>'+events,
    links:'<h1>Find Harys elsewhere</h1>'+LINKS.map(([name,handle,url])=>`<p>${link(name+' '+handle,url)}</p>`).join(''),games,
    welcome:raw('about'),time:'<h1>My Time</h1><p>Harys is based in Karachi, Pakistan (UTC+5).</p>',
    calendar:'<h1>Gregorian and Hijri Calendar</h1><p>Browse Gregorian months with corresponding Hijri dates. Hijri dates use the Umm al-Qura calendar; local moon sightings may differ. The calendar works offline after an initial visit.</p>',
    settings:'<h1>Desktop settings</h1><p>Customize your cursor, animations, clock and Discord status card.</p>'
  };
  for(const [id,app] of Object.entries(APPS)){
    if(id.startsWith('tool/'))content[id]=`<h1>${escape(app.t)}</h1><p>A free browser tool by Harys.</p><p>${link('Open standalone tool',String(app.src))}</p>`;
    if(id.startsWith('event/'))content[id]=`<h1>${escape(app.t)}</h1><p>Automatic annual countdown using estimated Umm al-Qura calendar dates. Local moon sightings may differ.</p><p>${link('Open standalone tracker',String(app.src))}</p>`;
    if(id.startsWith('game/'))content[id]=`<h1>${escape(app.t)}</h1><p>A free offline-friendly game on Harys' desktop.</p>${games}`;
  }
  const nav='<nav aria-label="Portfolio">'+['about','projects','works','tools','events','games','contact','links'].map(id=>link(APPS[id].t,'/'+id)).join(' ')+'</nav>';
  function document(id:string,body:string,noindex=false){
    const title=id==='404'?'Page not found - Harys':id?APPS[id]?.t+' - Harys':'Harys';
    const card = shareCards[id];
    const description=id==='404'?'This page could not be found on Harys’ desktop.':card?card.description.replace(/`/g,'').replace(/\s+/g,' '):id?`${APPS[id]?.t} on Harys’ desktop portfolio. Projects, free tools and open-source work.`:"Hi, I'm Harys, a software developer who loves coding and web development. I'm still studying, so I'm always learning something new.";
    const socialTitle = card?.title ?? (id ? title : 'Harys - Software developer');
    const url=origin+(id&&id!=='404'?'/'+id:'/');
    const embed = embeds.get(id.startsWith('tool/') ? 'tools' : id) ?? rootEmbed[0];
    return shell.replace(discordTag, () => embed).replace(/<title>[\s\S]*?<\/title>/,`<title>${escape(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/,`$1${escape(description)}`)
      .replace(/(<meta property="og:title" content=")[^"]*/,`$1${escape(socialTitle)}`)
      .replace(/(<meta property="og:description" content=")[^"]*/,`$1${escape(description)}`)
      .replace(/(<meta name="twitter:title" content=")[^"]*/,`$1${escape(socialTitle)}`)
      .replace(/(<meta name="twitter:description" content=")[^"]*/,`$1${escape(description)}`)
      .replace(/(<meta property="og:url" content=")[^"]*/,`$1${url}`)
      .replace('</head>',`<link rel="canonical" href="${url}"><meta property="og:type" content="website">${noindex?'<meta name="robots" content="noindex,follow">':''}<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Person',name:'Harys',url:origin,sameAs:LINKS.map(l=>l[2])}).replace(/</g,'\\u003c')}</script></head>`)
      .replace(/<noscript>[\s\S]*?<\/noscript>/,'')
      .replace('<div id="root"></div>',`<main id="page-content">${nav}${body}<noscript><p>Enable JavaScript to use the desktop windows and interactive features.</p></noscript></main><div id="root"></div>`);
  }
  for(const [id,body] of Object.entries(content)){
    const file=id?'dist/'+id+'.html':'dist/index.html';mkdirSync(dirname(file),{recursive:true});
    const page = document(id, body, ['settings','welcome','time'].includes(id));
    writeFileSync(file, page);

    // Tool and event HTML can also be shared directly, outside the desktop.
    const standalone = APPS[id]?.src;
    if (standalone) {
      const path = 'dist' + standalone;
      const source = readFileSync(path, 'utf8');
      if (discordTag.test(source)) continue;
      const head = page.slice(0, page.indexOf('</head>'));
      const tags = head.match(/<meta (?:property="og:|name="twitter:)[^>]+>/g) ?? [];
      const shareUrl = origin + standalone.replace(/\.html$/, '');
      const socialHead = tags.map(tag => tag.includes('property="og:url"')
        ? `<meta property="og:url" content="${escape(shareUrl)}">` : tag);
      socialHead.push(head.match(discordTag)![0]);
      writeFileSync(path, source.replace('</head>', () => socialHead.join('\n') + '\n</head>'));
    }
  }
  writeFileSync('dist/404.html',document('404','<h1>404 · Page not found</h1><p>This address does not lead to a page on my desktop.</p><p><a href="/">Back to desktop</a></p>',true));
  const urls=Object.keys(content).filter(id=>!['settings','welcome','time'].includes(id));
  writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(id=>`<url><loc>${origin}${id?'/'+id:'/'}</loc></url>`).join('')+'</urlset>');
  writeFileSync('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  // An older worker can still control an open tab. Give each standalone script
  // and stylesheet a content-based filename so it cannot return an older file
  // for newly served HTML. The source pages still own just HTML, CSS and JS.
  const assetNames=new Map<string,string>();
  for(const kind of ['css','js'])for(const name of readdirSync('dist/assets/'+kind)){
    if(!name.endsWith('.'+kind))continue;
    const file='dist/assets/'+kind+'/'+name;
    const hash=createHash('sha256').update(readFileSync(file)).digest('hex').slice(0,12);
    const original='/assets/'+kind+'/'+name;
    const versioned=original.replace(/\.(css|js)$/,'.'+hash+'.$1');
    renameSync(file,'dist'+versioned);assetNames.set(original,versioned);
  }
  const rewritePages=(directory:string)=>{
    for(const name of readdirSync(directory)){
      const file=join(directory,name);
      if(statSync(file).isDirectory()){rewritePages(file);continue}
      if(!name.endsWith('.html'))continue;
      const relative=file.replaceAll('\\','/').slice(5);
      const html=readFileSync(file,'utf8').replace(/((?:src|href)=["'])([^"']+)(["'])/g,(match,prefix,url,suffix)=>{
        const resolved=new URL(url,origin+'/'+relative),path=resolved.pathname;
        return resolved.origin===origin&&assetNames.has(path)?prefix+assetNames.get(path)+suffix:match;
      });
      writeFileSync(file,html);
    }
  };
  rewritePages('dist');
  // Every build gets an atomic, content-derived offline cache. Never cache API calls,
  // external responses, user input or credentials.
  const walk=(dir:string):string[]=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?walk(path):[path.replaceAll('\\','/')];});
  const files=walk('dist').filter(path=>!['dist/sw.js','dist/404.html'].includes(path));
  const workerSource=readFileSync('public/sw.js','utf8');
  const version=createHash('sha256').update(workerSource).update(files.map(path=>path+readFileSync(path)).join('')).digest('hex').slice(0,16);
  const worker=workerSource.replace("'desktop-dev'",JSON.stringify('harys-desktop-'+version)).replace('const PRECACHE = [];','const PRECACHE = '+JSON.stringify(files.map(path=>'/'+path.slice(5)))+';');
  writeFileSync('dist/sw.js',worker);
  console.log(`Prerendered ${Object.keys(content).length} desktop routes; offline cache ${version}.`);
}
