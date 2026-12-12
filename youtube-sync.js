export function createYoutubeSync(sbServiceFetch) {
 let running=null, last=null;
 const configured=()=>Boolean(process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_CHANNEL_ID);
 async function yt(resource,params){
  const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);
  for(const [k,v] of Object.entries({...params,key:process.env.YOUTUBE_API_KEY}))url.searchParams.set(k,v);
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('YouTube API HTTP '+r.status);
  return r.json();
 }
 async function run(){
  if(!configured())throw Error('YOUTUBE_API_KEY / YOUTUBE_CHANNEL_ID missing');
  const channel=await yt('channels',{part:'contentDetails',id:process.env.YOUTUBE_CHANNEL_ID});
  const playlist=channel.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if(!playlist)throw Error('Channel uploads not found');
  const ids=new Set();let token;
  do{const page=await yt('playlistItems',{part:'contentDetails',playlistId:playlist,maxResults:50,...(token?{pageToken:token}:{})});for(const item of page.items||[]){const id=item.contentDetails?.videoId;if(/^[\w-]{11}$/.test(id||''))ids.add(id)}token=page.nextPageToken;}while(token);
  const all=[...ids];let imported=0;
  for(let i=0;i<all.length;i+=50){
   const page=await yt('videos',{part:'snippet,status',id:all.slice(i,i+50).join(',')});
   const rows=(page.items||[]).filter(v=>v.status?.privacyStatus==='public'&&v.status?.uploadStatus==='processed').map(v=>({youtube_id:v.id,youtube_url:'https://www.youtube.com/watch?v='+v.id,title:v.snippet.title.slice(0,200),description:v.snippet.description.slice(0,5000),published:true,youtube_published_at:v.snippet.publishedAt,thumbnail_url:v.snippet.thumbnails?.high?.url||v.snippet.thumbnails?.default?.url||null}));
   if(!rows.length)continue;
   const r=await sbServiceFetch('/rest/v1/videos?on_conflict=youtube_id',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(rows)});
   if(!r.ok)throw Error('Supabase video import HTTP '+r.status+'; check V4.2 SQL migration');
   imported+=(await r.json()).length;
  }
  let translated=0;
  if(process.env.TRANSLATION_API_KEY){
   for(const target of ['tr','de','ru']){
    const fields=['title_'+target,'description_'+target];
    const r=await sbServiceFetch('/rest/v1/videos?published=eq.true&select=id,title,description,'+fields.join(',')+'&or=(and(title.not.is.null, title.neq.,or(title_'+target+'.is.null,title_'+target+'.eq.)),and(description.not.is.null,description.neq.,or(description_'+target+'.is.null,description_'+target+'.eq.)))&limit=50'.replace(/ /g,''));
    if(!r.ok)throw Error('Translation lookup HTTP '+r.status);
    for(const row of await r.json()){
     const patch={};const keys=fields.filter(k=>!row[k]&&row[k.split('_')[0]]);
     if(!keys.length)continue;
     const response=await fetch('https://translation.googleapis.com/language/translate/v2',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-Api-Key':process.env.TRANSLATION_API_KEY},body:JSON.stringify({q:keys.map(k=>row[k.split('_')[0]]),target,format:'text'}),signal:AbortSignal.timeout(30000)});
     if(!response.ok)throw Error('Translation API HTTP '+response.status);
     const result=await response.json();keys.forEach((k,i)=>{const value=result.data?.translations?.[i]?.translatedText;if(value)patch[k]=value.slice(0,k.startsWith('title')?200:5000)});
     if(!Object.keys(patch).length)continue;
     const saved=await sbServiceFetch('/rest/v1/videos?id=eq.'+encodeURIComponent(row.id),{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});if(!saved.ok)throw Error('Translation save HTTP '+saved.status);translated++;
    }
   }
  }
  return {scanned:all.length,imported,translated,at:new Date().toISOString()};
 }
 function sync(){if(!running)running=run().then(r=>(last={ok:true,...r},r)).catch(e=>{last={ok:false,error:e.message,at:new Date().toISOString()};throw e}).finally(()=>running=null);return running;}
 return {sync,configured,status:()=>({configured:configured(),running:!!running,last})};
}
