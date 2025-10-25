// Supabase frontend script
const SUPABASE_URL = "https://zeioiylqfdyuvhtnuywx.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InplaW9peWxxZmR5dXZodG51eXd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEzNjY0ODEsImV4cCI6MjA3Njk0MjQ4MX0.7p5baCHDm0TSzlxJE4DKOAMO7vjH8VuvofinDoNhymM";

const supabase = supabaseJs.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = id => document.getElementById(id);
const authSection = $('authSection');
const feedSection = $('feedSection');
const authMsg = $('authMsg');
const userArea = $('userArea');
const postsEl = $('posts');

$('btnRegister').addEventListener('click', register);
$('btnLogin').addEventListener('click', login);
$('btnLogout').addEventListener('click', logout);
$('btnPost').addEventListener('click', createPost);
$('btnRefresh').addEventListener('click', loadPosts);

checkSession();
loadPosts();

function showMsg(msg, ok=true){
  authMsg.textContent = msg;
  authMsg.style.color = ok ? '#16a34a' : '#dc2626';
  setTimeout(()=> authMsg.textContent = '', 3000);
}

async function register(){
  const email = $('email').value.trim();
  const password = $('password').value;
  const name = $('name').value.trim();
  if(!email || !password){ showMsg('Nhập email và mật khẩu', false); return; }
  const { data, error } = await supabase.auth.signUp({ email, password }, { data: { name } });
  if(error){ showMsg(error.message, false); return; }
  showMsg('Đăng ký thành công — kiểm tra email (nếu bật) hoặc đăng nhập trực tiếp');
}

async function login(){
  const email = $('email').value.trim();
  const password = $('password').value;
  if(!email || !password){ showMsg('Nhập email và mật khẩu', false); return; }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if(error){ showMsg(error.message, false); return; }
  showMsg('Đăng nhập thành công');
  checkSession();
}

async function logout(){
  await supabase.auth.signOut();
  showMsg('Đã đăng xuất');
  checkSession();
}

async function checkSession(){
  const { data: { user } } = await supabase.auth.getUser();
  const { data: { session } } = await supabase.auth.getSession();
  const userInfo = session?.user || user || null;
  if(userInfo){
    const { data, error } = await supabase.from('users').select('id, email, name').eq('email', userInfo.email).limit(1);
    const profile = (data && data[0]) || { email: userInfo.email, name: userInfo.user_metadata?.full_name || userInfo.email.split('@')[0] };
    authSection.classList.add('hidden');
    feedSection.classList.remove('hidden');
    $('btnLogout').classList.remove('hidden');
    userArea.innerHTML = `<strong>Xin chào, ${escapeHtml(profile.name)}</strong>`;
  } else {
    authSection.classList.remove('hidden');
    feedSection.classList.add('hidden');
    $('btnLogout').classList.add('hidden');
    userArea.innerHTML = '<span class="muted">Bạn chưa đăng nhập</span>';
  }
}

async function createPost(){
  const title = $('postTitle').value.trim();
  const body = $('postBody').value.trim();
  const file = $('postImage').files[0];
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if(!user){ showMsg('Bạn cần đăng nhập để đăng bài', false); return; }
  let image_url = null;
  if(file){
    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/${Date.now()}.${fileExt}`;
    const { error: uploadErr } = await supabase.storage.from('public').upload(filePath, file);
    if(uploadErr){ showMsg('Upload ảnh thất bại: '+uploadErr.message, false); return; }
    const { data } = supabase.storage.from('public').getPublicUrl(filePath);
    image_url = data.publicUrl;
  }
  const { error } = await supabase.from('posts').insert([{ user_id: user.id, title, body, image_url }]);
  if(error){ showMsg('Lưu bài thất bại: '+error.message, false); return; }
  $('postTitle').value=''; $('postBody').value=''; $('postImage').value='';
  showMsg('Đăng bài thành công');
  loadPosts();
}

async function loadPosts(){
  const { data, error } = await supabase.from('posts').select('id, title, body, image_url, created_at, users!inner(id, name)').order('created_at', { ascending: false });
  postsEl.innerHTML='';
  if(error){ postsEl.innerHTML = '<div class="muted">Không thể tải bài: '+error.message+'</div>'; return; }
  if(!data || data.length===0){ postsEl.innerHTML = '<div class="muted">Chưa có bài viết</div>'; return; }
  data.forEach(p => {
    const div = document.createElement('div'); div.className='post';
    const meta = document.createElement('div'); meta.className='meta';
    const authorName = p.users?.name || 'Người dùng';
    meta.innerHTML = escapeHtml(authorName) + ' • ' + new Date(p.created_at).toLocaleString();
    const h = document.createElement('div'); h.style.fontWeight='600'; h.textContent = p.title || '(Không tiêu đề)';
    const b = document.createElement('div'); b.style.marginTop='6px'; b.textContent = p.body || '';
    div.appendChild(meta); div.appendChild(h); div.appendChild(b);
    if(p.image_url){ const img = document.createElement('img'); img.src = p.image_url; div.appendChild(img); }
    postsEl.appendChild(div);
  });
}

function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g, function(m){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]) }); }
