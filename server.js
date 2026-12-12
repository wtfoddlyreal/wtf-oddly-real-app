import { createYoutubeSync } from './youtube-sync.js';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const dataDir = path.join(__dirname, 'data');
const dbFile = path.join(dataDir, 'db.json');
fs.mkdirSync(dataDir, { recursive: true });

const seed = {
  mysteries: [
    {id:'gloria-ramirez', title:'The Woman Who Made a Hospital Staff Collapse', date:'1994-02-19', year:1994, location:'Riverside, California', status:'Cause disputed', summary:'A 31-year-old patient arrived critically ill. Within minutes, several hospital workers became sick too. Witnesses reported an unusual sheen on her skin and a strange odor around her.', videoUrl:'https://www.youtube.com/@wtfoddlyreal'},
    {id:'mary-celeste', title:'The Ship That Was Found Empty', date:'1872-12-04', year:1872, location:'Atlantic Ocean', status:'Unsolved', summary:'The Mary Celeste was discovered adrift with its cargo largely intact but its crew missing. The disappearance remains one of maritime history’s strangest mysteries.', videoUrl:'https://www.youtube.com/@wtfoddlyreal'},
    {id:'dyatlov', title:'The Hikers Who Left Their Tent', date:'1959-02-02', year:1959, location:'Ural Mountains', status:'Cause debated', summary:'A group of hikers died after abandoning their tent in winter conditions. Later investigations produced competing explanations for the tragedy.', videoUrl:'https://www.youtube.com/@wtfoddlyreal'},
    {id:'wow-signal', title:'The Signal That Lasted 72 Seconds', date:'1977-08-15', year:1977, location:'Ohio, USA', status:'Unexplained', summary:'A radio telescope detected a remarkably strong, narrowband signal that lasted 72 seconds. It was never conclusively detected again.', videoUrl:'https://www.youtube.com/@wtfoddlyreal'}
  ],
  theories: [
    {id:'t1', mysteryId:'gloria-ramirez', text:'A chemical reaction or contamination could have caused a chain reaction in the ER.', name:'Anonymous', votes:17, createdAt:'2026-08-21T20:00:00Z'},
    {id:'t2', mysteryId:'gloria-ramirez', text:'There may have been an environmental factor nobody identified at the time.', name:'Anonymous', votes:11, createdAt:'2026-08-21T20:05:00Z'}
  ],
  suggestions: [
    {id:'s1', text:'What really happened at Dyatlov Pass?', votes:12, createdAt:'2026-08-21T20:00:00Z'},
    {id:'s2', text:'Strangest unsolved 911 calls', votes:8, createdAt:'2026-08-21T20:10:00Z'}
  ],
  polls: {},
  streaks: {}
};

