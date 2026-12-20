import { createClient } from './vendor/supabase.js';
import { authConfig } from './portal-auth-config.js';
import { createAdminPortal } from './portal-admin.js?v=20261206';
import { createPortalAssignments } from './portal-assignments.js?v=20261220-deadline2';

const client = createClient(authConfig.url, authConfig.anonKey, {
  auth:{storageKey:'audit-si-portal-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
});
const $=id=>document.getElementById(id);
const dialog=$('login-dialog'),form=$('portal-login-form');
const adminPortal=createAdminPortal(client);
const assignments=createPortalAssignments(client);
let step='npm',busy=false,profileRequest=0;
function message(text){$('login-error').textContent=text;}
const defaultSignup=document.createElement('button');defaultSignup.type='button';defaultSignup.id='auth-use-default';defaultSignup.className='btn btn-ghost';defaultSignup.textContent='Pakai password default';defaultSignup.hidden=true;form.append(defaultSignup);
function setStep(next){step=next;$('npm-fields').hidden=next!=='npm';$('password-fields').hidden=next==='npm';$('confirm-fields').hidden=next!=='register';$('portal-npm').required=next==='npm';$('portal-password').required=next!=='npm';$('portal-confirm').required=next==='register';$('auth-back').hidden=next==='npm';defaultSignup.hidden=next!=='register';$('auth-submit').textContent=next==='npm'?'Lanjut':next==='register'?'Buat akun':'Masuk';$('login-description').textContent=next==='register'?'Buat password pribadi minimal 8 karakter, atau pilih Pakai password default (PKNstan2025!).':next==='login'?`Masuk sebagai ${$('portal-npm').value.trim()}.`:'Gunakan NPM dan password akun Jurnal Anda.';message('');}
defaultSignup.onclick=()=>{if(busy||step!=='register')return;$('portal-password').value='PKNstan2025!';$('portal-confirm').value='PKNstan2025!';form.requestSubmit();};
function reset(){form.reset();setStep('npm');}
$('portal-login').addEventListener('click',()=>{reset();dialog.showModal();$('portal-npm').focus();});
$('auth-close').addEventListener('click',()=>dialog.close());
$('auth-back').addEventListener('click',()=>{ $('portal-password').value='';$('portal-confirm').value='';setStep('npm');$('portal-npm').focus(); });
form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy)return;busy=true;message('');$('auth-submit').disabled=true;
  try{
    const npm=$('portal-npm').value.trim();
    if(step==='npm'){
      if(!/^[A-Za-z0-9._-]{1,64}$/.test(npm))throw new Error('Masukkan NPM atau ID akun Jurnal yang valid.');
      const {data,error}=await client.rpc('npm_login_status',{p_npm:npm});if(error)throw error;
      if(data==='not_whitelisted')throw new Error('NPM belum terdaftar. Hubungi dosen untuk pendaftaran kelas.');
      if(!['registered','unregistered'].includes(data))throw new Error('Status akun belum dapat diperiksa. Silakan coba kembali.');
      setStep(data==='registered'?'login':'register');$('portal-password').focus();return;
    }
    const password=$('portal-password').value;
    if(step==='register'&&(password.length<8||password!==$('portal-confirm').value))throw new Error('Password minimal 8 karakter dan konfirmasinya harus sama.');
    const credentials={email:`${npm}@${authConfig.emailDomain}`,password};
    const {data,error}=step==='register'?await client.auth.signUp(credentials):await client.auth.signInWithPassword(credentials);
    if(error)throw new Error(error.message==='Invalid login credentials'?'NPM atau password salah.':error.message);
    if(!data.session)throw new Error('Akun belum memiliki sesi aktif. Hubungi dosen untuk memeriksa aktivasi akun.');
    const loginLog=await client.rpc('log_my_login');
    if(loginLog.error)console.warn('Login berhasil, log belum tercatat:',loginLog.error.message);
    await showAccount(data.session);
    if(!$('portal-name').hidden){dialog.close();reset();}
  }catch(error){message(error.message||'Koneksi gagal. Periksa internet dan coba kembali.');}
  finally{busy=false;$('auth-submit').disabled=false;}
});
async function showAccount(session){
  const request=++profileRequest;
  $('portal-login').disabled=!!session;
  if(!session){assignments.setProfile(null);adminPortal.setProfile(null);$('hero-login').hidden=false;$('portal-login').hidden=false;$('portal-name').hidden=true;$('portal-logout').hidden=true;$('portal-name').textContent='';return;}
  const {data,error}=await client.rpc('get_my_profile');
  if(request!==profileRequest)return;
  if(error||!data){assignments.setProfile(null);adminPortal.setProfile(null);$('portal-login').disabled=false;$('portal-logout').hidden=false;message('Profil belum dapat dimuat. Silakan keluar dan masuk kembali.');return;}
  const profile=Array.isArray(data)?data[0]:data;
  $('portal-name').textContent=profile.name||profile.npm||'Mahasiswa';
  $('portal-name').hidden=false;$('portal-login').hidden=true;$('portal-logout').hidden=false;
  $('hero-login').hidden=true;
  let sessionKey=session.user.id;
  try{sessionKey=JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).session_id||sessionKey;}catch{}
  adminPortal.setProfile(profile,sessionKey);
  assignments.setProfile(profile);
  if(dialog.open){dialog.close();reset();}
}
$('portal-logout').addEventListener('click',async()=>{
  if(assignments.hasPending()&&!confirm('Ada perubahan yang belum terkonfirmasi server. Buat Backup draft bila perlu. Tetap keluar?'))return;
  $('portal-logout').disabled=true;
  try{const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;await showAccount(null);}
  catch{ $('login-status').textContent='Gagal keluar. Coba kembali.'; }
  finally{$('portal-logout').disabled=false;}
});
client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>{showAccount(session).catch(()=>{$('portal-login').disabled=false;$('login-status').textContent='Profil belum dapat dimuat.';});},0);});
client.auth.getSession().then(async({data,error})=>{if(error)throw error;await showAccount(data.session);}).catch(()=>{$('login-status').textContent='Sesi belum dapat dimuat. Silakan masuk kembali.';});
