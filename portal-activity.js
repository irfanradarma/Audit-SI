const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const meetings=Array.from({length:16},(_,i)=>i+1);

export function createPortalActivity(client){
  let profile=null,active=false,students=[],classes=[],epoch=0,mine={},identity=0,mineRequest=null;
  const pending=new Set(),$=id=>document.getElementById(id);
  const workspace=document.createElement('section');
  workspace.id='activity-workspace';workspace.hidden=true;
  workspace.innerHTML=`<div class="admin-heading"><div><h1>Aktivitas</h1><p class="admin-sub">Bintang partisipasi · Ganjil 2026</p></div><button id="activity-reload" class="btn btn-ghost">Muat ulang</button></div>
    <div class="admin-toolbar"><label>Kelas<select id="activity-class" class="admin-input"><option value="">Pilih kelas</option></select></label><label>Cari mahasiswa<input id="activity-search" class="admin-input" placeholder="Nama atau NPM" type="search"></label></div>
    <p class="admin-note">Pilih 1–3 bintang pada pertemuan yang sesuai. Perubahan otomatis tersimpan. Pilih — untuk menghapus bintang.</p>
    <p id="activity-status" role="status" aria-live="polite"></p><div id="activity-grid"></div>`;
  document.body.insertBefore(workspace,document.querySelector('footer'));
  const starStatus=document.createElement('span');starStatus.id='portal-stars-status';starStatus.setAttribute('role','status');starStatus.hidden=true;document.querySelector('.account-area').append(starStatus);

  function paint(){
    const area=$('content-ganjil2026');if(!area)return;
    area.querySelectorAll('.portal-stars-badge').forEach(b=>b.remove());
    if(!profile||profile.is_admin)return;
    area.querySelectorAll('[data-week]').forEach(row=>{
      if(!row.matches('tr,.week-card,.exam-card'))return;
      const meeting=Number(row.dataset.week),count=Number(mine[meeting]||0);if(count<1||count>3)return;
      const target=row.querySelector('.topic-cell,.week-topic,td[colspan]')||row;
      const badge=document.createElement('span');badge.className='portal-stars-badge';badge.textContent='★'.repeat(count);badge.title=`Pertemuan ${meeting}: ${count} bintang`;badge.setAttribute('aria-label',badge.title);target.append(badge);
    });
  }
  document.addEventListener('portal:materials-rendered',paint);
  async function loadMine(){
    if(!profile||profile.is_admin||document.hidden)return;
    if(mineRequest)return mineRequest;
    const ticket=identity;
    const task=(async()=>{
      try{const {data,error}=await client.rpc('portal_my_stars');if(error)throw error;if(ticket!==identity)return;mine=data||{};starStatus.hidden=true;paint();}
      catch{if(ticket===identity){starStatus.textContent='Bintang belum dapat dimuat. Coba muat ulang.';starStatus.hidden=false;}}
    })();
    mineRequest=task;
    try{await task;}finally{if(mineRequest===task)mineRequest=null;}
  }
  window.addEventListener('focus',loadMine);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadMine();});
  setInterval(loadMine,60000);

  function render(){
    const cls=$('activity-class').value,q=$('activity-search').value.trim().toLowerCase(),rows=students.filter(s=>!q||[s.name,s.npm].some(v=>String(v).toLowerCase().includes(q)));
    if(!cls){$('activity-grid').innerHTML='<p class="activity-empty">Pilih kelas untuk melihat mahasiswa dan bintang setiap pertemuan.</p>';return;}
    if(!rows.length){$('activity-grid').innerHTML='<p class="activity-empty">Tidak ada mahasiswa yang sesuai.</p>';return;}
    $('activity-grid').innerHTML=`<div class="activity-scroll" tabindex="0" aria-label="Tabel bintang, geser ke kanan untuk pertemuan selanjutnya"><table class="activity-table"><caption>${escape(cls)} · ${rows.length} mahasiswa · Pertemuan 1–16</caption><thead><tr><th scope="col">Mahasiswa</th>${meetings.map(n=>`<th scope="col" title="Pertemuan ${n}">P${n}</th>`).join('')}<th scope="col">Total</th></tr></thead><tbody>${rows.map(s=>`<tr data-student="${escape(s.npm)}"><th scope="row">${escape(s.name)}<small>${escape(s.npm)}${s.registered?'':' · Belum daftar'}</small></th>${meetings.map(n=>{const value=Number(s.stars[n]||0),key=JSON.stringify([cls,s.npm,n]);return `<td><select class="activity-stars ${value?'awarded':''}" data-npm="${escape(s.npm)}" data-meeting="${n}" aria-label="Bintang ${escape(s.name)}, pertemuan ${n}" ${pending.has(key)?'disabled':''}>${[0,1,2,3].map(v=>`<option value="${v}" ${v===value?'selected':''}>${v?'★'.repeat(v):'—'}</option>`).join('')}</select></td>`;}).join('')}<td class="activity-total">${Object.values(s.stars).reduce((a,b)=>a+Number(b),0)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  async function load(){
    if(!active||!profile?.is_admin)return;
    const ticket=++epoch,cls=$('activity-class').value;
    $('activity-grid').setAttribute('aria-busy','true');$('activity-status').textContent='Memuat…';
    try{
      const {data,error}=await client.rpc('admin_portal_activity',{p_class:cls||null});if(error)throw error;if(ticket!==epoch||!active)return;
      classes=data.classes||[];students=data.students||[];
      $('activity-class').innerHTML='<option value="">Pilih kelas</option>'+classes.map(c=>`<option value="${escape(c)}">${escape(c)}</option>`).join('');
      $('activity-class').value=classes.includes(cls)?cls:'';$('activity-status').textContent='';render();
    }catch(error){if(ticket===epoch){$('activity-grid').replaceChildren();$('activity-status').textContent='Gagal memuat: '+error.message;}}
    finally{if(ticket===epoch)$('activity-grid').removeAttribute('aria-busy');}
  }
  $('activity-class').onchange=load;$('activity-search').oninput=render;$('activity-reload').onclick=load;
  $('activity-grid').onchange=async event=>{
    const select=event.target.closest('select[data-meeting]');if(!select||!active||!profile?.is_admin)return;
    const cls=$('activity-class').value,npm=select.dataset.npm,meeting=Number(select.dataset.meeting),value=Number(select.value),student=students.find(s=>s.npm===npm),previous=Number(student?.stars[meeting]||0),key=JSON.stringify([cls,npm,meeting]);
    if(pending.has(key))return;pending.add(key);select.disabled=true;$('activity-status').textContent='Menyimpan…';
    try{
      const {error}=await client.rpc('admin_portal_set_stars',{p_class:cls,p_npm:npm,p_meeting:meeting,p_stars:value});if(error)throw error;
      if(!active||$('activity-class').value!==cls||!profile?.is_admin)return;
      const current=students.find(s=>s.npm===npm);if(current){if(value)current.stars[meeting]=value;else delete current.stars[meeting];}
      if(select.isConnected){select.classList.toggle('awarded',value>0);select.closest('tr').querySelector('.activity-total').textContent=Object.values(current?.stars||{}).reduce((a,b)=>a+Number(b),0);}
      $('activity-status').textContent=`Tersimpan · ${student?.name||npm} · Pertemuan ${meeting}: ${value?value+' bintang':'dihapus'}`;
    }catch(error){if(active&&$('activity-class').value===cls){if(select.isConnected)select.value=String(previous);$('activity-status').textContent='Gagal menyimpan: '+error.message;}}
    finally{pending.delete(key);if(select.isConnected)select.disabled=false;else if(active&&$('activity-class').value===cls)render();}
  };
  function leave(){active=false;epoch++;students=[];$('activity-grid').replaceChildren();workspace.hidden=true;}
  return {
    enter(){if(!profile?.is_admin)return;active=true;workspace.hidden=false;document.body.dataset.adminView='activity';load();},
    leave,
    setProfile(next){const changed=profile?.id!==next?.id;profile=next;if(changed){identity++;mineRequest=null;mine={};starStatus.hidden=true;paint();if(!next||!next.is_admin)leave();loadMine();}}
  };
}
