import { governanceInstructions, governanceExample } from './portal-assignment-content.js?v=20261213';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>value?new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'})+' WIB':'Belum ditentukan';
const bucket='portal-assignment-reports';
export const dueIsClosed=(task,now=Date.now())=>Boolean(task.due_at&&new Date(task.due_at).getTime()<now);
export async function validatePdf(file){
  if(!file||!file.name.toLowerCase().endsWith('.pdf')||file.name.length>180)throw new Error('Pilih satu file berformat PDF (nama maksimal 180 karakter).');
  if(file.size>20*1024*1024)throw new Error('Ukuran PDF maksimal 20 MB.');
  if(file.size<5||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw new Error('Isi file bukan PDF yang valid. Ekspor laporan menjadi PDF terlebih dahulu.');
}

export function createPortalAssignments(client){
  const $=id=>document.getElementById(id);
  let profile=null,tasks=[],epoch=0,loading=false,isAdmin=false;
  const contextRequests=new Map(),contexts=new Map(),pages=new Map(),pending=new Map(),progress=new Map(),busy=new Set();
  const button=document.createElement('button');button.id='portal-tasks';button.type='button';button.className='btn btn-ghost';button.hidden=true;
  button.innerHTML='Tugas <span class="tasks-bubble" hidden></span>';
  document.querySelector('.hero-actions').append(button);
  const workspace=document.createElement('section');workspace.id='tasks-workspace';workspace.hidden=true;
  workspace.innerHTML=`<div class="tasks-heading"><div><h1>Tugas</h1><p id="tasks-subtitle">Tugas individu · Ganjil 2026</p></div><div class="tasks-heading-actions"><button class="btn btn-ghost" id="tasks-back">← Materi</button><button class="btn btn-ghost" id="tasks-reload">Muat ulang</button></div></div><p id="tasks-notice" class="tasks-notice" role="status" aria-live="polite"></p><div id="tasks-list"></div>`;
  document.body.insertBefore(workspace,document.querySelector('footer'));

  function notice(message,error=false){$('tasks-notice').textContent=message;$('tasks-notice').classList.toggle('error',error);}
  function badge(){
    const count=isAdmin?0:tasks.filter(t=>!t.submission).length,bubble=button.querySelector('.tasks-bubble');
    bubble.hidden=!count;bubble.textContent=String(count);button.classList.toggle('has-pending',count>0);
    button.setAttribute('aria-label',count?`Tugas, ${count} belum dikumpulkan`:'Tugas');
  }
  function route(){
    const active=location.hash==='#/tugas'&&profile;
    workspace.hidden=!active;
    if(active){document.body.dataset.tasksView='true';if(!tasks.length&&!loading)load();}
    else delete document.body.dataset.tasksView;
  }
  button.onclick=()=>{location.hash='/tugas';};
  $('tasks-back').onclick=()=>{history.pushState(null,'',location.pathname+location.search);route();window.dispatchEvent(new HashChangeEvent('hashchange'));};
  $('tasks-reload').onclick=()=>{if(busy.size){notice('Tunggu hingga proses unggah selesai.');return;}if(workspace.querySelector('input[type=file]')&&[...workspace.querySelectorAll('input[type=file]')].some(f=>f.files.length)){notice('Masih ada file yang dipilih. Submit dahulu agar pilihan file tidak hilang.');return;}load();};
  window.addEventListener('hashchange',route);
  function summary(task){
    const closed=dueIsClosed(task);
    return `<span><span class="task-summary-title">${esc(task.title)}</span><span class="task-summary-meta"><span>Deadline: ${esc(fmt(task.due_at))}</span>${task.variant?`<span>Varian ${task.variant}</span>`:''}${isAdmin?`<span>${task.published?'Terbit':'Draft'}</span>`:''}</span></span><span class="task-summary-side"><span class="task-status ${task.submission?'done':closed?'closed':'pending'}">${isAdmin?'Kelola tugas':task.submission?'Sudah submit':closed?'Belum submit · ditutup':'Belum submit'}</span><span class="task-chevron" aria-hidden="true">⌄</span></span>`;
  }
  function submittedHtml(task){const s=task.submission;return s?`<div class="task-submit-info"><h4>Sudah submit</h4><button class="task-file-link" data-file="${esc(s.storage_path)}">${esc(s.file_name)}</button><small>${esc(fmt(s.submitted_at))} · ${(s.file_size/1024/1024).toFixed(2)} MB · Versi ${s.revision}</small><p>PDF ini adalah laporan terakhir yang tersimpan untuk akun Anda.</p></div>`:'<p>Belum ada laporan yang dikumpulkan untuk akun Anda.</p>';}
  function uploadHtml(task){return `<div data-submitted>${submittedHtml(task)}</div><div class="task-upload-box"><h4>${task.submission?'Ganti laporan':'Kumpulkan laporan'}</h4><p>Satu PDF, maksimal 20 MB. Batas waktu: <strong>${esc(fmt(task.due_at))}</strong>.</p><form data-upload="${task.id}"><label for="pdf-${task.id}">File laporan PDF</label><input id="pdf-${task.id}" type="file" accept="application/pdf,.pdf" ${dueIsClosed(task)?'disabled':''}><label><input type="checkbox" data-confirm required ${dueIsClosed(task)?'disabled':''}> Saya sudah memeriksa isi laporan dan menggunakan konteks organisasi yang dibagikan ke akun saya.</label><button class="btn btn-accent" type="submit" ${dueIsClosed(task)?'disabled':''}>${dueIsClosed(task)?'Pengumpulan ditutup':task.submission?'Unggah pengganti':'Submit PDF'}</button></form><p class="task-message" data-upload-message role="status" aria-live="polite"></p></div>`;}
  function adminHtml(task){
    const local=task.due_at?new Date(new Date(task.due_at).getTime()+7*3600000).toISOString().slice(0,16):'';
    return `<form class="task-admin-controls" data-settings="${task.id}"><label>Deadline (WIB)<input type="datetime-local" name="due" value="${local}"></label><label class="task-publish"><input type="checkbox" name="published" ${task.published?'checked':''}> Terbitkan</label><button class="btn btn-accent">Simpan pengaturan</button><span data-settings-message role="status"></span></form><h3>Submission mahasiswa</h3><label>Kelas <select class="task-filter" data-class><option value="">Semua kelas</option>${task.classes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><p class="task-admin-summary" data-progress-summary></p><div data-progress></div>`;
  }
  function render(){
    $('tasks-list').innerHTML=tasks.map(task=>`<details class="task-card" data-task="${task.id}"><summary>${summary(task)}</summary><div class="task-body"><div class="task-tabs" role="tablist" aria-label="Bagian tugas">${[['instructions','Instruksi'],['context','Konteks organisasi'],['example','Contoh PDF'],['submit',isAdmin?'Submission & pengaturan':'Submit laporan']].map(([key,title],i)=>`<button type="button" role="tab" data-tab="${key}" id="tab-${key}-${task.id}" aria-controls="panel-${key}-${task.id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}">${title}</button>`).join('')}</div><section class="task-panel" role="tabpanel" id="panel-instructions-${task.id}" aria-labelledby="tab-instructions-${task.id}" data-panel="instructions">${task.slug==='it-governance-improvement'?governanceInstructions:`<p>${esc(task.description)}</p>`}</section><section class="task-panel" role="tabpanel" id="panel-context-${task.id}" aria-labelledby="tab-context-${task.id}" data-panel="context" hidden><div data-context><p>Memuat konteks organisasi…</p></div></section><section class="task-panel" role="tabpanel" id="panel-example-${task.id}" aria-labelledby="tab-example-${task.id}" data-panel="example" hidden>${task.slug==='it-governance-improvement'?governanceExample:'<p>Contoh belum tersedia.</p>'}</section><section class="task-panel" role="tabpanel" id="panel-submit-${task.id}" aria-labelledby="tab-submit-${task.id}" data-panel="submit" hidden>${isAdmin?adminHtml(task):uploadHtml(task)}</section></div></details>`).join('');
    badge();
  }
  async function load(){
    if(!profile)return;const ticket=++epoch;loading=true;button.removeAttribute('title');notice('Memuat tugas…');
    try{const {data,error}=await client.rpc('portal_assignment_list');if(error)throw error;if(ticket!==epoch)return;tasks=data?.tasks||[];isAdmin=Boolean(data?.is_admin);contexts.clear();progress.clear();render();notice(tasks.length?'':'Belum ada tugas yang tersedia untuk kelas Anda.');}
    catch(error){if(ticket===epoch){notice('Tugas belum dapat dimuat: '+error.message,true);button.title='Status tugas belum dapat dimuat; klik untuk mencoba kembali.';}}
    finally{if(ticket===epoch)loading=false;}
  }
  function caseHtml(task,data){
    const at=pages.get(task.id)||0,section=data.sections[at];
    return `${isAdmin?`<label>Preview varian <select class="task-filter" data-variant>${[1,2,3,4,5].map(v=>`<option ${v===data.variant?'selected':''}>${v}</option>`).join('')}</select></label>`:''}<div class="case-reader"><div class="case-top"><h3>Varian ${data.variant} · ${esc(data.title)}</h3><span class="case-progress">${at+1} / ${data.sections.length}</span></div><article class="case-page" aria-label="Narasi organisasi"><div class="case-watermark" aria-hidden="true">${esc(profile.name||profile.npm)} · ${esc(profile.npm)}\nUNTUK PEMBELAJARAN PRIBADI\n${esc(profile.npm)} · VARIAN ${data.variant}</div><h4>${esc(section.heading)}</h4><p>${esc(section.body)}</p></article><div class="case-controls"><button type="button" class="btn btn-ghost" data-page="-1" ${at===0?'disabled':''}>← Sebelumnya</button><span>Bagian ${at+1} dari ${data.sections.length}</span><button type="button" class="btn btn-primary" data-page="1" ${at===data.sections.length-1?'disabled':''}>Berikutnya →</button></div></div><p class="case-read-note">Baca bertahap, boleh kembali ke bagian sebelumnya. Narasi diberi watermark akun dan salinan langsung dibatasi; screenshot tetap dapat dilakukan oleh perangkat. Jangan membagikan konteks atau jawaban milik akun lain.</p>`;
  }
  async function context(card,variant){
    const task=tasks.find(t=>t.id===card.dataset.task),target=card.querySelector('[data-context]'),ticket=epoch;const request=(contextRequests.get(task.id)||0)+1;contextRequests.set(task.id,request);
    if(contexts.has(task.id)&&variant===undefined){target.innerHTML=caseHtml(task,contexts.get(task.id));return;}
    target.innerHTML='<p>Memuat konteks organisasi…</p>';
    try{const {data,error}=await client.rpc('portal_assignment_detail',{p_assignment_id:task.id,p_variant:variant??null});if(error)throw error;if(ticket!==epoch||!card.isConnected||contextRequests.get(task.id)!==request)return;contexts.set(task.id,data);pages.set(task.id,0);target.innerHTML=caseHtml(task,data);}
    catch(error){if(ticket===epoch&&contextRequests.get(task.id)===request)target.innerHTML=`<p class="task-error">${esc(error.message)}</p><button class="btn btn-ghost" data-context-retry>Coba lagi</button>`;}
  }
  async function adminProgress(card){
    const ticket=epoch,cls=card.querySelector('[data-class]').value,target=card.querySelector('[data-progress]');target.textContent='Memuat daftar mahasiswa…';
    try{const {data,error}=await client.rpc('admin_portal_assignment_progress',{p_assignment_id:card.dataset.task,p_class:cls||null});if(error)throw error;if(ticket!==epoch||!card.isConnected||card.querySelector('[data-class]').value!==cls)return;
      const rows=data.students||[];progress.set(card.dataset.task,rows);card.querySelector('[data-progress-summary]').textContent=`${rows.filter(s=>s.submission).length} dari ${rows.length} mahasiswa sudah submit`;
      target.innerHTML=rows.length?`<div class="task-table-scroll"><table class="task-table"><thead><tr><th>Mahasiswa</th><th>Kelas / varian</th><th>Status</th><th>Submit terakhir (WIB)</th><th>Laporan</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${esc(s.name)}<small>${esc(s.npm)}</small></td><td>${esc(s.class)}<small>Varian ${s.variant||'—'}</small></td><td>${s.submission?'Sudah submit':'Belum submit'}</td><td>${s.submission?esc(fmt(s.submission.submitted_at)):'—'}</td><td>${s.submission?`<button class="task-file-link" data-file="${esc(s.submission.storage_path)}">Buka PDF · v${s.submission.revision}</button>`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p>Tidak ada mahasiswa pada filter ini.</p>';
    }catch(error){if(ticket===epoch)target.textContent='Gagal memuat: '+error.message;}
  }
  function selectTab(card,key){
    card.querySelectorAll('[data-tab]').forEach(b=>{const yes=b.dataset.tab===key;b.setAttribute('aria-selected',String(yes));b.tabIndex=yes?0:-1;});
    card.querySelectorAll('[data-panel]').forEach(p=>{p.hidden=p.dataset.panel!==key;});
    if(key==='context')context(card);if(key==='submit'&&isAdmin)adminProgress(card);
  }
  workspace.addEventListener('click',async event=>{
    const card=event.target.closest('[data-task]');if(!card)return;
    const tab=event.target.closest('[data-tab]');if(tab){selectTab(card,tab.dataset.tab);return;}
    if(event.target.closest('[data-context-retry]')){context(card);return;}
    const page=event.target.closest('[data-page]');if(page){const data=contexts.get(card.dataset.task);if(!data)return;pages.set(card.dataset.task,Math.min(data.sections.length-1,Math.max(0,(pages.get(card.dataset.task)||0)+Number(page.dataset.page))));card.querySelector('[data-context]').innerHTML=caseHtml(tasks.find(t=>t.id===card.dataset.task),data);card.querySelector('.case-page').scrollIntoView({block:'nearest'});return;}
    const file=event.target.closest('[data-file]');if(file){const popup=window.open('about:blank','_blank');if(popup)popup.opener=null;file.disabled=true;try{const {data,error}=await client.storage.from(bucket).createSignedUrl(file.dataset.file,180);if(error)throw error;if(popup)popup.location.href=data.signedUrl;else{const link=document.createElement('a');link.href=data.signedUrl;link.textContent='Buka PDF';link.target='_blank';link.rel='noopener';file.after(link);}}catch(error){if(popup)popup.close();notice('PDF belum dapat dibuka: '+error.message,true);}finally{file.disabled=false;}}
  });
  workspace.addEventListener('keydown',event=>{const tab=event.target.closest('[data-tab]');if(!tab||!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;event.preventDefault();const card=tab.closest('[data-task]'),all=[...card.querySelectorAll('[data-tab]')],at=all.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?all.length-1:(at+(event.key==='ArrowRight'?1:all.length-1))%all.length;selectTab(card,all[next].dataset.tab);all[next].focus();});
  workspace.addEventListener('change',event=>{const card=event.target.closest('[data-task]');if(!card)return;if(event.target.matches('[data-class]'))adminProgress(card);if(event.target.matches('[data-variant]'))context(card,Number(event.target.value));if(event.target.matches('input[type=file]'))pending.delete(card.dataset.task);});
  for(const event of ['copy','cut','contextmenu','dragstart'])workspace.addEventListener(event,e=>{if(e.target.closest('.case-page'))e.preventDefault();});
  workspace.addEventListener('submit',async event=>{
    const upload=event.target.closest('[data-upload]'),settings=event.target.closest('[data-settings]');if(!upload&&!settings)return;event.preventDefault();
    const form=upload||settings,card=form.closest('[data-task]'),task=tasks.find(t=>t.id===card.dataset.task);if(busy.has(task.id))return;
    if(settings){const message=form.querySelector('[data-settings-message]');busy.add(task.id);form.classList.add('task-busy');try{const due=form.elements.due.value;const {error}=await client.rpc('admin_portal_assignment_settings',{p_assignment_id:task.id,p_due_at:due?new Date(due+':59+07:00').toISOString():null,p_published:form.elements.published.checked});if(error)throw error;task.due_at=due?new Date(due+':59+07:00').toISOString():null;task.published=form.elements.published.checked;card.querySelector('summary').innerHTML=summary(task);message.textContent='Tersimpan';}catch(error){message.textContent=error.message;}finally{busy.delete(task.id);form.classList.remove('task-busy');}return;}
    const message=card.querySelector('[data-upload-message]'),submit=form.querySelector('button[type=submit]'),ticket=epoch;
    busy.add(task.id);submit.disabled=true;message.classList.remove('task-error');
    try{
      if(dueIsClosed(task)&&!pending.has(task.id))throw new Error('Batas waktu pengumpulan telah berakhir.');
      const file=form.querySelector('input[type=file]').files[0];let item=pending.get(task.id);
      if(!item){await validatePdf(file);if(!form.querySelector('[data-confirm]').checked)throw new Error('Konfirmasi pemeriksaan laporan terlebih dahulu.');message.textContent='Mengunggah PDF…';const path=`${profile.id}/${task.id}/${crypto.randomUUID()}.pdf`;const {error}=await client.storage.from(bucket).upload(path,file,{contentType:'application/pdf',upsert:false});if(error)throw error;item={path,name:file.name};pending.set(task.id,item);}
      message.textContent='Mencatat submission…';const {data,error}=await client.rpc('portal_assignment_submit',{p_assignment_id:task.id,p_path:item.path,p_file_name:item.name});if(error)throw error;
      if(ticket!==epoch)return;pending.delete(task.id);task.submission=data.submission;card.querySelector('summary').innerHTML=summary(task);card.querySelector('[data-submitted]').innerHTML=submittedHtml(task);form.reset();submit.textContent='Unggah pengganti';message.textContent='Submission berhasil tersimpan. PDF dan waktu submit terlihat di atas.';badge();
      if(data.old_path)client.storage.from(bucket).remove([data.old_path]).catch(()=>{});
    }catch(error){if(ticket===epoch){message.classList.add('task-error');message.textContent=(pending.has(task.id)?'PDF sudah terunggah, tetapi pencatatan submission belum terkonfirmasi. Klik Coba simpan lagi untuk mengulangi pencatatan. ':'')+(error.message||'Koneksi gagal.');if(pending.has(task.id))submit.textContent='Coba simpan lagi';}}
    finally{busy.delete(task.id);if(ticket===epoch)submit.disabled=dueIsClosed(task)&&!pending.has(task.id);}
  });
  window.addEventListener('beforeunload',event=>{if(busy.size){event.preventDefault();event.returnValue='';}});
  setInterval(()=>{if(!profile||document.hidden)return;for(const task of tasks){if(!dueIsClosed(task))continue;const card=$('tasks-list').querySelector(`[data-task="${task.id}"]`);if(card){card.querySelector('summary').innerHTML=summary(task);card.querySelectorAll('[data-upload] input').forEach(e=>e.disabled=true);const retry=card.querySelector('[data-upload] button');if(retry)retry.disabled=!pending.has(task.id);}}},30000);
  return {setProfile(next){
    if(profile?.id===next?.id&&Boolean(profile?.is_admin)===Boolean(next?.is_admin))return;
    epoch++;profile=next;isAdmin=Boolean(next?.is_admin);tasks=[];contexts.clear();pages.clear();pending.clear();progress.clear();contextRequests.clear();busy.clear();loading=false;$('tasks-list').replaceChildren();notice('');button.hidden=!next;badge();route();if(next&&!loading)load();
  }};
}
