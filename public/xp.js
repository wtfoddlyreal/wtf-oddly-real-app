(()=>{
const ranks=[[0,'Curious Mind'],[250,'Mystery Seeker'],[750,'Investigator'],[1500,'Truth Hunter'],[3000,'Mystery Expert'],[6000,'Elite Investigator'],[12000,'Oddly Real Legend'],[20000,'Master Investigator'],[35000,'Guardian of Truth']];
const roles=['chat_moderator','moderator','content_manager','admin'];const thresholds=[6000,12000,20000,35000];
const dict={en:['Ranks & XP','Join free to earn XP and apply to our team','Chat moderator','Community moderator','Content manager','Admin','Apply','Founder approval required; no automatic permissions','Leaderboard','Application','Applications','Accept candidacy','Reject','Accepted candidacy does not grant permissions','XP unavailable'],de:['Ränge & XP','Kostenlos beitreten, XP sammeln und fürs Team bewerben','Chat-Moderator','Community-Moderator','Content-Manager','Admin','Bewerben','Founder-Zustimmung nötig; keine automatischen Rechte','Bestenliste','Bewerbung','Bewerbungen','Kandidatur annehmen','Ablehnen','Annahme vergibt keine Rechte','XP nicht verfügbar'],tr:['Rütbeler ve XP','Ücretsiz katıl, XP kazan ve ekibimize başvur','Chat moderatörü','Topluluk moderatörü','İçerik yöneticisi','Admin','Başvur','Founder onayı gerekir; otomatik yetki verilmez','Liderlik tablosu','Başvuru','Başvurular','Adaylığı kabul et','Reddet','Adaylık kabulü yetki vermez','XP kullanılamıyor']};
dict.ru = [
  'Ранги и XP',
  'Присоединяйтесь бесплатно, зарабатывайте XP и подавайте заявку в нашу команду',
  'Модератор чата',
  'Модератор сообщества',
  'Контент-менеджер',
  'Администратор',
  'Подать заявку',
  'Требуется одобрение основателя; права автоматически не предоставляются',
  'Таблица лидеров',
  'Заявка',
  'Заявки',
  'Одобрить кандидатуру',
  'Отклонить',
  'Одобрение кандидатуры не предоставляет прав',
  'XP недоступны'
];
const t=i=>(dict[lang]||dict.en)[i];const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};const btn=(txt,fn)=>{const b=el('button',txt);b.className='btn dark';b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){alert(e.message)}finally{b.disabled=false}};return b};const post=(url,data)=>api(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
function rankList(){const d=el('details');d.append(el('summary',t(0)));ranks.forEach(([xp,name],i)=>{const p=el('p',`Level ${i+1} · ${name} · ${xp.toLocaleString()} XP`);if(i>=5)p.append(el('small',' — '+t(i-3)));d.append(p)});d.append(el('p',t(6)));return d}
const panel=el('section');panel.className='xpPanel';document.querySelector('main').append(panel);const style=el('style');style.textContent='.xpPanel,.xpProfile{border:1px solid #8e773c;border-radius:12px;padding:14px;margin:14px 0;background:#14120f;color:#e8d49b}.xpPanel p,.xpProfile p{margin:8px 0}.xpProfile progress{width:100%;accent-color:#c9a64e}.xpPanel button,.xpProfile button{margin:5px}';document.head.append(style);
async function publicPanel(){panel.replaceChildren(el('h2',t(0)),el('p',t(1)),rankList());panel.append(btn(t(8),async()=>{const rows=await api('/api/xp/leaderboard');const list=el('ol');rows.forEach(r=>list.append(el('li',`${r.username} — ${r.xp} XP`)));panel.querySelector('ol')?.remove();panel.append(list)}))}
const previous=renderAccountArea;renderAccountArea=function(){previous();const area=document.getElementById('authArea');const box=el('div');box.className='xpProfile';area.append(box);box.append(rankList());if(!state.user){box.prepend(el('p',t(1)));return}api('/api/xp').then(async r=>{if(!box.isConnected||!r.member)return;const idx=ranks.reduce((a,v,i)=>r.xp>=v[0]?i:a,0);box.prepend(el('h3',`Level ${idx+1} · ${ranks[idx][1]} — ${r.xp} XP`));if(idx<8){const p=el('progress');p.max=ranks[idx+1][0]-ranks[idx][0];p.value=r.xp-ranks[idx][0];box.append(p,el('p',`${ranks[idx+1][0]-r.xp} XP → ${ranks[idx+1][1]}`))}if(r.application)box.append(el('p',`${t(9)}: ${t(2+roles.indexOf(r.application.requested_role))} — ${r.application.status}`));else roles.forEach((role,i)=>{if(r.verified&&r.xp>=thresholds[i])box.append(btn(`${t(5)}: ${t(i+2)}`,async()=>{const message=prompt(t(9));if(message===null)return;await post('/api/xp/apply',{role,message});renderAccountArea()}))});const status=await api('/api/admin/status');if(status.role==='founder'&&box.isConnected)box.append(btn(t(10),async()=>{const rows=await api('/api/xp/applications');const list=el('div');list.append(el('p',t(13)));rows.forEach(a=>{const item=el('div');item.append(el('p',`${a.username||'WTF User'} · ${a.xp} XP · ${t(2+roles.indexOf(a.requested_role))} · ${a.status}`),el('p',a.message));if(a.status==='pending')for(const [s,i] of [['accepted',11],['rejected',12]])item.append(btn(t(i),async()=>{await post('/api/xp/review',{id:a.user_id,status:s});renderAccountArea()}));list.append(item)});box.append(list)}))}).catch(()=>{if(box.isConnected)box.append(el('p',t(14)))})};picker.addEventListener('change',publicPanel);publicPanel();
})();
