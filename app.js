
/* TWOSLAVE — Supabase + страны и города на родных языках */

const SUPABASE_URL = "https://idhkhuusihwiaycvjobr.supabase.co";
const SUPABASE_KEY = "sb_publishable_nTasmO3x813gTroWcbJf_g_KnLXdqUQ";
const IMAGE_BUCKET = "ad-images";
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

const COUNTRIES = {
  "Украина": true,
  "Россия": true
};

const FALLBACK_CITIES = {
  "Украина": [
    "Київ",
    "Харків",
    "Одеса",
    "Дніпро",
    "Львів",
    "Запоріжжя",
    "Кривий Ріг",
    "Миколаїв",
    "Вінниця",
    "Чернігів",
    "Полтава",
    "Черкаси",
    "Житомир",
    "Суми",
    "Рівне",
    "Івано-Франківськ",
    "Тернопіль",
    "Луцьк",
    "Ужгород",
    "Чернівці",
    "Хмельницький",
    "Кропивницький",
    "Херсон",
    "Біла Церква",
    "Кременчук",
    "Кам'янське",
    "Бровари",
    "Умань",
    "Мукачево",
    "Дрогобич",
    "Стрий",
    "Бердичів",
    "Інше місто"
  ],

  "Россия": [
    "Москва",
    "Санкт-Петербург",
    "Новосибирск",
    "Екатеринбург",
    "Казань",
    "Нижний Новгород",
    "Челябинск",
    "Красноярск",
    "Самара",
    "Уфа",
    "Ростов-на-Дону",
    "Краснодар",
    "Омск",
    "Воронеж",
    "Пермь",
    "Волгоград",
    "Саратов",
    "Тюмень",
    "Тольятти",
    "Ижевск",
    "Барнаул",
    "Иркутск",
    "Хабаровск",
    "Ярославль",
    "Владивосток",
    "Махачкала",
    "Томск",
    "Оренбург",
    "Кемерово",
    "Новокузнецк",
    "Рязань",
    "Астрахань",
    "Пенза",
    "Липецк",
    "Калининград",
    "Тула",
    "Курск",
    "Сочи",
    "Ставрополь",
    "Белгород",
    "Брянск",
    "Другой город"
  ]
};

/* Перевод старых украинских названий городов */
const OLD_UKRAINIAN_CITY_NAMES = {
  "Киев": "Київ",
  "Харьков": "Харків",
  "Одесса": "Одеса",
  "Днепр": "Дніпро",
  "Львов": "Львів",
  "Запорожье": "Запоріжжя",
  "Кривой Рог": "Кривий Ріг",
  "Николаев": "Миколаїв",
  "Винница": "Вінниця",
  "Чернигов": "Чернігів",
  "Черкассы": "Черкаси",
  "Ровно": "Рівне",
  "Ивано-Франковск": "Івано-Франківськ",
  "Тернополь": "Тернопіль",
  "Луцк": "Луцьк",
  "Ужгород": "Ужгород",
  "Черновцы": "Чернівці",
  "Хмельницкий": "Хмельницький",
  "Кропивницкий": "Кропивницький",
  "Белая Церковь": "Біла Церква",
  "Каменское": "Кам'янське",
  "Дрогобыч": "Дрогобич",
  "Бердичев": "Бердичів"
};

const LABELS = {
  mistress: "Госпожа ищет раба",
  submissive: "Раб ищет госпожу",
  other: "Другое"
};

const $ = id => document.getElementById(id);

let db = null;
let ads = [];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 3200);
}

function cleanTelegram(value) {
  return (value || "")
    .trim()
    .replace(/^https?:\/\/t\.me\//i, "")
    .replace(/^@/, "");
}

function validTelegram(value) {
  return /^[A-Za-z0-9_]{5,32}$/.test(value);
}

function dateLabel(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function show(id) {
  $(id).showModal();
}

function close(id) {
  if ($(id).open) $(id).close();
}

function word(number) {
  const a = number % 10;
  const b = number % 100;

  if (a === 1 && b !== 11) return "объявление";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) {
    return "объявления";
  }

  return "объявлений";
}

function getImageExtension(file) {
  const types = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };

  return types[file.type] || null;
}

/* Получение правильного названия города для отображения */
function displayCity(country, city) {
  if (!city) return "";

  if (country === "Украина") {
    return OLD_UKRAINIAN_CITY_NAMES[city] || city;
  }

  return city;
}

/* Список городов берётся из нашего русского/украинского справочника */
async function getCities(country) {
  return FALLBACK_CITIES[country] || [];
}

