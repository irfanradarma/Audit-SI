// All dependencies and the blank workbook are embedded by the generator for offline use.
const IMAGE_MAX=1_000_000,IMAGE_TOTAL=3_000_000,SCHEMA='cisa-resume-prototype/v2';
const allSections=DATA.domains.flatMap(d=>d.chapters.flatMap(c=>c.sections));
const validIds=new Set(allSections.map(s=>s.id));
let db,writeQueue=Promise.resolve(),writeRevision=0,selectedImage=null,imageBusy=false;
const styles=document.createElement('style');styles.textContent=`
.transfer{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}.transfer .btn{font-size:12px}
.image-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 0;font-size:12px;border-bottom:1px solid var(--line)}
.image-tools select,.image-tools input{max-width:180px;padding:5px;border:1px solid var(--line);border-radius:5px}.image-tools input{width:150px}
.image-tools button{font-size:12px}.quota{margin:9px 0;color:var(--muted);font-size:12px}
.editor img,.summary-body img{max-width:100%;height:auto;display:block;clear:both;margin-top:12px;margin-bottom:12px;object-fit:contain}
.editor img{cursor:pointer}.editor img.image-selected{outline:3px solid #a34a25;outline-offset:3px}
#ai-guide pre{white-space:pre-wrap;font:13px/1.65 system-ui,sans-serif;background:var(--paper);padding:14px;border-radius:7px}
#excel-review ul{max-height:200px;overflow:auto;padding-left:22px}dialog h2{font-size:23px}.dialog-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:20px}
`;
document.head.append(styles);
const transfer=document.createElement('div');transfer.className='transfer';transfer.innerHTML=`
<button class="btn" id="excel-template">Download template Excel</button>
<label class="btn">Upload Excel<input id="excel-import" type="file" accept=".xlsx" hidden></label>
<button class="btn" id="ai-help">Panduan Excel & AI</button>`;
document.querySelector('.instructions').prepend(transfer);
const instructionItems=document.querySelector('.instructions ol').children;
instructionItems[4].innerHTML='Gunakan toolbar untuk paragraf, indentation, daftar, ukuran huruf dan styling. Gambar PNG/JPG/WebP maksimal <strong>1 MB per gambar dan 3 MB total</strong> untuk seluruh domain. Klik gambar untuk mengatur ukuran, perataan, dan posisinya di antara paragraf. Gambar tidak menambah hitungan karakter.';
const excelInstruction=document.createElement('li');excelInstruction.innerHTML='Alternatif Excel: unduh template, isi kolom <strong>Resume</strong> pada setiap sheet, lalu Upload Excel. Kode dan susunan template jangan diubah. Impor mengambil <strong>teks dan pergantian baris</strong>; formatting dan gambar Excel tidak diimpor. Rapikan atau tambahkan gambar lewat editor. Sel Resume kosong tidak menghapus draft yang sudah ada.';
document.querySelector('.instructions ol').append(excelInstruction);
const imageInput=document.createElement('input');imageInput.type='file';imageInput.id='image-input';imageInput.accept='image/png,image/jpeg,image/webp';imageInput.hidden=true;
const imageButton=document.createElement('button');imageButton.id='insert-image';imageButton.type='button';imageButton.textContent='＋ Gambar';imageButton.onclick=()=>{remember();imageInput.click();};
document.querySelector('.toolbar').append(imageButton,imageInput);
const imageTools=document.createElement('div');imageTools.id='image-tools';imageTools.className='image-tools';imageTools.hidden=true;imageTools.innerHTML=`
<strong>Gambar terpilih</strong><label>Ukuran <select id="image-width"><option value="25">25%</option><option value="50">50%</option><option value="75">75%</option><option value="100">100%</option></select></label>
<label>Posisi <select id="image-align"><option value="left">Kiri</option><option value="center">Tengah</option><option value="right">Kanan</option></select></label>
<label>Deskripsi <input id="image-alt" maxlength="120" placeholder="Isi gambar"></label>
<button class="btn" id="image-up">↑ Geser ke atas</button><button class="btn" id="image-down">↓ Geser ke bawah</button><button class="btn" id="image-remove">Hapus gambar</button>`;
document.querySelector('.toolbar').after(imageTools);
const quota=document.createElement('p');quota.id='image-quota';quota.className='quota';editor.after(quota);
const aiDialog=document.createElement('dialog');aiDialog.id='ai-guide';aiDialog.innerHTML=`<h2>Mengisi template dengan bantuan AI</h2>
<ol><li>Download template Excel dan buka tiga sheet domain. Unggah template serta materi sumber yang boleh Anda gunakan ke AI pilihan Anda.</li>
<li>Minta AI mengisi kolom Resume saja. Sebaiknya kerjakan satu domain atau beberapa subbab sekaligus, lalu periksa hasilnya.</li>
<li>Baca ulang dan cocokkan dengan CISA Review Manual edisi 27 (2019). Perbaiki istilah, ketepatan konsep, dan ringkas dengan bahasa yang Anda pahami. AI dapat keliru.</li>
<li>Simpan sebagai <strong>.xlsx</strong>, lalu Upload Excel di halaman ini. Periksa ringkasan impor, konfirmasi, dan lihat Preview ringkasan.</li>
<li>Format huruf dan gambar ditambahkan di editor setelah impor. Mengimpor ulang isian yang sama akan mengganti teks, format, dan gambar subbab terkait. Sel kosong dilewati.</li></ol>
<p>Contoh instruksi ke AI:</p><pre id="ai-prompt">Bantu saya mengisi template resume CISA Review Manual 27th Edition (2019) yang saya lampirkan, berdasarkan materi sumber yang tersedia. Isi hanya kolom Resume pada sheet Domain 1, Domain 2, dan Domain 3. Jangan mengubah nama sheet, kode, judul bab/subbab, atau baris header. Setiap sel maksimal 1.000 karakter termasuk spasi dan baris baru; usahakan 700–900 karakter. Gunakan teks biasa, paragraf pendek atau bullet dengan tanda •, tanpa formula dan tanpa HTML. Uraikan konsep inti dan relevansinya bagi auditor sesuai subbab; jangan mengarang rujukan. Jika sumber tidak cukup, biarkan sel kosong dan jelaskan di luar file. Kembalikan file .xlsx yang siap diimpor, bukan CSV. Saya akan memeriksa dan merevisi isinya sebelum digunakan.</pre>
<div class="dialog-actions"><button class="btn" id="copy-prompt">Salin instruksi AI</button><button class="btn" id="close-ai">Tutup</button></div>`;
document.body.append(aiDialog);
$('ai-help').onclick=()=>aiDialog.showModal();$('close-ai').onclick=()=>aiDialog.close();
$('copy-prompt').onclick=async()=>{try{await navigator.clipboard.writeText($('ai-prompt').textContent);$('copy-prompt').textContent='Tersalin';}catch{$('ai-prompt').focus();const r=document.createRange();r.selectNodeContents($('ai-prompt'));getSelection().removeAllRanges();getSelection().addRange(r);$('copy-prompt').textContent='Pilih teks lalu Ctrl+C';}};
const review=document.createElement('dialog');review.id='excel-review';review.innerHTML='<h2>Periksa impor Excel</h2><p id="excel-summary"></p><p class="notice">Isian yang tercantum akan diganti dengan teks dari Excel, termasuk format dan gambar lama pada subbab tersebut. Sel kosong dilewati. Buat Backup draft jika ingin menyimpan versi sebelumnya.</p><ul id="excel-rows"></ul><div class="dialog-actions"><button class="btn" id="excel-cancel">Batal</button><button class="btn active" id="excel-apply">Terapkan impor</button></div>';
document.body.append(review);let pendingExcel=null;
$('excel-cancel').onclick=()=>review.close();review.addEventListener('close',()=>{pendingExcel=null;});
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('excel-template').onclick=()=>download(new Blob([Uint8Array.from(atob(EXCEL_TEMPLATE),c=>c.charCodeAt(0))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'template-resume-cisa-domain-1-3.xlsx');
function cleanImage(node,registry){
 const id=node.getAttribute('data-image-id'),record=registry[id];if(!record?.url)return null;
 const image=document.createElement('img');image.src=record.url;image.dataset.imageId=id;
 image.dataset.width=['25','50','75','100'].includes(node.dataset.width)?node.dataset.width:'75';
 image.dataset.align=['left','center','right'].includes(node.dataset.align)?node.dataset.align:'center';
 image.alt=(node.getAttribute('alt')||'Gambar ringkasan').slice(0,120);image.draggable=false;image.contentEditable='false';
 image.style.width=image.dataset.width+'%';image.style.marginLeft=image.dataset.align==='left'?'0':'auto';image.style.marginRight=image.dataset.align==='right'?'0':'auto';return image;
}
function referencedImages(sections=drafts){const used=new Set();for(const row of Object.values(sections)){const t=document.createElement('template');t.innerHTML=row.html||'';t.content.querySelectorAll('img[data-image-id]').forEach(img=>used.add(img.dataset.imageId));}return used;}
function pruneImages(){const used=referencedImages();for(const id of Object.keys(images))if(!used.has(id)){URL.revokeObjectURL(images[id].url);delete images[id];}updateQuota();if(selectedImage&&!editor.contains(selectedImage))selectImage(null);}
function updateQuota(){const bytes=Object.values(images).reduce((n,i)=>n+i.bytes,0);$('image-quota').textContent=`Gambar seluruh domain: ${(bytes/1e6).toLocaleString('id-ID',{maximumFractionDigits:2})} / 3 MB · maksimal 1 MB/gambar (PNG, JPG, WebP).`;}
function selectImage(img){editor.querySelectorAll('.image-selected').forEach(n=>n.classList.remove('image-selected'));selectedImage=img;imageTools.hidden=!img;if(img){img.classList.add('image-selected');$('image-width').value=img.dataset.width||'75';$('image-align').value=img.dataset.align||'center';$('image-alt').value=img.alt;}}
const baseOpenSection=openSection;openSection=function(...args){selectImage(null);return baseOpenSection(...args);};
editor.addEventListener('click',e=>selectImage(e.target.tagName==='IMG'?e.target:null));
for(const id of ['image-width','image-align','image-alt'])$(id).onchange=()=>{if(!selectedImage||!editor.contains(selectedImage))return;selectedImage.dataset.width=$('image-width').value;selectedImage.dataset.align=$('image-align').value;selectedImage.alt=$('image-alt').value;const next=cleanImage(selectedImage,images);selectedImage.replaceWith(next);selectImage(next);changed();save();};
function imageBlock(){if(!selectedImage||!editor.contains(selectedImage))return null;let block=selectedImage;while(block.parentNode!==editor)block=block.parentNode;return block;}
$('image-up').onclick=()=>{const block=imageBlock();if(block?.previousSibling){editor.insertBefore(block,block.previousSibling);changed();save();}};
$('image-down').onclick=()=>{const block=imageBlock();if(block?.nextSibling){editor.insertBefore(block.nextSibling,block);changed();save();}};
$('image-remove').onclick=()=>{if(selectedImage){selectedImage.remove();selectImage(null);changed();save();}};
async function decodeImage(bytes,mime){
 const b=bytes,header=mime==='image/png'?b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10:mime==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:mime==='image/webp'?String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP':false;
 if(!header)throw Error('Gunakan file gambar PNG, JPG, atau WebP yang valid.');
 const url=URL.createObjectURL(new Blob([bytes],{type:mime})),img=new Image();
 try{img.src=url;await img.decode();if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>20_000_000)throw Error('Resolusi gambar terlalu besar. Kecilkan terlebih dahulu.');return url;}catch(error){URL.revokeObjectURL(url);throw Error(error.message.startsWith('Resolusi')?error.message:'File gambar tidak dapat dibaca.');}
}
async function insertImage(file){
 if(imageBusy)return;imageBusy=true;imageButton.disabled=true;const target=selected;
 try{
  if(mode!=='edit')throw Error('Buka editor untuk menambahkan gambar.');
  if(!file.size||file.size>IMAGE_MAX)throw Error('Ukuran gambar maksimal 1 MB per file.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Gunakan PNG, JPG, atau WebP.');
  const bytes=new Uint8Array(await file.arrayBuffer()),url=await decodeImage(bytes,file.type);
  if(selected!==target||mode!=='edit'){URL.revokeObjectURL(url);throw Error('Subbab berubah. Pilih lagi gambar pada subbab tujuan.');}
  save();const total=Object.values(images).reduce((n,i)=>n+i.bytes,0);
  if(total+file.size>IMAGE_TOTAL){URL.revokeObjectURL(url);throw Error('Total gambar seluruh domain maksimal 3 MB. Hapus gambar lain terlebih dahulu.');}
  const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Gambar gagal dibaca.'));reader.readAsDataURL(file);});
  if(selected!==target||mode!=='edit'){URL.revokeObjectURL(url);throw Error('Subbab berubah. Ulangi pada subbab tujuan.');}
  const id=crypto.randomUUID();images[id]={mime:file.type,bytes:file.size,dataUrl,url};
  restore();const r=getSelection().getRangeAt(0);r.collapse(false);
  const wrap=document.createElement('p'),img=document.createElement('img');img.dataset.imageId=id;img.dataset.width='75';img.dataset.align='center';img.alt='Gambar ringkasan';const clean=cleanImage(img,images);wrap.append(clean);r.insertNode(wrap);
  const after=document.createRange();after.setStartAfter(wrap);after.collapse(true);getSelection().removeAllRanges();getSelection().addRange(after);remember();selectImage(clean);changed();save();
 }catch(error){message(error.message,true);}finally{imageBusy=false;imageButton.disabled=false;imageInput.value='';}
}
imageInput.onchange=e=>{const file=e.target.files[0];if(file)insertImage(file);};
// Route clipboard/drop files through the same limits; never trust arbitrary HTML image URLs.
editor.addEventListener('paste',e=>{const files=[...e.clipboardData.files];if(files.length){e.preventDefault();e.stopImmediatePropagation();remember();if(files.length!==1)message('Tempel satu gambar setiap kali.',true);else insertImage(files[0]);}},true);
editor.addEventListener('dragover',e=>e.preventDefault());editor.addEventListener('drop',e=>{e.preventDefault();const files=[...e.dataTransfer.files];if(files.length===1){remember();insertImage(files[0]);}else message('Gunakan tombol Gambar untuk menambahkan satu file.',true);});
function packDocument(){return {schema:SCHEMA,edition:DATA.edition,exportedAt:new Date().toISOString(),sections:structuredClone(drafts),images:Object.fromEntries(Object.entries(images).map(([id,r])=>[id,{mime:r.mime,bytes:r.bytes,dataUrl:r.dataUrl}]))};}
function openDb(){return new Promise((resolve,reject)=>{const request=indexedDB.open('audit-si-resume-prototype',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
function cacheEditor(){
 // Keep the last keystroke synchronously; image bytes live in IndexedDB, not the small localStorage quota.
 if(selected&&mode==='edit')drafts[selected]={html:sanitize(editor.innerHTML),text:visible(editor),updatedAt:new Date().toISOString()};
 try{localStorage.setItem(KEY+'-text-cache',JSON.stringify({schema:SCHEMA,sections:drafts}));}catch{}
}
function persistDoc(){
 try{localStorage.setItem(KEY+'-text-cache',JSON.stringify({schema:SCHEMA,sections:drafts}));}catch{}
 const snapshot=packDocument(),revision=++writeRevision;
 writeQueue=writeQueue.catch(()=>{}).then(()=>new Promise((resolve,reject)=>{
  if(!db){reject(Error('Penyimpanan lokal tidak tersedia.'));return;}
  const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put(snapshot,KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 }));
 writeQueue.then(()=>{if(revision===writeRevision&&!$('message').classList.contains('error'))message('Tersimpan lokal · '+new Date().toLocaleTimeString('id-ID'));},()=>message('Penyimpanan browser gagal. Gunakan Backup draft agar isi tidak hilang.',true));return writeQueue;
}
function measured(html){const div=document.createElement('div');div.style.cssText='position:absolute;left:-10000px;width:900px';div.innerHTML=html;document.body.append(div);const text=visible(div);div.remove();return text;}
async function validateDocument(data){
 if(!['cisa-resume-prototype/v1',SCHEMA].includes(data.schema)||!data.sections||typeof data.sections!=='object'||Array.isArray(data.sections))throw Error('Format backup tidak sesuai.');
 const registry={},next={};let total=0;
 try{
  const rawImages=data.images||{};if(typeof rawImages!=='object'||Array.isArray(rawImages)||Object.keys(rawImages).length>500)throw Error('Daftar gambar tidak sesuai.');
  for(const [id,record]of Object.entries(rawImages)){
   if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))throw Error('ID gambar tidak valid.');
   const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]*={0,2})$/.exec(record.dataUrl||'');if(!match)throw Error('Data gambar backup tidak valid.');
   const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));total+=bytes.length;
   if(!bytes.length||bytes.length>IMAGE_MAX||total>IMAGE_TOTAL)throw Error('Gambar backup melebihi batas 1 MB/file atau 3 MB total.');
   const url=await decodeImage(bytes,match[1]);registry[id]={mime:match[1],bytes:bytes.length,dataUrl:record.dataUrl,url};
  }
  for(const [id,row]of Object.entries(data.sections)){
   if(!validIds.has(id))continue;if(!row||typeof row.html!=='string'||row.html.length>500_000)throw Error('Isian backup tidak sesuai.');
   const html=sanitize(row.html,registry),text=measured(html);if(count(text)>MAX)throw Error('Subbab '+id+' melebihi 1.000 karakter.');next[id]={html,text,updatedAt:row.updatedAt||new Date().toISOString()};
  }
  return {sections:next,images:registry};
 }catch(error){Object.values(registry).forEach(r=>URL.revokeObjectURL(r.url));throw error;}
}
function refreshDraft(){if(mode==='edit')openSection(selected,false);else preview();renderProgress();updateQuota();selectImage(null);}
function exportBackup(){if(mode==='edit')save();download(new Blob([JSON.stringify(packDocument(),null,2)],{type:'application/json'}),'draft-resume-cisa-domain-1-3.json');}
async function importBackup(e){
 try{const file=e.target.files[0];if(!file)return;if(file.size>7_000_000)throw Error('File backup terlalu besar.');const next=await validateDocument(JSON.parse(await file.text()));clearTimeout(saveTimer);Object.values(images).forEach(r=>URL.revokeObjectURL(r.url));drafts=next.sections;images=next.images;pruneImages();refreshDraft();await persistDoc();}
 catch(error){alert('Backup tidak dimuat: '+error.message);}finally{e.target.value='';}
}
$('export').onclick=exportBackup;$('import').onchange=importBackup;
function checkZip(bytes){
 // Bound decompression before handing XLSX to the parser (no macros or encrypted ZIPs).
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break;}
 if(end<0)throw Error('Gunakan file .xlsx yang valid.');const entries=v.getUint16(end+10,true),offset=v.getUint32(end+16,true);if(entries>1000||offset>=bytes.length)throw Error('Struktur Excel terlalu besar.');
 let p=offset,total=0;for(let n=0;n<entries;n++){
  if(p+46>bytes.length||v.getUint32(p,true)!==0x02014b50)throw Error('Struktur Excel rusak.');const flags=v.getUint16(p+8,true),size=v.getUint32(p+24,true),len=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true);total+=size;
  if(flags&1||size>8_000_000||total>32_000_000||p+46+len+extra+comment>bytes.length)throw Error('Excel terenkripsi atau terlalu besar.');
  const name=new TextDecoder().decode(bytes.slice(p+46,p+46+len));if(/vbaProject|externalLinks/i.test(name))throw Error('Gunakan template .xlsx tanpa macro atau tautan eksternal.');p+=46+len+extra+comment;
 }
}
$('excel-import').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file)return;if(!/\.xlsx$/i.test(file.name)||file.size>5_000_000)throw Error('Gunakan .xlsx maksimal 5 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());checkZip(bytes);
  const wb=XLSX.read(bytes,{type:'array',cellFormula:true,cellHTML:false,cellStyles:false,sheetRows:1001}),updates={},seen=new Set();let blank=0;
  for(const d of DATA.domains){
   const sheet=wb.Sheets[`Domain ${d.id}`];if(!sheet)throw Error(`Sheet Domain ${d.id} tidak ditemukan. Gunakan template yang disediakan.`);
   if(['Kode','Bab','Subbab','Resume'].some((h,i)=>sheet[XLSX.utils.encode_cell({r:6,c:i+1})]?.v!==h))throw Error(`Header Domain ${d.id} berubah. Gunakan template asli.`);
   const range=XLSX.utils.decode_range(sheet['!ref']||'A1');if(range.e.r>999||range.e.c>20)throw Error('Dimensi sheet tidak sesuai template.');
   const expected=new Set(d.chapters.flatMap(c=>c.sections.map(s=>s.id)));
   for(let r=7;r<=range.e.r;r++){
    const cell=sheet[XLSX.utils.encode_cell({r,c:1})],answer=sheet[XLSX.utils.encode_cell({r,c:4})];
    const id=cell?.v===undefined?'':String(cell.v).trim();if(!id&&!answer?.v)continue;
    if(cell?.f||!expected.has(id)||seen.has(id))throw Error(`Kode subbab tidak dikenal atau duplikat: ${id||'(kosong)'}.`);seen.add(id);
    if(answer?.f)throw Error(`Subbab ${id}: isi teks, bukan formula Excel.`);
    if(answer?.v===undefined||String(answer.v).trim()===''){blank++;continue;}
    if(answer.t&&answer.t!=='s'&&answer.t!=='str')throw Error(`Subbab ${id}: kolom Resume harus berisi teks.`);
    const text=String(answer.v).replace(/\r\n?/g,'\n');if(count(text)>MAX)throw Error(`Subbab ${id}: ${count(text)} karakter, melebihi 1.000. Tidak ada isian yang diubah.`);
    updates[id]={html:'<p>'+escape(text).replace(/\n/g,'<br>')+'</p>',text,updatedAt:new Date().toISOString()};
   }
   for(const id of expected)if(!seen.has(id))throw Error(`Baris subbab ${id} hilang. Jangan menghapus baris template.`);
  }
  const keys=Object.keys(updates);if(!keys.length)throw Error('Belum ada kolom Resume yang diisi. Draft tidak berubah.');
  if(mode==='edit')save();pendingExcel=updates;
  const replaced=keys.filter(id=>drafts[id]?.html).length;$('excel-summary').textContent=`${keys.length} subbab akan diimpor (${replaced} mengganti draft), ${blank} sel kosong dilewati. Periksa daftar berikut.`;
  $('excel-rows').innerHTML=keys.map(id=>`<li>${escape(id)} ${escape(allSections.find(s=>s.id===id).title)} <small>(${count(updates[id].text)} karakter)</small></li>`).join('');review.showModal();
 }catch(error){alert('Excel tidak diimpor: '+error.message);}finally{e.target.value='';}
};
$('excel-apply').onclick=async()=>{if(!pendingExcel)return;if(mode==='edit')save();Object.assign(drafts,pendingExcel);pruneImages();refreshDraft();review.close();await persistDoc();};
async function boot(){
 try{
  db=await openDb();const stored=await new Promise((resolve,reject)=>{const r=db.transaction('drafts').objectStore('drafts').get(KEY);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const cache=JSON.parse(localStorage.getItem(KEY+'-text-cache')||'null');
  const old=stored||JSON.parse(localStorage.getItem(KEY)||'null');
  if(old){
   const next=await validateDocument(old);drafts=next.sections;images=next.images;
   if(cache?.sections){for(const[id,row]of Object.entries(cache.sections))if(validIds.has(id)&&(!drafts[id]||row.updatedAt>drafts[id].updatedAt)){const html=sanitize(row.html||''),text=measured(html);if(count(text)<=MAX)drafts[id]={html,text,updatedAt:row.updatedAt};}}
   if(!stored){await persistDoc();localStorage.removeItem(KEY);}
  }else if(cache?.sections){const next=await validateDocument(cache);drafts=next.sections;}
 }catch(error){alert('Draft lokal belum dapat dimuat: '+error.message+' Gunakan Pulihkan draft bila mempunyai backup.');}
 renderTabs();openSection(leaves()[0].id);updateQuota();
}
boot();
