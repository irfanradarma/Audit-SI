import { governanceInstructions, governanceExample } from './portal-assignment-content.js?v=20261213-full-practices';
import { createPortalResume } from './portal-resume.js?v=20261220-deadline2';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>value?new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long',timeStyle:'short'})+' WIB':'Belum ditentukan';
const bucket='portal-assignment-reports';
const excelMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const isTeam=task=>task.submission_mode==='team';
export const dueIsClosed=(task,now=Date.now())=>Boolean(task.due_at&&new Date(task.due_at).getTime()<now);
export async function validatePdf(file){
  if(!file||!file.name.toLowerCase().endsWith('.pdf')||file.name.length>180)throw new Error('Pilih satu file berformat PDF (nama maksimal 180 karakter).');
  if(file.size>20*1024*1024)throw new Error('Ukuran PDF maksimal 20 MB.');
  if(file.size<5||new TextDecoder().decode(await file.slice(0,5).arrayBuffer())!=='%PDF-')throw new Error('Isi file bukan PDF yang valid. Ekspor laporan menjadi PDF terlebih dahulu.');
}
export async function validateExcel(file){
  if(!file||!file.name.toLowerCase().endsWith('.xlsx')||file.name.length>180)throw new Error('Pilih workbook Excel .xlsx (nama maksimal 180 karakter).');
  if(file.size>20*1024*1024)throw new Error('Ukuran Excel maksimal 20 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer()),names=new TextDecoder('latin1').decode(bytes);
  if(bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4||!names.includes('xl/workbook.xml')||!names.includes('[Content_Types].xml'))throw new Error('Isi file bukan workbook .xlsx yang valid. Simpan Design Toolkit sebagai Excel .xlsx.');
}
export function submissionFiles(s){
  if(!s)return [];
  return s.excel_path?[{kind:'PDF laporan',path:s.pdf_path,name:s.pdf_name,size:s.pdf_size},{kind:'Excel toolkit',path:s.excel_path,name:s.excel_name,size:s.excel_size}]:[{kind:'PDF laporan',path:s.storage_path,name:s.file_name,size:s.file_size}];
}

export function createPortalAssignments(client){
  const $=id=>document.getElementById(id);
  let profile=null,tasks=[],epoch=0,loading=false,isAdmin=false,polling=false;
  const resumes=createPortalResume(client,{getProfile:()=>profile,onSaved:(id,saved)=>{const task=tasks.find(t=>t.id===id);if(!task)return;task.submission=saved;const card=document.querySelector(`[data-task="${id}"]`);if(card)card.querySelector('summary').innerHTML=summary(task);badge();}});
  const contextRequests=new Map(),contexts=new Map(),pages=new Map(),pending=new Map(),editVersions=new Map(),progress=new Map(),busy=new Set();
  const button=document.createElement('button');button.id='portal-tasks';button.type='button';button.className='btn btn-ghost';button.hidden=true;
  button.innerHTML='Tugas <span class="tasks-bubble" hidden></span>';
  document.querySelector('.hero-actions').append(button);
  const workspace=document.createElement('section');workspace.id='tasks-workspace';workspace.hidden=true;
  workspace.innerHTML=`<div class="tasks-heading"><div><h1>Tugas</h1><p id="tasks-subtitle">Tugas perkuliahan · Ganjil 2026</p></div><div class="tasks-heading-actions"><button class="btn btn-ghost" id="tasks-back">← Materi</button><button class="btn btn-ghost" id="tasks-reload">Muat ulang</button></div></div><p id="tasks-notice" class="tasks-notice" role="status" aria-live="polite"></p><div id="tasks-list"></div>`;
  document.body.insertBefore(workspace,document.querySelector('footer'));

  function notice(message,error=false){$('tasks-notice').textContent=message;$('tasks-notice').classList.toggle('error',error);}
  function badge(){
    const count=isAdmin?0:tasks.filter(t=>t.kind==='resume'?(t.submission?.filled||0)<(t.submission?.total||125):!t.submission).length,bubble=button.querySelector('.tasks-bubble');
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
  $('tasks-reload').onclick=()=>{if(resumes.hasPending()){notice('Masih ada resume yang belum tersimpan di server. Tunggu konfirmasi atau buat Backup draft di editor.');return;}if(busy.size){notice('Tunggu hingga proses unggah selesai.');return;}if(workspace.querySelector('input[type=file]')&&[...workspace.querySelectorAll('input[type=file]')].some(f=>f.files.length)){notice('Masih ada file yang dipilih. Submit dahulu agar pilihan file tidak hilang.');return;}load();};
  window.addEventListener('hashchange',route);
  function summary(task){
    if(task.kind==='resume')return resumes.summary(task,isAdmin);
    const closed=dueIsClosed(task);
    return `<span><span class="task-summary-title">${esc(task.title)}</span><span class="task-summary-meta"><span>Deadline: ${esc(fmt(task.due_at))}</span>${task.team?`<span>${esc(task.team.class)} · ${esc(task.team.label)}</span>`:''}${task.variant?`<span>Varian ${task.variant}</span>`:''}${isAdmin?`<span>${task.published?'Terbit':'Draft'}</span>`:''}</span></span><span class="task-summary-side"><span class="task-status ${task.submission?'done':closed?'closed':'pending'}">${isAdmin?'Kelola tugas':task.submission?'Sudah submit':closed?'Belum submit · ditutup':'Belum submit'}</span><span class="task-chevron" aria-hidden="true">⌄</span></span>`;
  }

  function teamHtml(task){
    if(!isTeam(task)||isAdmin)return '';
    if(!task.team)return '<div class="task-callout">Kelompok belum ditetapkan. Hubungi dosen.</div>';
    return `<div class="task-team"><span class="task-kicker">Kelompok Anda · ${esc(task.team.class)}</span><h3>${esc(task.team.label)} <small>· Varian ${task.team.variant}</small></h3><ul>${task.team.members.map(m=>`<li><strong>${esc(m.name)}</strong><small>${esc(m.npm)}${m.npm===profile.npm?' · Anda':''}</small></li>`).join('')}</ul><p>Cukup satu perwakilan mengunggah PDF laporan dan Excel toolkit. Status dan file terakhir berlaku untuk seluruh anggota.</p></div>`;
  }
  function fileButtons(s){return submissionFiles(s).map(f=>`<div class="task-submission-file"><strong>${esc(f.kind)}</strong><button type="button" class="task-file-link" data-file="${esc(f.path)}">${esc(f.name)}</button><small>${(f.size/1024/1024).toFixed(2)} MB</small></div>`).join('');}
  function submittedHtml(task){
    const s=task.submission;if(!s)return `<p>Belum ada ${isTeam(task)?'paket PDF + Excel yang dikumpulkan kelompok Anda':'laporan yang dikumpulkan untuk akun Anda'}.</p>`;
    const uploader=task.team?.members.find(m=>m.npm===s.submitted_by_npm);
    return `<div class="task-submit-info"><h4>Sudah submit${isTeam(task)?' via kelompok':''}</h4>${fileButtons(s)}<small>${esc(fmt(s.submitted_at))} · Versi ${s.revision}${s.submitted_by_npm?' · Diunggah oleh '+esc(uploader?.name||s.submitted_by_npm):''}</small><p>${isTeam(task)?'Paket terakhir ini adalah submission seluruh anggota kelompok. Anda tidak perlu mengunggah ulang jika sudah sesuai.':'PDF ini adalah laporan terakhir yang tersimpan untuk akun Anda.'}</p></div>`;
  }
  function uploadHtml(task){
    const closed=dueIsClosed(task),blocked=closed||(isTeam(task)&&!task.team),id=task.id;
    return `<div data-submitted>${submittedHtml(task)}</div><div class="task-upload-box"><h4>${task.submission?'Ganti submission':'Kumpulkan tugas'}</h4><p>${isTeam(task)?'Satu paket: PDF laporan + Excel toolkit (.xlsx), masing-masing maksimal 20 MB. Cukup satu perwakilan.':'Satu PDF, maksimal 20 MB.'} Batas waktu: <strong>${esc(fmt(task.due_at))}</strong>.</p><form data-upload="${id}"><label for="pdf-${id}">PDF laporan</label><input id="pdf-${id}" data-file-kind="pdf" type="file" accept="application/pdf,.pdf" ${blocked?'disabled':''}>${isTeam(task)?`<label for="excel-${id}">Excel Design Toolkit (.xlsx)</label><input id="excel-${id}" data-file-kind="excel" type="file" accept=".xlsx,${excelMime}" ${blocked?'disabled':''}>`:''}<label><input type="checkbox" data-confirm required ${blocked?'disabled':''}> Saya sudah memeriksa seluruh file dan memakai konteks organisasi ${isTeam(task)?'kelompok kami':'yang dibagikan ke akun saya'}.</label><button class="btn btn-accent" type="submit" ${blocked?'disabled':''}>${closed?'Pengumpulan ditutup':task.submission?'Unggah pengganti':isTeam(task)?'Submit PDF + Excel':'Submit PDF'}</button></form><p class="task-message" data-upload-message role="status" aria-live="polite"></p></div>`;
  }
  function adminHtml(task){
    const local=task.due_at?new Date(new Date(task.due_at).getTime()+7*3600000).toISOString().slice(0,16):'';
    return `<form class="task-admin-controls" data-settings="${task.id}"><label>Deadline (WIB)<input type="datetime-local" name="due" value="${local}"></label><label class="task-publish"><input type="checkbox" name="published" ${task.published?'checked':''}> Terbitkan</label><button class="btn btn-accent">Simpan pengaturan</button><span data-settings-message role="status"></span></form><h3>Submission ${isTeam(task)?'kelompok':'mahasiswa'}</h3><label>Kelas <select class="task-filter" data-class><option value="">Semua kelas</option>${task.classes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label><p class="task-admin-summary" data-progress-summary></p><div data-progress></div>`;
  }
  function render(){
    $('tasks-list').innerHTML=tasks.map(task=>`<details class="task-card" data-task="${task.id}"><summary>${summary(task)}</summary><div class="task-body">${teamHtml(task)}<div class="task-tabs" role="tablist" aria-label="Bagian tugas">${[['instructions','Instruksi'],['context','Konteks organisasi'],['example','Contoh PDF'],['submit',isAdmin?'Submission & pengaturan':'Submit laporan']].map(([key,title],i)=>`<button type="button" role="tab" data-tab="${key}" id="tab-${key}-${task.id}" aria-controls="panel-${key}-${task.id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}">${title}</button>`).join('')}</div><section class="task-panel" role="tabpanel" id="panel-instructions-${task.id}" aria-labelledby="tab-instructions-${task.id}" data-panel="instructions">${task.slug==='it-governance-improvement'?governanceInstructions:`<p>${esc(task.description)}</p>`}</section><section class="task-panel" role="tabpanel" id="panel-context-${task.id}" aria-labelledby="tab-context-${task.id}" data-panel="context" hidden><div data-context><p>Memuat konteks organisasi…</p></div></section><section class="task-panel" role="tabpanel" id="panel-example-${task.id}" aria-labelledby="tab-example-${task.id}" data-panel="example" hidden>${task.slug==='it-governance-improvement'?governanceExample:'<p>Contoh belum tersedia.</p>'}</section><section class="task-panel" role="tabpanel" id="panel-submit-${task.id}" aria-labelledby="tab-submit-${task.id}" data-panel="submit" hidden>${isAdmin?adminHtml(task):uploadHtml(task)}</section></div></details>`).join('');
    for(const task of tasks.filter(t=>t.kind==='resume')){const card=$('tasks-list').querySelector(`[data-task="${task.id}"]`);card.innerHTML=`<summary>${summary(task)}</summary>`+resumes.body(task,isAdmin);}
    badge();
  }
  async function load(){
    if(!profile)return;const ticket=++epoch;loading=true;button.removeAttribute('title');notice('Memuat tugas…');
    try{const {data,error}=await client.rpc('portal_assignment_list');if(error)throw error;if(ticket!==epoch)return;tasks=data?.tasks||[];isAdmin=Boolean(data?.is_admin);contexts.clear();progress.clear();pending.clear();editVersions.clear();render();notice(tasks.length?'':'Belum ada tugas yang tersedia untuk kelas Anda.');}
    catch(error){if(ticket===epoch){notice('Tugas belum dapat dimuat: '+error.message,true);button.title='Status tugas belum dapat dimuat; klik untuk mencoba kembali.';}}
    finally{if(ticket===epoch)loading=false;}
  }

  async function refreshShared(){
    if(!profile||isAdmin||document.hidden||loading||polling||busy.size)return;const ticket=epoch;polling=true;
    try{const {data,error}=await client.rpc('portal_assignment_list');if(error)throw error;if(ticket!==epoch)return;
      for(const fresh of data?.tasks||[]){const old=tasks.find(t=>t.id===fresh.id);if(!old)continue;const changed=JSON.stringify(old.submission)!==JSON.stringify(fresh.submission);Object.assign(old,fresh);
        const card=$('tasks-list').querySelector(`[data-task="${old.id}"]`);if(!card)continue;card.querySelector('summary').innerHTML=summary(old);
        if(changed){const heading=card.querySelector('.task-upload-box>h4');if(heading)heading.textContent=fresh.submission?'Ganti submission':'Kumpulkan tugas';const target=card.querySelector('[data-submitted]');if(target)target.innerHTML=submittedHtml(old);
          const msg=card.querySelector('[data-upload-message]');if(msg&&fresh.submission)msg.textContent=editVersions.has(old.id)?'Ada submission baru dari rekan kelompok. Periksa file terakhir sebelum mengunggah pengganti.':'Submission kelompok diperbarui. File terakhir tersedia di atas.';
          const submit=card.querySelector('[data-upload] button');if(submit&&!dueIsClosed(old))submit.textContent=old.submission?'Unggah pengganti':isTeam(old)?'Submit PDF + Excel':'Submit PDF';
        }
      }badge();
    }catch{}finally{if(ticket===epoch)polling=false;}
  }
  window.addEventListener('focus',refreshShared);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShared();});
  setInterval(refreshShared,15000);
  function caseHtml(task,data){
    const at=pages.get(task.id)||0,section=data.sections[at];
    return `${isAdmin?`<label>Preview varian <select class="task-filter" data-variant>${[1,2,3,4,5].map(v=>`<option ${v===data.variant?'selected':''}>${v}</option>`).join('')}</select></label>`:''}<div class="case-reader"><div class="case-top"><h3>Varian ${data.variant} · ${esc(data.title)}</h3><span class="case-progress">${at+1} / ${data.sections.length}</span></div><article class="case-page" aria-label="Narasi organisasi"><div class="case-watermark" aria-hidden="true">${esc(profile.name||profile.npm)} · ${esc(profile.npm)}\n${esc(task.team?.label||'UNTUK PEMBELAJARAN PRIBADI')}\n${esc(task.team?.class||profile.npm)} · VARIAN ${data.variant}</div><h4>${esc(section.heading)}</h4><p>${esc(section.body)}</p></article><div class="case-controls"><button type="button" class="btn btn-ghost" data-page="-1" ${at===0?'disabled':''}>← Sebelumnya</button><span>Bagian ${at+1} dari ${data.sections.length}</span><button type="button" class="btn btn-primary" data-page="1" ${at===data.sections.length-1?'disabled':''}>Berikutnya →</button></div></div><p class="case-read-note">Baca bertahap dan diskusikan bersama anggota kelompok Anda. Narasi diberi watermark akun; screenshot perangkat tetap dapat dilakukan. Jangan membagikan konteks atau jawaban kepada kelompok lain.</p>`;
  }
  async function context(card,variant){
    const task=tasks.find(t=>t.id===card.dataset.task),target=card.querySelector('[data-context]'),ticket=epoch;const request=(contextRequests.get(task.id)||0)+1;contextRequests.set(task.id,request);
    if(contexts.has(task.id)&&variant===undefined){target.innerHTML=caseHtml(task,contexts.get(task.id));return;}
    target.innerHTML='<p>Memuat konteks organisasi…</p>';
    try{const {data,error}=await client.rpc('portal_assignment_detail',{p_assignment_id:task.id,p_variant:variant??null});if(error)throw error;if(ticket!==epoch||!card.isConnected||contextRequests.get(task.id)!==request)return;contexts.set(task.id,data);pages.set(task.id,0);target.innerHTML=caseHtml(task,data);}
    catch(error){if(ticket===epoch&&contextRequests.get(task.id)===request)target.innerHTML=`<p class="task-error">${esc(error.message)}</p><button class="btn btn-ghost" data-context-retry>Coba lagi</button>`;}
  }

  async function adminProgress(card){
    const resumeTask=tasks.find(t=>t.id===card.dataset.task);if(resumeTask?.kind==='resume')return resumes.progress(card,resumeTask);
    const ticket=epoch,task=tasks.find(t=>t.id===card.dataset.task),cls=card.querySelector('[data-class]').value,target=card.querySelector('[data-progress]');target.textContent='Memuat daftar submission…';
    try{const {data,error}=await client.rpc('admin_portal_assignment_progress',{p_assignment_id:card.dataset.task,p_class:cls||null});if(error)throw error;if(ticket!==epoch||!card.isConnected||card.querySelector('[data-class]').value!==cls)return;
      const students=data.students||[],rows=isTeam(task)?data.teams||[]:students;
      card.querySelector('[data-progress-summary]').textContent=isTeam(task)?`${rows.filter(s=>s.submission).length} dari ${rows.length} kelompok sudah submit · ${students.filter(s=>s.submission).length} dari ${students.length} mahasiswa terwakili`:`${rows.filter(s=>s.submission).length} dari ${rows.length} mahasiswa sudah submit`;
      target.innerHTML=rows.length?`<div class="task-table-scroll"><table class="task-table"><thead><tr><th>${isTeam(task)?'Kelompok / anggota':'Mahasiswa'}</th><th>Kelas / varian</th><th>Status</th><th>Submit terakhir (WIB)</th><th>File</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${isTeam(task)?`<strong>${esc(s.label)}</strong>${s.members.map(m=>`<small>${esc(m.name)} (${esc(m.npm)})</small>`).join('')}`:`${esc(s.name)}<small>${esc(s.npm)}</small>`}</td><td>${esc(s.class)}<small>Varian ${s.variant||'—'}</small></td><td>${s.submission?'Sudah submit':'Belum submit'}</td><td>${s.submission?esc(fmt(s.submission.submitted_at)):'—'}${s.submission?.submitted_by_npm?`<small>Oleh ${esc(s.submission.submitted_by_npm)}</small>`:''}</td><td>${s.submission?submissionFiles(s.submission).map(f=>`<button type="button" class="task-file-link" data-file="${esc(f.path)}">${esc(f.kind)} · v${s.submission.revision}</button><br>`).join(''):'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p>Tidak ada kelompok/mahasiswa pada filter ini.</p>';
    }catch(error){if(ticket===epoch)target.textContent='Gagal memuat: '+error.message;}
  }
  function selectTab(card,key){
    if(key==='resume')resumes.open(card,tasks.find(t=>t.id===card.dataset.task));
    card.querySelectorAll('[data-tab]').forEach(b=>{const yes=b.dataset.tab===key;b.setAttribute('aria-selected',String(yes));b.tabIndex=yes?0:-1;});
    card.querySelectorAll('[data-panel]').forEach(p=>{p.hidden=p.dataset.panel!==key;});
    if(key==='context')context(card);if(key==='submit'&&isAdmin)adminProgress(card);
  }
  workspace.addEventListener('click',async event=>{
    const card=event.target.closest('[data-task]');if(!card)return;
    const currentTask=tasks.find(t=>t.id===card.dataset.task);if(currentTask?.kind==='resume'&&resumes.click(event,card,currentTask))return;
    const tab=event.target.closest('[data-tab]');if(tab){selectTab(card,tab.dataset.tab);return;}
    if(event.target.closest('[data-context-retry]')){context(card);return;}
    const page=event.target.closest('[data-page]');if(page){const data=contexts.get(card.dataset.task);if(!data)return;pages.set(card.dataset.task,Math.min(data.sections.length-1,Math.max(0,(pages.get(card.dataset.task)||0)+Number(page.dataset.page))));card.querySelector('[data-context]').innerHTML=caseHtml(tasks.find(t=>t.id===card.dataset.task),data);card.querySelector('.case-page').scrollIntoView({block:'nearest'});return;}
    const file=event.target.closest('[data-file]');if(file){const popup=window.open('about:blank','_blank');if(popup)popup.opener=null;file.disabled=true;try{const {data,error}=await client.storage.from(bucket).createSignedUrl(file.dataset.file,180);if(error)throw error;if(popup)popup.location.href=data.signedUrl;else{const link=document.createElement('a');link.href=data.signedUrl;link.textContent='Unduh file';link.target='_blank';link.rel='noopener';file.after(link);}}catch(error){if(popup)popup.close();notice('File belum dapat dibuka: '+error.message,true);}finally{file.disabled=false;}}
  });
  workspace.addEventListener('keydown',event=>{const tab=event.target.closest('[data-tab]');if(!tab||!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;event.preventDefault();const card=tab.closest('[data-task]'),all=[...card.querySelectorAll('[data-tab]')],at=all.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?all.length-1:(at+(event.key==='ArrowRight'?1:all.length-1))%all.length;selectTab(card,all[next].dataset.tab);all[next].focus();});
  workspace.addEventListener('change',event=>{const card=event.target.closest('[data-task]');if(!card)return;if(event.target.matches('[data-class]'))adminProgress(card);if(event.target.matches('[data-variant]'))context(card,Number(event.target.value));if(event.target.matches('input[type=file]')){pending.delete(card.dataset.task);if(!editVersions.has(card.dataset.task))editVersions.set(card.dataset.task,tasks.find(t=>t.id===card.dataset.task)?.submission?.revision||0);}});
  for(const event of ['copy','cut','contextmenu','dragstart'])workspace.addEventListener(event,e=>{if(e.target.closest('.case-page'))e.preventDefault();});
  workspace.addEventListener('submit',async event=>{
    const upload=event.target.closest('[data-upload]'),settings=event.target.closest('[data-settings]');if(!upload&&!settings)return;event.preventDefault();
    const form=upload||settings,card=form.closest('[data-task]'),task=tasks.find(t=>t.id===card.dataset.task);if(busy.has(task.id))return;
    if(settings){const message=form.querySelector('[data-settings-message]');busy.add(task.id);form.classList.add('task-busy');try{const due=form.elements.due.value;const {error}=await client.rpc('admin_portal_assignment_settings',{p_assignment_id:task.id,p_due_at:due?new Date(due+':59+07:00').toISOString():null,p_published:form.elements.published.checked});if(error)throw error;task.due_at=due?new Date(due+':59+07:00').toISOString():null;task.published=form.elements.published.checked;card.querySelector('summary').innerHTML=summary(task);message.textContent='Tersimpan';}catch(error){message.textContent=error.message;}finally{busy.delete(task.id);form.classList.remove('task-busy');}return;}
    const message=card.querySelector('[data-upload-message]'),submit=form.querySelector('button[type=submit]'),ticket=epoch;
    busy.add(task.id);submit.disabled=true;message.classList.remove('task-error');
    try{
      if(dueIsClosed(task)&&!pending.has(task.id))throw new Error('Batas waktu pengumpulan telah berakhir.');

      if(isTeam(task)&&!task.team)throw new Error('Kelompok belum ditetapkan. Hubungi dosen.');
      let item=pending.get(task.id);
      if(!item){
        const pdf=form.querySelector('[data-file-kind=pdf]').files[0],excel=form.querySelector('[data-file-kind=excel]')?.files[0];
        await validatePdf(pdf);if(isTeam(task))await validateExcel(excel);
        if(!form.querySelector('[data-confirm]').checked)throw new Error('Konfirmasi pemeriksaan seluruh file terlebih dahulu.');
        item={pdf:{file:pdf},excel:excel?{file:excel}:null,revision:editVersions.get(task.id)??task.submission?.revision??0};pending.set(task.id,item);
      }
      const uploadFile=async(kind,entry)=>{
        if(!entry||entry.path)return;message.textContent=`Mengunggah ${kind==='pdf'?'PDF laporan':'Excel toolkit'}…`;
        const ext=kind==='pdf'?'pdf':'xlsx',path=isTeam(task)?`teams/${task.team.id}/${crypto.randomUUID()}.${ext}`:`${profile.id}/${task.id}/${crypto.randomUUID()}.pdf`;
        const {error}=await client.storage.from(bucket).upload(path,entry.file,{contentType:kind==='pdf'?'application/pdf':excelMime,upsert:false});if(error)throw error;entry.path=path;entry.name=entry.file.name;
      };
      await uploadFile('pdf',item.pdf);await uploadFile('excel',item.excel);message.textContent='Mencatat submission…';
      const result=isTeam(task)?await client.rpc('portal_assignment_team_submit',{p_assignment_id:task.id,p_team_id:task.team.id,p_pdf_path:item.pdf.path,p_pdf_name:item.pdf.name,p_excel_path:item.excel.path,p_excel_name:item.excel.name,p_expected_revision:item.revision}):await client.rpc('portal_assignment_submit',{p_assignment_id:task.id,p_path:item.pdf.path,p_file_name:item.pdf.name});
      if(result.error)throw result.error;if(ticket!==epoch)return;
      pending.delete(task.id);editVersions.delete(task.id);task.submission=result.data.submission;card.querySelector('.task-upload-box>h4').textContent='Ganti submission';card.querySelector('summary').innerHTML=summary(task);card.querySelector('[data-submitted]').innerHTML=submittedHtml(task);form.reset();submit.textContent='Unggah pengganti';message.textContent=isTeam(task)?'Submission kelompok berhasil tersimpan. Seluruh anggota dapat melihat dan mengunduh PDF serta Excel yang sama.':'Submission berhasil tersimpan. PDF dan waktu submit terlihat di atas.';badge();
      const old=result.data.old_paths||(result.data.old_path?[result.data.old_path]:[]);if(old.length)client.storage.from(bucket).remove(old).catch(()=>{});

    }catch(error){if(ticket===epoch){message.classList.add('task-error');
      if(error.message?.includes('Submission kelompok telah berubah')){const draft=pending.get(task.id),unused=[draft?.pdf?.path,draft?.excel?.path].filter(Boolean);pending.delete(task.id);editVersions.delete(task.id);form.reset();if(unused.length)client.storage.from(bucket).remove(unused).catch(()=>{});message.textContent=error.message+' Pilihan file dikosongkan; klik Muat ulang untuk memeriksa submission terbaru.';submit.textContent='Unggah pengganti';}
      else{message.textContent=(pending.has(task.id)?'Submission belum lengkap/terkonfirmasi. Klik Coba simpan lagi untuk melanjutkan tanpa mengunggah ulang file yang sudah berhasil. ':'')+(error.message||'Koneksi gagal.');if(pending.has(task.id))submit.textContent='Coba simpan lagi';}
    }}
    finally{busy.delete(task.id);if(ticket===epoch)submit.disabled=(dueIsClosed(task)&&!pending.has(task.id))||(isTeam(task)&&!task.team);}
  });
  window.addEventListener('beforeunload',event=>{if(busy.size||resumes.hasPending()){event.preventDefault();event.returnValue='';}});
  setInterval(()=>{if(!profile||document.hidden)return;for(const task of tasks){if(!dueIsClosed(task))continue;const card=$('tasks-list').querySelector(`[data-task="${task.id}"]`);if(card){card.querySelector('summary').innerHTML=summary(task);card.querySelectorAll('[data-upload] input').forEach(e=>e.disabled=true);const retry=card.querySelector('[data-upload] button');if(retry)retry.disabled=!pending.has(task.id);}}},30000);
  return {hasPending(){return resumes.hasPending()||busy.size>0;},setProfile(next){
    if(profile?.id===next?.id&&Boolean(profile?.is_admin)===Boolean(next?.is_admin))return;
    resumes.dispose();epoch++;profile=next;isAdmin=Boolean(next?.is_admin);tasks=[];contexts.clear();pages.clear();pending.clear();progress.clear();contextRequests.clear();busy.clear();editVersions.clear();loading=false;polling=false;$('tasks-list').replaceChildren();notice('');button.hidden=!next;badge();route();if(next&&!loading)load();
  }};
}