async function fillCitySelect(select, country, placeholder) {
  select.disabled = true;
  select.innerHTML = '<option value="">Загружаем города…</option>';

  if (!country) {
    select.innerHTML =
      `<option value="">${escapeHtml(placeholder)}</option>`;
    return;
  }

  const cities = await getCities(country);

  select.innerHTML =
    `<option value="">${escapeHtml(placeholder)}</option>` +
    cities.map(city => {
      return `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`;
    }).join("");

  select.disabled = false;
}

async function changeCountry(countrySelect, citySelect, placeholder) {
  const country = countrySelect.value;

  await fillCitySelect(citySelect, country, placeholder);
}

function init() {
  $("year").textContent = new Date().getFullYear();

  document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
      close(button.dataset.close);
    });
  });

  $("countryFilter").addEventListener("change", async () => {
    await changeCountry(
      $("countryFilter"),
      $("cityFilter"),
      "Все города"
    );

    render();
  });

  $("adCountry").addEventListener("change", async () => {
    await changeCountry(
      $("adCountry"),
      $("adCity"),
      "Выберите город"
    );
  });

  $("publishOpen").addEventListener("click", () => {
    if (!db) {
      return toast("Нет подключения к базе данных.");
    }

    $("publishForm").reset();
    $("publishMessage").textContent = "";

    $("adCity").innerHTML =
      '<option value="">Сначала выберите страну</option>';

    $("adCity").disabled = true;

    show("publishDialog");
  });

  $("publishForm").addEventListener("submit", publish);

  $("searchInput").addEventListener("input", render);
  $("searchButton").addEventListener("click", render);
  $("cityFilter").addEventListener("change", render);
  $("categoryFilter").addEventListener("change", render);

  if (!window.supabase) {
    showConnectionError("Библиотека Supabase не загрузилась.");
    return;
  }

  try {
    db = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );

    loadAds();
  } catch (error) {
    showConnectionError(error.message);
  }
}

function showConnectionError(message) {
  $("notice").hidden = false;
  $("notice").textContent = "Ошибка подключения: " + message;
  $("resultsCount").textContent = "Нет подключения";

  $("adsGrid").innerHTML =
    '<div class="empty">Не удалось подключиться к базе данных.</div>';
}

async function loadAds() {
  $("adsGrid").innerHTML =
    '<div class="loading-card">Загружаем объявления…</div>';

  const { data, error } = await db
    .from("listings")
    .select("id,country,category,city,title,description,telegram,email,created_at,image_url")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    $("adsGrid").innerHTML =
      `<div class="empty">Ошибка загрузки: ${escapeHtml(error.message)}</div>`;

    $("resultsCount").textContent = "Ошибка";
    return;
  }

  $("notice").hidden = true;

  ads = data || [];

  // Старые объявления без страны считаем украинскими.
  ads.forEach(ad => {
    if (!ad.country) {
      ad.country = "Украина";
    }
  });

  render();
}

