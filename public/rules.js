(()=>{
const copy={
en:['Community rules','No insults, harassment, hate speech, racism, fascist propaganda, political or religious propaganda, threats, spam or sharing private information.','I confirm I am at least 18 years old.','I accept the community rules.','Continue'],
de:['Community-Regeln','Keine Beleidigungen, Belästigung, Hassrede, Rassismus, faschistische, politische oder religiöse Propaganda, Drohungen, Spam oder Weitergabe privater Daten.','Ich bestätige, dass ich mindestens 18 Jahre alt bin.','Ich akzeptiere die Community-Regeln.','Weiter'],
tr:['Topluluk kuralları','Hakaret, taciz, nefret söylemi, ırkçılık, faşist, siyasi veya dini propaganda, tehdit, spam ve özel bilgi paylaşımı yasaktır.','18 yaşında veya daha büyük olduğumu beyan ediyorum.','Topluluk kurallarını kabul ediyorum.','Devam et'],
ru:['Правила сообщества','Запрещены оскорбления, домогательства, разжигание ненависти, расизм, фашистская, политическая или религиозная пропаганда, угрозы, спам и распространение личной информации.','Я подтверждаю, что мне исполнилось 18 лет.','Я принимаю правила сообщества.','Продолжить']
};
if(localStorage.getItem('wtf-rules-v1')==='yes')return;
const d=document.createElement('dialog');
d.style.cssText='background:#151515;color:#eee;border:1px solid #cbaa55;border-radius:16px;max-width:480px;width:90%;padding:24px';
const render=()=>{
const t=copy[lang]||copy.en;
d.innerHTML=`<h2>${t[0]} · 18+</h2><p>${t[1]}</p><select aria-label="Language">${picker.innerHTML}</select><p><label><input type="checkbox"> ${t[2]}</label></p><p><label><input type="checkbox"> ${t[3]}</label></p><button class="btn gold" disabled>${t[4]}</button>`;
const sel=d.querySelector('select');
sel.value=lang;
sel.onchange=()=>{
picker.value=sel.value;
picker.dispatchEvent(new Event('change'));
render()
};
const checks=[...d.querySelectorAll('input')],b=d.querySelector('button');
checks.forEach(c=>c.onchange=()=>b.disabled=!checks.every(x=>x.checked));
b.onclick=()=>{
if(!checks.every(x=>x.checked))return;
localStorage.setItem('wtf-rules-v1','yes');
d.close();
d.remove()
}
};
document.body.append(d);
d.addEventListener('cancel',e=>e.preventDefault());
render();
d.showModal();
})();