if(!fs.existsSync(dbFile)) fs.writeFileSync(dbFile, JSON.stringify(seed, null, 2));
function load(){ try{return JSON.parse(fs.readFileSync(dbFile,'utf8'));}catch{return JSON.parse(JSON.stringify(seed));} }
function save(db){ fs.writeFileSync(dbFile, JSON.stringify(db,null,2)); }
function today(){ return new Date().toISOString().slice(0,10); }
function dailyMystery(db){ const idx=Math.floor(Date.parse(today())/86400000)%db.mysteries.length; return db.mysteries[idx]; }
function safeText(v,max=500){ return String(v??'').trim().slice(0,max); }
function parseCookies(req){ const out={}; const raw=req.headers.cookie||''; for(const part of raw.split(';')){ const i=part.indexOf('='); if(i<0) continue; out[part.slice(0,i).trim()]=decodeURIComponent(part.slice(i+1)); } return out; }
function setAuthCookies(res,session){
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const opts = `; Path=/; HttpOnly; SameSite=Lax${secure}`;
  if(session?.access_token) res.setHeader('Set-Cookie', [`wtf_access=${encodeURIComponent(session.access_token)}${opts}; Max-Age=${Math.max(60, session.expires_in||3600)}`, `wtf_refresh=${encodeURIComponent(session.refresh_token||'')}${opts}; Max-Age=2592000`]);
}
function clearAuthCookies(res){ const secure=process.env.NODE_ENV==='production'?'; Secure':''; res.setHeader('Set-Cookie',[`wtf_access=; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=0`,`wtf_refresh=; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=0`]); }
const supabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
async function sbFetch(url, options={}){
  const h={...(options.headers||{}), apikey:process.env.SUPABASE_ANON_KEY};
  return fetch(`${process.env.SUPABASE_URL}${url}`, {...options, headers:h});
}
async function sbServiceFetch(pathname, options={}){
  const h={...(options.headers||{}), apikey:process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization:`Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`};
  return fetch(`${process.env.SUPABASE_URL}${pathname}`, {...options, headers:h});
}
async function refreshSupabase(req,res){
  if(!supabaseConfigured) return null;
  const cookies=parseCookies(req); const refresh=cookies.wtf_refresh; if(!refresh) return null;
  const r=await sbFetch('/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:refresh})});
  if(!r.ok) return null; const session=await r.json(); setAuthCookies(res,session); return session;
}
async function getSupabaseUser(req,res){
  if(!supabaseConfigured) return null;
  let access=parseCookies(req).wtf_access;
  if(!access){ const session=await refreshSupabase(req,res); access=session?.access_token; }
  if(!access) return null;
  let r=await sbFetch('/auth/v1/user',{headers:{Authorization:`Bearer ${access}`}});
  if(r.status===401){ const session=await refreshSupabase(req,res); access=session?.access_token; if(!access) return null; r=await sbFetch('/auth/v1/user',{headers:{Authorization:`Bearer ${access}`}}); }
  if(!r.ok) return null; return r.json();
}
async function getProfile(userId){
  if(!supabaseConfigured) return null;
  const r=await sbServiceFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,username,created_at,current_streak,best_streak,last_checkin,avatar_url,bio,preferred_language`);
  if(!r.ok) return null; const rows=await r.json(); return rows[0]||null;
}
async function ensureProfile(user){
  if(!supabaseConfigured || !user?.id) return null;
  const existing=await getProfile(user.id); if(existing) return existing;
  const meta=user.user_metadata||{}; const username=safeText(meta.username||user.email?.split('@')[0]||'WTFUser',24).replace(/[^a-zA-Z0-9_\-]/g,'')||'WTFUser';
  const r=await sbServiceFetch('/rest/v1/profiles',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify([{id:user.id,username,current_streak:0,best_streak:0,last_checkin:null}])});
  if(!r.ok){ return getProfile(user.id); } const rows=await r.json(); return rows[0];
}
const app=express();
app.use(express.json({limit:'200kb'}));
app.use(express.static(publicDir));

app.get('/api/health',(req,res)=>res.json({ok:true,supabaseConfigured}));
app.get('/api/mystery',(req,res)=>{const db=load();res.json({mystery:dailyMystery(db)});});
app.get('/api/theories',(req,res)=>{const db=load();const mysteryId=safeText(req.query.mysteryId,100);const out=db.theories.filter(t=>t.mysteryId===mysteryId).sort((a,b)=>b.votes-a.votes||b.createdAt.localeCompare(a.createdAt));res.json({theories:out});});
app.post('/api/theories',(req,res)=>{const db=load();const mysteryId=safeText(req.body.mysteryId,100);const text=safeText(req.body.text,280);const name=safeText(req.body.name||'Anonymous',40)||'Anonymous';if(!mysteryId||!text)return res.status(400).json({error:'mysteryId and text are required'});const t={id:crypto.randomUUID(),mysteryId,text,name,votes:0,createdAt:new Date().toISOString()};db.theories.push(t);save(db);res.status(201).json({theory:t});});
app.post('/api/theories/:id/vote',(req,res)=>{const db=load();const t=db.theories.find(x=>x.id===req.params.id);if(!t)return res.status(404).json({error:'Theory not found'});t.votes=Math.max(0,t.votes+1);save(db);res.json({votes:t.votes});});
app.get('/api/poll',(req,res)=>{const db=load();const mysteryId=safeText(req.query.mysteryId,100);const p=db.polls[mysteryId]||{medical:48,unknown:33,other:19};res.json({poll:p});});
app.post('/api/poll',(req,res)=>{const db=load();const mysteryId=safeText(req.body.mysteryId,100);const type=safeText(req.body.type,20);if(!['medical','unknown','other'].includes(type))return res.status(400).json({error:'Invalid poll option'});const p=db.polls[mysteryId]||{medical:48,unknown:33,other:19};p[type]+=1;db.polls[mysteryId]=p;save(db);res.json({poll:p});});
app.get('/api/suggestions',(req,res)=>{const db=load();const s=[...db.suggestions].sort((a,b)=>b.votes-a.votes);res.json({suggestions:s});});
app.post('/api/suggestions',(req,res)=>{const db=load();const text=safeText(req.body.text,180);if(text.length<5)return res.status(400).json({error:'Suggestion is too short'});const s={id:crypto.randomUUID(),text,votes:0,createdAt:new Date().toISOString()};db.suggestions.push(s);save(db);res.status(201).json({suggestion:s});});
app.post('/api/suggestions/:id/vote',(req,res)=>{const db=load();const s=db.suggestions.find(x=>x.id===req.params.id);if(!s)return res.status(404).json({error:'Suggestion not found'});s.votes+=1;save(db);res.json({votes:s.votes});});

app.post('/api/auth/signup',async(req,res)=>{
  if(!supabaseConfigured)return res.status(503).json({error:'Accounts are not configured yet. Add the Supabase environment variables in Render first.'});
  const email=safeText(req.body.email,160).toLowerCase();const password=String(req.body.password||'');const username=safeText(req.body.username,24).replace(/[^a-zA-Z0-9_\-]/g,'');
  if(!email||!password||password.length<8||username.length<3)return res.status(400).json({error:'Use a valid email, a password of at least 8 characters, and a username of 3+ letters/numbers.'});
  const r=await sbFetch('/auth/v1/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,data:{username}})});const body=await r.json().catch(()=>({}));
  if(!r.ok)return res.status(r.status).json({error:body.msg||body.message||body.error_description||'Sign up failed.'});
  if(body.session){setAuthCookies(res,body.session);const profile=await ensureProfile(body.user);return res.json({ok:true,confirmed:true,user:body.user,profile});}
  res.json({ok:true,confirmed:false,message:'Account created. Check your email to confirm the account, then sign in.'});
});
app.post('/api/auth/login',async(req,res)=>{
  if(!supabaseConfigured)return res.status(503).json({error:'Accounts are not configured yet.'});
  const email=safeText(req.body.email,160).toLowerCase();const password=String(req.body.password||'');
  const r=await sbFetch('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});const body=await r.json().catch(()=>({}));
  if(!r.ok)return res.status(r.status).json({error:body.error_description||body.msg||body.message||'Invalid email or password.'});
  setAuthCookies(res,body);const profile=await ensureProfile(body.user);res.json({ok:true,user:body.user,profile});
});
app.post('/api/auth/logout',(req,res)=>{clearAuthCookies(res);res.json({ok:true});});
app.get('/api/auth/me',async(req,res)=>{
  if(!supabaseConfigured)return res.json({configured:false,user:null,profile:null});
  const user=await getSupabaseUser(req,res);if(!user)return res.json({configured:true,user:null,profile:null});const profile=await ensureProfile(user);res.json({configured:true,user:{id:user.id,email:user.email},profile});
});
app.patch('/api/profile',async(req,res)=>{
  if(!supabaseConfigured)return res.status(503).json({error:'Accounts are not configured yet.'});
  const user=await getSupabaseUser(req,res);if(!user)return res.status(401).json({error:'Sign in first.'});const username=safeText(req.body.username,24).replace(/[^a-zA-Z0-9_\-]/g,'');if(username.length<3)return res.status(400).json({error:'Username must be at least 3 characters.'});
  const r=await sbServiceFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({username,...(typeof req.body.bio==='string'?{bio:safeText(req.body.bio,500)}:{}),...(['en','de','tr','ru'].includes(req.body.preferred_language)?{preferred_language:req.body.preferred_language}:{})})});const body=await r.json().catch(()=>({}));if(!r.ok)return res.status(r.status).json({error:body.message||'Could not update profile.'});res.json({profile:body[0]||null});
});
app.post('/api/streak/checkin',async(req,res)=>{
  if(supabaseConfigured){
    const user=await getSupabaseUser(req,res);if(user){
      let profile=await ensureProfile(user);const d=today();let current=profile?.current_streak||0;let best=profile?.best_streak||0;const last=profile?.last_checkin;
      if(last!==d){const diff=last?Math.round((Date.parse(d)-Date.parse(last))/86400000):999;current=(last&&diff===1)?current+1:1;best=Math.max(best,current);const r=await sbServiceFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({current_streak:current,best_streak:best,last_checkin:d})});if(r.ok){profile=(await r.json())[0]||{...profile,current_streak:current,best_streak:best,last_checkin:d};}}
      return res.json({mode:'account',streak:profile.current_streak||0,best:profile.best_streak||0,profile});
    }
  }
  const db=load();const uid=safeText(req.body.userId,100);if(!uid)return res.status(400).json({error:'userId required'});const d=today();let s=db.streaks[uid]||{current:0,last:'',best:0};if(s.last!==d){const diff=s.last?Math.round((Date.parse(d)-Date.parse(s.last))/86400000):999;s.current=(s.last&&diff===1)?s.current+1:1;s.best=Math.max(s.best,s.current);s.last=d;db.streaks[uid]=s;save(db);}res.json({mode:'guest',streak:s.current,best:s.best});
});

// V4: server-side authorization; never trust client role claims.
async function isAdmin(user){
  if(!user?.id || !user.email_confirmed_at) return false;
  const r=await sbServiceFetch(`/rest/v1/app_admins?user_id=eq.${encodeURIComponent(user.id)}&select=user_id`);
  return r.ok && (await r.json()).length===1;
}
app.get('/api/admin/status',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const user=await getSupabaseUser(req,res); const admin=await isAdmin(user); res.json({admin,role:admin?(process.env.ADMIN_EMAIL && user.email?.toLowerCase()===process.env.ADMIN_EMAIL.toLowerCase()?'founder':'admin'):'member'});
});
const youtubeSync=createYoutubeSync(sbServiceFetch);
app.post('/api/admin/youtube-sync',async(req,res)=>{try{const user=await getSupabaseUser(req,res);if(!await isAdmin(user))return res.sendStatus(403);if(!supabaseConfigured||!youtubeSync.configured())return res.status(503).json({error:'YouTube sync not configured'});res.json(await youtubeSync.sync());}catch(e){res.status(502).json({error:e.message});}});
app.get('/api/videos',async(req,res)=>{
  if(!supabaseConfigured)return res.status(503).json({error:'Not configured'});
  const r=await sbServiceFetch('/rest/v1/videos?published=eq.true&select=id,title,description,title_de,title_tr,title_ru,description_de,description_tr,description_ru,youtube_id,youtube_url,mystery_id,youtube_published_at,thumbnail_url&order=youtube_published_at.desc.nullslast,created_at.desc');
  if(!r.ok)return res.status(502).json({error:'Could not load videos'});
  res.json({videos:await r.json()});
});
function youtubeId(value){
  try {const u=new URL(value);if(u.protocol!=='https:')return null;
  const parts=u.pathname.split('/');const id=u.hostname==='youtu.be'?parts[1]:['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)?(u.pathname==='/watch'?u.searchParams.get('v'):['shorts','embed'].includes(parts[1])?parts[2]:null):null;
  return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:null;}catch{return null;}
}
app.post('/api/admin/videos',async(req,res)=>{
  const user=await getSupabaseUser(req,res);
  if(!await isAdmin(user))return res.status(403).json({error:'Admin access required'});
  const id=youtubeId(req.body.youtube_url), title=safeText(req.body.title,200);
  if(!id||!title)return res.status(400).json({error:'Valid YouTube URL and title required'});
  const video={title,youtube_id:id,youtube_url:`https://www.youtube.com/watch?v=${id}`,published:req.body.published===true};
  for(const key of ['title_de','title_tr','title_ru','description','description_de','description_tr','description_ru'])video[key]=safeText(req.body[key],key.startsWith('title')?200:5000);
  const r=await sbServiceFetch('/rest/v1/videos',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(video)});
  if(!r.ok)return res.status(502).json({error:'Could not save video'});
  res.status(201).json({video:(await r.json())[0]});
});
app.post('/api/avatar',express.raw({type:['image/jpeg','image/png','image/webp'],limit:'2mb'}),async(req,res)=>{
 const user=await getSupabaseUser(req,res);if(!user)return res.sendStatus(401);
 const b=req.body;const type=req.get('content-type');if(!Buffer.isBuffer(b)||!b.length)return res.sendStatus(400);
 const valid=type==='image/jpeg'?b[0]===255&&b[1]===216:type==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='image/webp'&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';if(!valid)return res.sendStatus(400);
 const key=user.id+'/avatar';const r=await sbServiceFetch('/storage/v1/object/avatars/'+key,{method:'POST',headers:{'Content-Type':type,'x-upsert':'true'},body:b});if(!r.ok)return res.sendStatus(502);
 const q=await sbServiceFetch('/rest/v1/profiles?id=eq.'+user.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({avatar_url:key})});if(!q.ok)return res.sendStatus(502);res.json({ok:true});
});
app.get('/api/avatar',async(req,res)=>{const user=await getSupabaseUser(req,res);if(!user)return res.sendStatus(401);const r=await sbServiceFetch('/storage/v1/object/authenticated/avatars/'+user.id+'/avatar');if(!r.ok)return res.sendStatus(404);const type=r.headers.get('content-type');if(!['image/jpeg','image/png','image/webp'].includes(type))return res.sendStatus(415);res.set({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).send(Buffer.from(await r.arrayBuffer()));});

const xpRoles={chat_moderator:6000,moderator:12000,content_manager:20000,admin:35000};
function xpRoute(fn){return async(req,res)=>{res.set('Cache-Control','no-store');try{await fn(req,res)}catch(e){console.error('XP:',e.message);res.status(502).json({error:'XP service unavailable'});}}}
async function xpRead(path){const r=await sbServiceFetch(path);if(!r.ok)throw Error('XP read '+r.status);return r.json()}
async function xpAward(id,key,points){const r=await sbServiceFetch('/rest/v1/xp_events?on_conflict=user_id,event_key',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates'},body:JSON.stringify({user_id:id,event_key:key,points})});if(!r.ok)throw Error('XP award '+r.status)}
async function xpTotal(id){return Number((await xpRead('/rest/v1/xp_totals?user_id=eq.'+id+'&select=xp'))[0]?.xp||0)}
app.get('/api/xp',xpRoute(async(req,res)=>{const user=await getSupabaseUser(req,res);if(!user)return res.json({member:false});const p=await ensureProfile(user);if(user.email_confirmed_at){await xpAward(user.id,'verified_account',100);await xpAward(user.id,'daily:'+today(),10);if(p?.avatar_url&&p?.bio?.trim())await xpAward(user.id,'profile_complete',50)}const xp=await xpTotal(user.id);const application=(await xpRead('/rest/v1/team_applications?user_id=eq.'+user.id+'&select=requested_role,status'))[0]||null;res.json({member:true,xp,application,verified:!!user.email_confirmed_at})}));
app.get('/api/xp/leaderboard',xpRoute(async(req,res)=>{const rows=await xpRead('/rest/v1/xp_totals?select=user_id,xp&order=xp.desc,user_id.asc&limit=20');const ids=rows.map(r=>r.user_id);const profiles=ids.length?await xpRead('/rest/v1/profiles?select=id,username&id=in.('+ids.join(',')+')'):[];res.json(rows.map(r=>({username:profiles.find(p=>p.id===r.user_id)?.username||'WTF User',xp:Number(r.xp)})))}));
app.post('/api/xp/apply',xpRoute(async(req,res)=>{const user=await getSupabaseUser(req,res);if(!user?.email_confirmed_at)return res.sendStatus(401);const role=req.body.role;if(!Object.hasOwn(xpRoles,role)||await xpTotal(user.id)<xpRoles[role])return res.sendStatus(403);const r=await sbServiceFetch('/rest/v1/team_applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:user.id,requested_role:role,message:String(req.body.message||'').trim().slice(0,1000)})});if(r.status===409)return res.status(409).json({error:'Application already exists'});if(!r.ok)throw Error('Application '+r.status);res.json({ok:true})}));
async function xpFounder(req,res){const u=await getSupabaseUser(req,res);return !!(u&&process.env.ADMIN_EMAIL&&u.email?.toLowerCase()===process.env.ADMIN_EMAIL.toLowerCase()&&await isAdmin(u))}
app.get('/api/xp/applications',xpRoute(async(req,res)=>{if(!await xpFounder(req,res))return res.sendStatus(403);const rows=await xpRead('/rest/v1/team_applications?select=*&order=created_at.desc&limit=100');res.json(await Promise.all(rows.map(async r=>({...r,username:(await getProfile(r.user_id))?.username,xp:await xpTotal(r.user_id)}))))}));
app.post('/api/xp/review',xpRoute(async(req,res)=>{if(!await xpFounder(req,res))return res.sendStatus(403);const {id,status}=req.body;if(!/^[0-9a-f-]{36}$/i.test(id)||!['accepted','rejected'].includes(status))return res.sendStatus(400);const r=await sbServiceFetch('/rest/v1/team_applications?user_id=eq.'+id+'&status=eq.pending',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});if(!r.ok)throw Error('Review '+r.status);res.json({ok:true})}));

// Community endpoints: private reports, authenticated chat, founder-only review.
const communityLimits=new Map();
function limited(key,ms){const now=Date.now();for(const [k,v] of communityLimits)if(v<=now)communityLimits.delete(k);if(communityLimits.has(key))return true;communityLimits.set(key,now+ms);return false}
async function communityWrite(table,method,body){const r=await sbServiceFetch('/rest/v1/'+table,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error('Community write '+r.status)}
app.post('/api/community/report',xpRoute(async(req,res)=>{const target=safeText(req.body.target,80),message=safeText(req.body.message,3000);if(!target||message.length<10)return res.sendStatus(400);if(limited('report:'+req.ip,60000))return res.sendStatus(429);await communityWrite('community_reports','POST',{target,message});res.json({ok:true})}));
app.get('/api/community/reports',xpRoute(async(req,res)=>{if(!await xpFounder(req,res))return res.sendStatus(403);res.json(await xpRead('/rest/v1/community_reports?select=*&order=created_at.desc&limit=100'))}));
app.post('/api/community/review',xpRoute(async(req,res)=>{if(!await xpFounder(req,res))return res.sendStatus(403);const {id,status}=req.body;if(!/^[0-9a-f-]{36}$/i.test(id)||!['reviewing','closed'].includes(status))return res.sendStatus(400);await communityWrite('community_reports?id=eq.'+id,'PATCH',{status});res.json({ok:true})}));
app.get('/api/community/chat',xpRoute(async(req,res)=>{const rows=await xpRead('/rest/v1/community_chat?select=id,user_id,message,created_at&order=created_at.desc&limit=50');const ids=[...new Set(rows.map(r=>r.user_id))];const profiles=ids.length?await xpRead('/rest/v1/profiles?select=id,username&id=in.('+ids.join(',')+')'):[];res.json(rows.reverse().map(r=>({id:r.id,message:r.message,username:profiles.find(p=>p.id===r.user_id)?.username||'WTF User'})))}));
app.post('/api/community/chat',xpRoute(async(req,res)=>{const u=await getSupabaseUser(req,res);if(!u?.email_confirmed_at)return res.sendStatus(401);const message=safeText(req.body.message,500);if(!message)return res.sendStatus(400);if(limited('chat:'+u.id,3000))return res.sendStatus(429);await communityWrite('community_chat','POST',{user_id:u.id,message});res.json({ok:true})}));
app.post('/api/community/delete',xpRoute(async(req,res)=>{if(!await xpFounder(req,res))return res.sendStatus(403);const id=req.body.id;if(!/^[0-9a-f-]{36}$/i.test(id))return res.sendStatus(400);await communityWrite('community_chat?id=eq.'+id,'DELETE',{});res.json({ok:true})}));
app.get('/{*splat}',(req,res)=>res.sendFile(path.join(publicDir,'index.html')));
app.listen(process.env.PORT||8080,()=>console.log('WTF Oddly Real listening on http://localhost:'+(process.env.PORT||8080)));

if(supabaseConfigured && youtubeSync.configured()){const tick=()=>youtubeSync.sync().then(r=>console.log('YouTube sync:',r.imported)).catch(e=>console.error('YouTube sync:',e.message));setTimeout(tick,5000);setInterval(tick,30*60*1000).unref();}