function render() {
  if (!db) return;

  const query = $("searchInput")
    .value.trim()
    .toLocaleLowerCase("ru");

  const country = $("countryFilter").value;
  const city = $("cityFilter").value;
  const category = $("categoryFilter").value;

  const rows = ads.filter(ad => {
    const shownCity = displayCity(
      ad.country || "Украина",
      ad.city
    );

    const searchableText =
      `${ad.title} ${ad.description} ${shownCity} ${ad.country}`
        .toLocaleLowerCase("ru");

    return (
      (!query || searchableText.includes(query)) &&
      (!country || ad.country === country) &&
      (!city || shownCity === city || ad.city === city) &&
      (!category || ad.category === category)
    );
  });

  $("resultsCount").textContent =
    `${rows.length} ${word(rows.length)}`;

  if (!rows.length) {
    $("adsGrid").innerHTML =
      '<div class="empty">Объявлений пока нет. Попробуйте изменить фильтры или вернитесь позже.</div>';

    return;
  }

  $("adsGrid").innerHTML = rows.map(ad => {
    const countryName = ad.country || "Украина";
    const cityName = displayCity(countryName, ad.city);

    return `
      <article class="ad-card">
        ${ad.image_url ? `
          <img class="ad-image"
               src="${escapeHtml(ad.image_url)}"
               alt="Фотография объявления"
               loading="lazy">
        ` : ""}

        <div class="ad-card-body">
          <div class="pills">
            <span class="pill">
              ${escapeHtml(LABELS[ad.category] || "Объявление")}
            </span>

            <span class="pill city">
              ${escapeHtml(countryName)} · ${escapeHtml(cityName)}
            </span>
          </div>

          <h3>${escapeHtml(ad.title)}</h3>

          <p class="ad-excerpt">
            ${escapeHtml(ad.description)}
          </p>

          <div class="ad-meta">
            ${dateLabel(ad.created_at)}
          </div>

          <div class="card-actions">
            <button class="btn btn-outline"
                    data-view="${escapeHtml(ad.id)}">
              Открыть
            </button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  $("adsGrid").querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      detail(button.dataset.view);
    });
  });
}

function detail(id) {
  const ad = ads.find(item => item.id === id);

  if (!ad) return;

  const telegram = cleanTelegram(ad.telegram);
  const links = [];

  if (telegram && validTelegram(telegram)) {
    links.push(`
      <a class="btn btn-primary"
         href="https://t.me/${encodeURIComponent(telegram)}"
         target="_blank"
         rel="noopener noreferrer">
        Telegram
      </a>
    `);
  }

  if (ad.email) {
    links.push(`
      <a class="btn btn-outline"
         href="mailto:${encodeURIComponent(ad.email)}">
        Электронная почта
      </a>
    `);
  }

  const countryName = ad.country || "Украина";
  const cityName = displayCity(countryName, ad.city);

  $("detailContent").innerHTML = `
    <div class="pills">
      <span class="pill">
        ${escapeHtml(LABELS[ad.category] || "Объявление")}
      </span>

      <span class="pill city">
        ${escapeHtml(countryName)} · ${escapeHtml(cityName)}
      </span>
    </div>

    ${ad.image_url ? `
      <img class="detail-image"
           src="${escapeHtml(ad.image_url)}"
           alt="Фотография объявления">
    ` : ""}

    <h2 style="margin-top:14px">
      ${escapeHtml(ad.title)}
    </h2>

    <p class="detail-text">
      ${escapeHtml(ad.description)}
    </p>

    <div class="contact-row">
      ${links.length
        ? links.join("")
        : '<span class="muted small">Автор не указал контакты.</span>'}
    </div>

    <p class="detail-owner">
      Опубликовано: ${dateLabel(ad.created_at)} · TWOSLAVE
    </p>
  `;

  show("detailDialog");
}

async function publish(event) {
  event.preventDefault();

  if (!db) return;

  const message = $("publishMessage");

  const title = $("adTitle").value.trim();
  const description = $("adBody").value.trim();
  const country = $("adCountry").value;
  const city = $("adCity").value;
  const category = $("adCategory").value;

  const rawTelegram = $("adTelegram").value.trim();
  const telegram = cleanTelegram(rawTelegram);
  const email = $("adEmail").value.trim();
  const file = $("adImage").files[0];

  if ($("website").value) return;

  if (!$("adultConfirm").checked) {
    message.textContent =
      "Подтвердите, что вам исполнилось 18 лет.";

    return;
  }

  if (title.length < 5 || description.length < 20) {
    message.textContent =
      "Заголовок — минимум 5 символов, текст — минимум 20.";

    return;
  }

  if (!Object.prototype.hasOwnProperty.call(COUNTRIES, country)) {
    message.textContent = "Выберите страну.";
    return;
  }

  if (!FALLBACK_CITIES[country].includes(city)) {
    message.textContent = "Выберите город из списка.";
    return;
  }

  if (!["mistress", "submissive", "other"].includes(category)) {
    message.textContent = "Выберите правильную категорию.";
    return;
  }

  if (rawTelegram && !validTelegram(telegram)) {
    message.textContent = "Проверьте Telegram-ник.";
    return;
  }

  if (!telegram && !email) {
    message.textContent =
      "Укажите хотя бы один контакт: Telegram или электронную почту.";

    return;
  }

  if (file) {
    if (!getImageExtension(file)) {
      message.textContent = "Разрешены только JPG, PNG и WebP.";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      message.textContent =
        "Фотография должна быть не больше 4 МБ.";

      return;
    }
  }

  $("publishSubmit").disabled = true;

  message.textContent = file
    ? "Загружаем фотографию и публикуем объявление…"
    : "Публикуем объявление…";

  let uploadedPath = null;

  try {
    let imageUrl = null;

    if (file) {
      const extension = getImageExtension(file);

      uploadedPath =
        `${Date.now()}-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await db.storage
        .from(IMAGE_BUCKET)
        .upload(uploadedPath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = db.storage
        .from(IMAGE_BUCKET)
        .getPublicUrl(uploadedPath);

      imageUrl = publicData.publicUrl;
    }

    const { error } = await db
      .from("listings")
      .insert({
        country,
        category,
        city,
        title,
        description,
        telegram: telegram || null,
        email: email || null,
        image_url: imageUrl,
        status: "approved"
      });

    if (error) throw error;

    await loadAds();

    close("publishDialog");

    $("publishForm").reset();

    $("adCity").innerHTML =
      '<option value="">Сначала выберите страну</option>';

    $("adCity").disabled = true;

    toast("Объявление опубликовано!");

  } catch (error) {
    if (uploadedPath) {
      await db.storage
        .from(IMAGE_BUCKET)
        .remove([uploadedPath]);
    }

    message.textContent =
      error.message || "Не удалось опубликовать объявление.";

  } finally {
    $("publishSubmit").disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", init);
