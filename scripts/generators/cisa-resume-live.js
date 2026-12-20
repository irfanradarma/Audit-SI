// Account-bound adapter. Authentication remains in the parent portal; tokens never enter this iframe.
const liveParams=new URLSearchParams(location.search),assignmentId=liveParams.get('assignment'),studentId=liveParams.get('student');
let serverRevision=0,serverSavedAt=null,serverReadOnly=true,contextReady=false,networkBusy=false,networkTimer,retryTimer,pendingSnapshot=null,inFlight=null,liveDirty=false,deadlineAt=null,timeOffset=0,frozen=false,localEditVersion=0,deadlineHandled=false;
let knownImages=new Set();const requests=new Map();
const baseMessage=message;
message=function(text,error=false){if(text.startsWith('Tersimpan lokal'))return;if(text==='Menyimpan draft lokal…')text='Menyimpan… belum terkonfirmasi server';if(text==='Draft lokal dimuat.')text=serverSavedAt?'Tersimpan di server · '+new Date(serverSavedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}):'Belum ada versi tersimpan di server.';baseMessage(text,error);};
function tellStatus(){parent.postMessage({channel:'cisa-resume',op:'status',dirty:liveDirty},location.origin);}
function remote(op,payload){return new Promise((resolve,reject)=>{const request=crypto.randomUUID(),timer=setTimeout(()=>{requests.delete(request);reject(Error('Koneksi lambat. Draft lokal aman; mencoba lagi.'));},45000);requests.set(request,{resolve,reject,timer});parent.postMessage({channel:'cisa-resume',request,op,payload},location.origin);});}
window.addEventListener('message',event=>{if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='cisa-resume')return;const r=requests.get(event.data.response);if(!r)return;clearTimeout(r.timer);requests.delete(event.data.response);if(event.data.error)r.reject(Error(event.data.error));else r.resolve(event.data.value);});
function canonicalText(node){let out='';const walk=n=>{if(n.nodeType===3){out+=n.textContent;return;}if(n.nodeType!==1)return;if(n.tagName==='IMG')return;if(n.tagName==='BR'){out+='\n';return;}if(['P','DIV','BLOCKQUOTE','LI'].includes(n.tagName)&&out&&!out.endsWith('\n'))out+='\n';n.childNodes.forEach(walk);if(['P','DIV','BLOCKQUOTE','LI'].includes(n.tagName)&&out&&!out.endsWith('\n'))out+='\n';};node.childNodes.forEach(walk);return out.replace(/\r\n?/g,'\n').replace(/\n$/,'');}
visible=canonicalText;
const basePreview=preview;preview=function(){basePreview();const label=document.querySelector('.preview-meta span:last-child');if(label)label.textContent=serverReadOnly?'Snapshot submission tersimpan':'Preview resume Anda';};
const baseCache=cacheEditor;cacheEditor=function(){baseCache();if(contextReady&&!serverReadOnly){localEditVersion++;liveDirty=true;try{localStorage.setItem(KEY+'-sync',JSON.stringify({revision:serverRevision,dirty:true}));}catch{}tellStatus();}};
const basePack=packDocument;packDocument=function(){return {...basePack(),live:{revision:serverRevision,dirty:liveDirty,version:localEditVersion}};};
const basePersist=persistDoc;
persistDoc=function(){
 if(!contextReady||serverReadOnly||frozen)return Promise.resolve();
 liveDirty=true;pendingSnapshot=packDocument();tellStatus();baseMessage('Menyimpan… belum terkonfirmasi server');
 try{localStorage.setItem(KEY+'-sync',JSON.stringify({revision:serverRevision,dirty:true}));}catch{}
 const local=basePersist();local.catch(()=>{});clearTimeout(networkTimer);networkTimer=setTimeout(syncNow,900);return local;
};
function lockEditor(reason){
 serverReadOnly=true;editingEnabled(false);
 baseMessage(reason,liveDirty);document.querySelector('header .notice').textContent=reason;
}
function editingEnabled(enabled){editor.contentEditable=String(enabled);document.querySelectorAll('.toolbar button,.toolbar input,.toolbar select,.image-tools button,.image-tools input,.image-tools select,#excel-import,#import').forEach(e=>e.disabled=!enabled);}
async function syncNow(){
 clearTimeout(networkTimer);if(networkBusy||(!pendingSnapshot&&!inFlight)||serverReadOnly||frozen)return;
 networkBusy=true;const snapshot=inFlight?.snapshot||pendingSnapshot;if(!inFlight)pendingSnapshot=null;
 const mutation=inFlight?.mutation||crypto.randomUUID();inFlight={snapshot,mutation};
 const fresh=Object.fromEntries(Object.entries(snapshot.images).filter(([id])=>!knownImages.has(id)));
 try{
  const saved=await remote('save',{revision:serverRevision,mutation_id:mutation,sections:snapshot.sections,images:fresh});
  serverRevision=saved.revision;serverSavedAt=saved.saved_at;knownImages=new Set(saved.image_ids);inFlight=null;liveDirty=Boolean(pendingSnapshot)||localEditVersion>snapshot.live.version;tellStatus();
  try{localStorage.setItem(KEY+'-sync',JSON.stringify({revision:serverRevision,dirty:liveDirty}));}catch{}
  // Save the acknowledgement without scheduling a second server write.
  await basePersist().catch(()=>{});
  baseMessage(liveDirty?'Ada perubahan baru; menyimpan lagi…':'Tersimpan di server · '+new Date(saved.saved_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}));
 }catch(error){
  if(error.message.includes('CONFLICT:')){frozen=true;lockEditor('Ada perubahan dari tab/perangkat lain. Backup draft ini, lalu muat ulang untuk membaca versi server.');}
  else if(error.message.includes('DEADLINE:')){lockEditor('Deadline berakhir. Perubahan yang belum terkonfirmasi tidak masuk submission. Backup draft lokal, lalu muat ulang untuk membaca versi server.');}
  else{ // inFlight retains the exact mutation; pendingSnapshot keeps any newer edits.
   baseMessage('Belum tersimpan di server: '+error.message+' Draft lokal tetap disimpan. Akan dicoba lagi.',true);clearTimeout(retryTimer);retryTimer=setTimeout(syncNow,6000);}
 }finally{networkBusy=false;if(pendingSnapshot&&!serverReadOnly&&!frozen&&!inFlight)networkTimer=setTimeout(syncNow,50);}
}
window.addEventListener('online',()=>{clearTimeout(retryTimer);syncNow();});
window.addEventListener('beforeunload',event=>{if(liveDirty){event.preventDefault();event.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&contextReady&&!serverReadOnly){save();syncNow();}});
function initLiveUI(ctx){
 document.title='Tugas 2 — Resume CISA Domain 1–3';document.querySelector('.tag').textContent='TUGAS 2 · INDIVIDU';
 document.querySelector('header .top p').innerHTML=`Deadline: <strong>${new Date(ctx.assignment.due_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'})} WIB</strong> · Maksimal 1.000 karakter/subbab`;
 document.querySelector('header .notice').textContent=`${ctx.student.name} · ${ctx.student.npm} · ${ctx.student.class}. Tidak perlu Submit. Hanya versi yang terkonfirmasi tersimpan di server sebelum deadline yang menjadi submission.`;
 const li=document.querySelector('.instructions ol').children;li[5].innerHTML='<strong>Tidak ada tombol Submit.</strong> Periksa status “Tersimpan di server”. Versi terakhir yang diterima server sebelum deadline otomatis menjadi submission; draft lokal/offline yang belum terkonfirmasi belum terkumpul. Setelah deadline, resume dikunci dan tetap dapat dibaca.';
 const back=document.createElement('button');back.className='btn';back.textContent='Muat ulang versi server';back.onclick=()=>{if(!liveDirty||confirm('Ada perubahan lokal yang belum terkumpul. Buat Backup draft terlebih dahulu bila diperlukan. Muat ulang versi server?'))location.reload();};document.querySelector('.actions').append(back);
}
async function startLiveResume(){
 editingEnabled(false);baseMessage('Menghubungkan ke akun dan memuat resume server…');
 if(parent===window||!assignmentId||!studentId){document.querySelector('header .notice').innerHTML='Buka tugas melalui <a href="../index.html#/tugas" target="_top">portal → login → Tugas → Tugas 2</a>.';return;}
 try{
  const ctx=await remote('load');if(ctx.student.id!==studentId||ctx.assignment.id!==assignmentId)throw Error('Identitas tugas tidak sesuai.');
  serverRevision=ctx.revision;serverSavedAt=ctx.saved_at;serverReadOnly=ctx.read_only;knownImages=new Set(ctx.image_ids);deadlineAt=Date.parse(ctx.assignment.due_at);timeOffset=Date.parse(ctx.server_time)-Date.now();
  db=await openDb();const local=await new Promise((resolve,reject)=>{const r=db.transaction('drafts').objectStore('drafts').get(KEY);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  let source=ctx,syncState;try{syncState=JSON.parse(localStorage.getItem(KEY+'-sync')||'null');}catch{}
  let cachedSections;try{cachedSections=JSON.parse(localStorage.getItem(KEY+'-text-cache')||'null')?.sections;}catch{}
  if(!serverReadOnly&&syncState?.dirty&&syncState.revision===serverRevision){source=local||ctx;if(cachedSections)source={...source,sections:cachedSections};liveDirty=true;}
  const validated=await validateDocument(source);drafts=validated.sections;images=validated.images;contextReady=true;
  initLiveUI(ctx);renderTabs();openSection(leaves()[0].id);updateQuota();
  if(serverReadOnly){view('preview');lockEditor('Resume dikunci untuk dibaca. Ditampilkan versi terakhir yang tersimpan di server'+(serverSavedAt?' pada '+new Date(serverSavedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB.':'.'));}
  else{editingEnabled(true);if(liveDirty){baseMessage('Memulihkan draft lokal yang belum tersinkron…');pendingSnapshot=packDocument();syncNow();}}
  tellStatus();
  setInterval(()=>{if(!serverReadOnly&&!deadlineHandled&&deadlineAt&&Date.now()+timeOffset>deadlineAt){deadlineHandled=true;if(liveDirty){save();syncNow();}lockEditor(liveDirty?'Deadline berakhir. Periksa konfirmasi simpan. Backup draft lokal lalu muat ulang versi server untuk melihat submission.':'Deadline berakhir. Resume terakhir tersimpan menjadi submission dan tetap dapat dibaca.');}},1000);
 }catch(error){baseMessage('Resume belum dapat dimuat: '+error.message+' Muat ulang untuk mencoba lagi.',true);document.querySelector('header .notice').textContent='Tidak dapat menghubungkan ke akun. Kembali ke portal, pastikan login, lalu buka Tugas 2 lagi.';}
}
startLiveResume();
