/*
 TWOSLAVE — публикация без регистрации и входа.
 Вставьте URL и публичный anon/publishable key из Supabase.
 Никогда не используйте service_role/secret key в браузере.
*/
const SUPABASE_URL = "PASTE_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "PASTE_SUPABASE_ANON_KEY";

const CITIES = ["Киев","Харьков","Одесса","Днепр","Львов","Запорожье","Кривой Рог","Николаев","Винница","Чернигов","Полтава","Черкассы","Житомир","Сумы","Ровно","Ивано-Франковск","Тернополь","Луцк","Ужгород","Черновцы","Хмельницкий","Кропивницкий","Херсон","Белая Церковь","Кременчуг","Другой город"];

const LABELS = {
  mistress:"Госпожа ищет раба",
  submissive:"Раб ищет госпожу",
  other:"Другое"
};

const MAX_IMAGE = 4 * 1024 * 1024;
const $ = id => document.getElementById(id);

let db = null, ads = [], reportAdId = null;

function escapeHtml(v=""){
  return String(v).replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function toast(msg){
  const el=$("toast");
  el.textContent=msg;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t=setTimeout(()=>el.classList.remove("show"),3200);
}

function fillCities(){
  const opts=CITIES.map(c=>`<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  $("cityFilter").insertAdjacentHTML("beforeend",opts);
  $("adCity").innerHTML=`<option value="">Выберите город</option>${opts}`;
}

function cleanTelegram(v){
  let x=(v||"").trim().replace(/^https?:\/\/t\.me\//i,"").replace(/^@/,"");
  return /^[A-Za-z0-9_]{5,32}$/.test(x)?x:"";
}

function dateLabel(v){
  try{
    return new Date(v).toLocaleDateString("ru-RU",{
      day:"numeric",month:"long",year:"numeric"
    });
  }catch{
    return "";
  }
}

function show(id){$(id).showModal();}
function close(id){$(id).close();}

function word(n){
  let a=n%10,b=n%100;
  return a===1&&b!==11?"объявление":
    a>=2&&a<=4&&(b<12||b>14)?"объявления":"объявлений";
}

async function init(){
  $("year").textContent=new Date().getFullYear();
  fillCities();

  document.querySelectorAll("[data-close]").forEach(b=>{
    b.addEventListener("click",()=>close(b.dataset.close));
  });

  $("publishOpen").addEventListener("click",()=>{
    if(!db)return toast("Сначала подключите Supabase.");
    $("publishForm").reset();
    $("publishMessage").textContent="";
    show("publishDialog");
  });

  $("publishForm").addEventListener("submit",publish);
  $("reportForm").addEventListener("submit",report);

  ["searchButton","searchInput","cityFilter","categoryFilter"].forEach(id=>{
    $(id).addEventListener(id==="searchInput"?"input":"click",render);
  });

  $("cityFilter").addEventListener("change",render);
  $("categoryFilter").addEventListener("change",render);

  if(!window.supabase||
     !SUPABASE_URL.startsWith("https://")||
     SUPABASE_URL.includes("PASTE_")||
     SUPABASE_ANON_KEY.length<20||
     SUPABASE_ANON_KEY.includes("PASTE_")){

    $("notice").hidden=false;
    $("notice").textContent="Сайт пока не подключён к Supabase. В app.js вставьте Project URL и публичный anon/publishable key, а затем выполните SQL из supabase-schema.sql.";

    $("resultsCount").textContent="Нет подключения";
    $("adsGrid").innerHTML='<div class="empty">После подключения базы здесь появятся объявления. Регистрация посетителям не потребуется.</div>';
    return;
  }

  db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  await loadAds();
}

async function loadAds(){
  $("adsGrid").innerHTML='<div class="loading-card">Загружаем объявления…</div>';

  const {data,error}=await db.from("ads")
    .select("id,category,city,title,body,telegram,email,image_url,created_at")
    .eq("status","active")
    .order("created_at",{ascending:false})
    .limit(100);

  if(error){
    $("adsGrid").innerHTML=`<div class="empty">Ошибка загрузки: ${escapeHtml(error.message)}</div>`;
    $("resultsCount").textContent="Ошибка";
    return;
  }

  ads=data||[];
  render();
}

function render(){
  if(!db)return;

  const q=$("searchInput").value.trim().toLocaleLowerCase("ru");
  const city=$("cityFilter").value;
  const cat=$("categoryFilter").value;

  const rows=ads.filter(a=>
    (!q||`${a.title} ${a.body} ${a.city}`.toLocaleLowerCase("ru").includes(q))&&
    (!city||a.city===city)&&
    (!cat||a.category===cat)
  );

  $("resultsCount").textContent=`${rows.length} ${word(rows.length)}`;

  if(!rows.length){
    $("adsGrid").innerHTML='<div class="empty">Объявлений пока нет. Попробуйте изменить фильтры или вернитесь позже.</div>';
    return;
  }

  $("adsGrid").innerHTML=rows.map(a=>`
    <article class="ad-card">
      ${a.image_url?`<img class="ad-image" src="${escapeHtml(a.image_url)}" alt="Фото объявления" loading="lazy">`:""}
      <div class="ad-card-body">
        <div class="pills">
          <span class="pill">${escapeHtml(LABELS[a.category]||"Объявление")}</span>
          <span class="pill city">${escapeHtml(a.city)}</span>
        </div>
        <h3>${escapeHtml(a.title)}</h3>
        <p class="ad-excerpt">${escapeHtml(a.body)}</p>
        <div class="ad-meta">${dateLabel(a.created_at)}</div>
        <div class="card-actions">
          <button class="btn btn-outline" data-view="${a.id}">Открыть</button>
          <button class="btn btn-ghost" data-report="${a.id}">Пожаловаться</button>
        </div>
      </div>
    </article>
  `).join("");

  $("adsGrid").querySelectorAll("[data-view]").forEach(b=>{
    b.addEventListener("click",()=>detail(b.dataset.view));
  });

  $("adsGrid").querySelectorAll("[data-report]").forEach(b=>{
    b.addEventListener("click",()=>{
      reportAdId=b.dataset.report;
      $("reportForm").reset();
      $("reportMessage").textContent="";
      show("reportDialog");
    });
  });
}

function detail(id){
  const a=ads.find(x=>x.id===id);
  if(!a)return;

  const tg=cleanTelegram(a.telegram);
  const links=[];

  if(tg){
    links.push(`<a class="btn btn-primary" href="https://t.me/${encodeURIComponent(tg)}" target="_blank" rel="noopener noreferrer">Написать в Telegram</a>`);
  }

  if(a.email){
    links.push(`<a class="btn btn-outline" href="mailto:${encodeURIComponent(a.email)}">Написать на почту</a>`);
  }

  $("detailContent").innerHTML=`
    <div class="pills">
      <span class="pill">${escapeHtml(LABELS[a.category]||"Объявление")}</span>
      <span class="pill city">${escapeHtml(a.city)}</span>
    </div>
    <h2 style="margin-top:14px">${escapeHtml(a.title)}</h2>
    ${a.image_url?`<img class="detail-image" src="${escapeHtml(a.image_url)}" alt="Фото объявления">`:""}
    <p class="detail-text">${escapeHtml(a.body)}</p>
    <div class="contact-row">
      ${links.length?links.join(""):'<span class="muted small">Автор не указал контакты.</span>'}
    </div>
    <p class="detail-owner">Опубликовано: ${dateLabel(a.created_at)} · TWOSLAVE</p>
  `;

  show("detailDialog");
}

async function publish(e){
  e.preventDefault();
  if(!db)return;

  const msg=$("publishMessage");
  const title=$("adTitle").value.trim();
  const body=$("adBody").value.trim();
  const city=$("adCity").value;
  const rawTg=$("adTelegram").value.trim();
  const tg=rawTg?cleanTelegram(rawTg):"";
  const email=$("adEmail").value.trim();
  const file=$("adImage").files[0];

  if($("website").value)return;

  if(title.length<5||body.length<20){
    msg.textContent="Заголовок — минимум 5 символов, текст — минимум 20.";
    return;
  }

  if(!city){
    msg.textContent="Выберите город.";
    return;
  }

  if(rawTg&&!tg){
    msg.textContent="Проверьте Telegram-ник: укажите @username.";
    return;
  }

  if(!tg&&!email){
    msg.textContent="Укажите хотя бы один контакт: Telegram или почту.";
    return;
  }

  if(file&&file.size>MAX_IMAGE){
    msg.textContent="Файл больше 4 МБ.";
    return;
  }

  if(file&&!["image/jpeg","image/png","image/webp"].includes(file.type)){
    msg.textContent="Разрешены только JPG, PNG или WebP.";
    return;
  }

  $("publishSubmit").disabled=true;
  msg.textContent="Публикуем…";

  try{
    let image_url=null;

    if(file){
      const ext=file.name.split(".").pop().toLowerCase();
      const path=`public/${crypto.randomUUID()}.${ext}`;

      const {error}=await db.storage.from("ad-images").upload(
        path,file,{upsert:false,contentType:file.type}
      );

      if(error)throw error;

      image_url=db.storage.from("ad-images").getPublicUrl(path).data.publicUrl;
    }

    const {error}=await db.from("ads").insert({
      category:$("adCategory").value,
      city,
      title,
      body,
      telegram:tg||null,
      email:email||null,
      image_url,
      status:"active"
    });

    if(error)throw error;

    close("publishDialog");
    toast("Объявление отправлено на публикацию.");
    await loadAds();

  }catch(err){
    msg.textContent=err.message||"Не удалось опубликовать объявление.";
  }finally{
    $("publishSubmit").disabled=false;
  }
}

async function report(e){
  e.preventDefault();
  if(!db)return;

  const msg=$("reportMessage");

  const {error}=await db.from("reports").insert({
    ad_id:reportAdId,
    reason:$("reportReason").value,
    details:$("reportDetails").value.trim()||null
  });

  if(error){
    msg.textContent=error.message;
  }else{
    close("reportDialog");
    toast("Жалоба отправлена.");
  }
}

document.addEventListener("DOMContentLoaded",init);