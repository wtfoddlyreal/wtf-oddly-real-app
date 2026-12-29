(()=>{
const labels={tr:['Canlı sohbet','Mesaj','Gönder','Gizli şikâyet','Şikâyet edilen kullanıcı','Olayı açıklayın','Gelen şikâyetler','İncele','Kapat','Gönderildi','İşlem başarısız','Sil','Henüz şikâyet yok','Yenile','Anonim bildirim. En az 10 karakter yazın.'],de:['Live-Chat','Nachricht','Senden','Vertrauliche Beschwerde','Gemeldeter Nutzer','Vorfall beschreiben','Eingegangene Beschwerden','Prüfen','Schließen','Gesendet','Fehler','Löschen','Keine Beschwerden','Aktualisieren','Anonyme Meldung. Mindestens 10 Zeichen.'],en:['Live chat','Message','Send','Confidential report','Reported user','Describe incident','Incoming reports','Review','Close','Sent','Request failed','Delete','No reports yet','Refresh','Anonymous report. At least 10 characters.']};
labels.ru = [
  'Живой чат',
  'Сообщение',
  'Отправить',
  'Конфиденциальная жалоба',
  'Пользователь, на которого подана жалоба',
  'Опишите происшествие',
  'Входящие жалобы',
  'Рассмотреть',
  'Закрыть',
  'Отправлено',
  'Ошибка запроса',
  'Удалить',
  'Пока нет жалоб',
  'Обновить',
  'Анонимная жалоба. Минимум 10 символов.'
];
const t=i=>(labels[typeof lang==='undefined'?'en':lang]||labels.en)[i];
const e=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n};
const call=async(path,data)=>{const r=await fetch('/api/community/'+path,data===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw Error(t(10)+' ('+r.status+')');return r.json()};
const button=(txt,fn)=>{const b=e('button',txt);b.type='button';b.className='btn dark';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){alert(err.message)}finally{b.disabled=false}};return b};
const field=n=>{n.style.cssText='box-sizing:border-box;width:100%;background:#201c15;color:#f5e4b0;border:1px solid #a88a42;border-radius:8px;padding:10px;margin:5px 0;font:inherit';return n};
const box=e('aside');box.classList.add('wtf-chat-panel');box.style.cssText='position:fixed;right:12px;bottom:12px;z-index:900;box-sizing:border-box;width:min(350px,calc(100vw - 24px));max-height:calc(100dvh - 90px);overflow:auto;background:#14120f;color:#e8d49b;border:1px solid #a88a42;border-radius:12px;padding:10px;box-shadow:0 4px 24px #0008;display:none';
const bubble=e('button');bubble.classList.add('wtf-chat-bubble');bubble.type='button';bubble.style.cssText='position:fixed;right:16px;bottom:16px;z-index:900;width:56px;height:56px;border-radius:50%;border:1px solid #f5d77c;background:#d4af37;color:#15120c;display:grid;place-items:center;padding:0;cursor:pointer;box-shadow:0 4px 18px #0009';
bubble.innerHTML='<svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></svg>';
const dot=e('span');dot.style.cssText='position:absolute;right:1px;top:1px;width:12px;height:12px;border-radius:50%;background:#ef4444;border:2px solid #14120f;display:none';bubble.append(dot);bubble.title=t(0);bubble.setAttribute('aria-label',t(0));bubble.setAttribute('aria-expanded','false');
const body=e('div');body.style.display='none';const head=e('div');head.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px';const heading=e('strong',t(0));const close=button('−',()=>setOpen(false));close.setAttribute('aria-label',t(8));head.append(heading,close);box.append(head,body);document.body.append(box,bubble);
let seenIds=null;
function setOpen(open){box.style.display=open?'block':'none';body.style.display=open?'block':'none';bubble.style.display=open?'none':'grid';bubble.setAttribute('aria-expanded',String(open));if(open){dot.style.display='none';refresh();close.focus()}else bubble.focus()}
bubble.onclick=()=>setOpen(true); window.wtfOpenChat=()=>setOpen(true);
const messages=e('div');messages.style.cssText='max-height:240px;overflow:auto;overflow-wrap:anywhere';const input=field(e('input'));input.placeholder=t(1);input.maxLength=500;let founder=false;
async function refresh(){try{const rows=await call('chat');if(!Array.isArray(rows))throw Error(t(10));const ids=new Set(rows.map(r=>String(r.id)));if(body.style.display==='none'){if(seenIds&&[...ids].some(id=>!seenIds.has(id)))dot.style.display='block';seenIds=ids;return}seenIds=ids;dot.style.display='none';messages.replaceChildren();for(const r of rows){const line=e('p',r.username+': '+r.message);if(founder)line.append(button(t(11),async()=>{await call('delete',{id:r.id});await refresh()}));messages.append(line)}}catch(err){messages.textContent=err.message}}
function report(){const d=e('dialog');d.style.cssText='background:#14120f;color:#e8d49b;border:1px solid #a88a42;border-radius:12px;padding:20px;width:min(420px,85vw);z-index:2000';const form=e('form');const target=field(e('input'));target.required=true;target.maxLength=80;target.placeholder=t(4);const message=field(e('textarea'));message.required=true;message.minLength=10;message.maxLength=3000;message.rows=5;message.placeholder=t(5);const status=e('p');const send=e('button',t(2));send.className='btn gold';send.type='submit';form.append(e('h2',t(3)),e('p',t(14)),target,message,send,button(t(8),()=>d.close()),status);form.onsubmit=async ev=>{ev.preventDefault();send.disabled=true;try{await call('report',{target:target.value,message:message.value});form.reset();status.textContent=t(9)}catch(err){status.textContent=err.message}finally{send.disabled=false}};d.append(form);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal()}
body.append(messages,input,button(t(2),async()=>{await call('chat',{message:input.value});input.value='';await refresh()}),button(t(3),report));
function mountReports(){const area=document.querySelector('#founderArea details');if(!founder||!area||area.querySelector('#privateReports'))return;const panel=e('details');panel.id='privateReports';const list=e('div');list.style.cssText='max-height:350px;overflow:auto;overflow-wrap:anywhere';async function load(){try{const rows=await call('reports');list.replaceChildren();if(!rows.length)list.append(e('p',t(12)));for(const r of rows){const p=e('div');p.append(e('p',r.target+' — '+r.message+' ['+r.status+']'));for(const [s,i] of [['reviewing',7],['closed',8]])p.append(button(t(i),async()=>{await call('review',{id:r.id,status:s});await load()}));list.append(p)}}catch(err){list.textContent=err.message}}panel.append(e('summary',t(6)),button(t(13),load),list);panel.addEventListener('toggle',()=>{if(panel.open)load()});area.append(panel)}
async function status(){try{const r=await fetch('/api/admin/status',{cache:'no-store'});founder=r.ok&&(await r.json()).role==='founder'}catch{founder=false}if(!founder)document.getElementById('privateReports')?.remove();else mountReports()}
picker.addEventListener('change',()=>{
  heading.textContent=t(0);
  bubble.title=t(0);
  bubble.setAttribute('aria-label',t(0));
  close.setAttribute('aria-label',t(8));
  input.placeholder=t(1);
  const buttons=body.querySelectorAll(':scope > button');
  if(buttons[0])buttons[0].textContent=t(2);
  if(buttons[1])buttons[1].textContent=t(3);
  document.getElementById('privateReports')?.remove();
  if(founder)mountReports();
  refresh();
});
status();refresh();new MutationObserver(()=>{if(founder)mountReports()}).observe(document.body,{childList:true,subtree:true});setInterval(()=>{status();refresh()},5000);
})();
