/* ============ 小工具 ============ */
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const CUISINES = ['中餐', '西餐', '日料', '烘焙', '饮品', '其他'];

const provenanceText = p =>
  [p.brand, p.origin, p.source].filter(Boolean).join(' · ');

/* 照片压缩到最长边 1280，存 JPEG Blob */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1280;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('压缩失败')), 'image/jpeg', 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('无法读取图片')); };
    img.src = url;
  });
}

const blobToDataURL = blob => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

async function dataURLToBlob(dataURL) {
  return (await fetch(dataURL)).blob();
}

/* ============ 视图切换 ============ */
const VIEWS = ['recipes', 'detail', 'editor', 'pantry', 'pantry-editor', 'chat', 'settings'];
function show(view) {
  VIEWS.forEach(v => $('view-' + v).classList.toggle('hidden', v !== view));
  const tabFor = { recipes: 'recipes', detail: 'recipes', editor: 'recipes', pantry: 'pantry', 'pantry-editor': 'pantry', chat: 'chat', settings: 'settings' }[view];
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabFor));
}
document.querySelectorAll('.tab').forEach(t => {
  t.onclick = () => { show(t.dataset.tab); refreshTab(t.dataset.tab); };
});
function refreshTab(tab) {
  if (tab === 'recipes') renderRecipeList();
  if (tab === 'pantry') renderPantryList();
  if (tab === 'chat') renderChat();
  if (tab === 'settings') loadSettings();
}

/* ============ 食谱列表 ============ */
let cuisineFilter = null;
const photoURLs = new Map(); // recipeId -> objectURL，避免反复创建

function photoURL(recipe) {
  if (!recipe.photo) return null;
  if (!photoURLs.has(recipe.id)) photoURLs.set(recipe.id, URL.createObjectURL(recipe.photo));
  return photoURLs.get(recipe.id);
}

function renderChips() {
  const box = $('cuisine-chips');
  box.innerHTML = '';
  const mk = (label, value) => {
    const b = document.createElement('button');
    b.className = 'chip' + ((cuisineFilter === value) ? ' active' : '');
    b.textContent = label;
    b.onclick = () => { cuisineFilter = value; renderRecipeList(); };
    box.appendChild(b);
  };
  mk('全部', null);
  CUISINES.forEach(c => mk(c, c));
}

async function renderRecipeList() {
  renderChips();
  let recipes = await DB.getAll('recipes');
  recipes.sort((a, b) => b.createdAt - a.createdAt);
  if (cuisineFilter) recipes = recipes.filter(r => r.cuisine === cuisineFilter);

  const list = $('recipe-list');
  list.innerHTML = '';
  $('recipes-empty').classList.toggle('hidden', recipes.length > 0);

  for (const r of recipes) {
    const card = document.createElement('div');
    card.className = 'card';
    const url = photoURL(r);
    card.innerHTML = `
      ${url ? `<img src="${url}" alt="">` : `<div class="thumb">🍽️</div>`}
      <div class="card-info">
        <div class="card-title">${esc(r.name)}</div>
        <div class="card-meta"><span class="badge">${esc(r.cuisine)}</span>
        <span>${new Date(r.createdAt).toLocaleDateString('zh-CN')}</span></div>
      </div>`;
    card.onclick = () => openDetail(r.id);
    list.appendChild(card);
  }
}

/* ============ 食谱详情 ============ */
let currentRecipeId = null;

async function openDetail(id) {
  const r = await DB.get('recipes', id);
  if (!r) return;
  currentRecipeId = id;
  $('detail-title').textContent = r.name;

  const pantry = await DB.getAll('pantry');
  const pantryById = Object.fromEntries(pantry.map(p => [p.id, p]));

  let html = '';
  const url = photoURL(r);
  if (url) html += `<img class="detail-photo" src="${url}" alt="">`;
  if (r.summary) html += `<p class="detail-summary">${esc(r.summary)}</p>`;

  if (r.ingredients.length) {
    html += `<div class="section-title">食材与来源</div>`;
    for (const ing of r.ingredients) {
      const p = ing.pantryId ? pantryById[ing.pantryId] : null;
      html += `<div class="ing-row">
        <span class="ing-name">${esc(ing.name)}</span>
        <span class="ing-amount">${esc(ing.amount)}</span>
        ${p && provenanceText(p) ? `<span class="provenance">✓ ${esc(provenanceText(p))}</span>` : ''}
      </div>`;
    }
  }
  if (r.steps.length) {
    html += `<div class="section-title">步骤</div>`;
    r.steps.forEach((s, i) => {
      html += `<div class="step-row"><div class="step-num">${i + 1}</div><div>${esc(s)}</div></div>`;
    });
  }
  if (r.notes) {
    html += `<div class="section-title">心得笔记</div><div class="notes-box">${esc(r.notes)}</div>`;
  }
  $('detail-body').innerHTML = html;
  show('detail');
}

$('btn-back-detail').onclick = () => { show('recipes'); renderRecipeList(); };
$('btn-edit-recipe').onclick = () => openEditor(currentRecipeId);

/* ============ 食谱编辑 ============ */
let editorPhotoBlob = null;
let editorRecipeId = null;

$('btn-add-recipe').onclick = () => openEditor(null);
$('btn-cancel-editor').onclick = () => show(editorRecipeId ? 'detail' : 'recipes');

$('f-photo').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    editorPhotoBlob = await compressImage(file);
    $('photo-preview').innerHTML = `<img src="${URL.createObjectURL(editorPhotoBlob)}" alt="">`;
  } catch (err) { alert(err.message); }
};
$('photo-preview').onclick = () => $('f-photo').click();

function ingRow(ing, pantry) {
  const div = document.createElement('div');
  div.className = 'ing-block';

  const line = document.createElement('div');
  line.className = 'row-line';

  const nameIn = document.createElement('input');
  nameIn.type = 'text';
  nameIn.className = 'grow ing-name';
  nameIn.placeholder = '食材';
  nameIn.autocomplete = 'off';
  nameIn.value = ing.name || '';

  const amountIn = document.createElement('input');
  amountIn.type = 'text';
  amountIn.className = 'w-amount ing-amount';
  amountIn.placeholder = '用量';
  amountIn.autocomplete = 'off';
  amountIn.value = ing.amount || '';

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'del-row';
  del.title = '删除';
  del.textContent = '✕';
  del.onclick = () => div.remove();

  line.append(nameIn, amountIn, del);

  const sel = document.createElement('select');
  sel.className = 'ing-pantry';
  sel.add(new Option('来源：未关联', ''));
  for (const p of pantry) {
    const label = '来源：' + p.name + (provenanceText(p) ? '（' + provenanceText(p) + '）' : '');
    sel.add(new Option(label, p.id, false, p.id === ing.pantryId));
  }

  div.append(line, sel);
  return div;
}

function stepRow(text) {
  const div = document.createElement('div');
  div.className = 'row-line';

  const ta = document.createElement('textarea');
  ta.className = 'grow step-text';
  ta.rows = 2;
  ta.placeholder = '步骤描述';
  ta.autocomplete = 'off';
  ta.value = text || '';

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'del-row';
  del.title = '删除';
  del.textContent = '✕';
  del.onclick = () => div.remove();

  div.append(ta, del);
  return div;
}

async function openEditor(id) {
  editorRecipeId = id;
  const pantry = await DB.getAll('pantry');
  const r = id ? await DB.get('recipes', id) : null;

  $('editor-title').textContent = r ? '编辑菜谱' : '新菜谱';
  $('name-suggest').innerHTML = '';
  $('f-name').value = r?.name ?? '';
  $('f-cuisine').value = r?.cuisine ?? '中餐';
  $('f-summary').value = r?.summary ?? '';
  $('f-notes').value = r?.notes ?? '';
  $('f-photo').value = '';
  editorPhotoBlob = r?.photo ?? null;
  $('photo-preview').innerHTML = editorPhotoBlob
    ? `<img src="${URL.createObjectURL(editorPhotoBlob)}" alt="">`
    : '📷 点击选择照片';

  const ingBox = $('ing-rows');
  ingBox.innerHTML = '';
  (r?.ingredients?.length ? r.ingredients : [{ name: '', amount: '', pantryId: '' }])
    .forEach(ing => ingBox.appendChild(ingRow(ing, pantry)));

  const stepBox = $('step-rows');
  stepBox.innerHTML = '';
  (r?.steps?.length ? r.steps : ['']).forEach(s => stepBox.appendChild(stepRow(s)));

  $('btn-add-ing').onclick = () => {
    const row = ingRow({ name: '', amount: '', pantryId: '' }, pantry);
    ingBox.appendChild(row);
    row.scrollIntoView({ block: 'center' });
    row.querySelector('.ing-name').focus();
  };
  $('btn-add-step').onclick = () => {
    const row = stepRow('');
    stepBox.appendChild(row);
    row.scrollIntoView({ block: 'center' });
    row.querySelector('.step-text').focus();
  };

  $('btn-delete-recipe').classList.toggle('hidden', !r);
  $('btn-delete-recipe').onclick = async () => {
    if (!confirm('确定删除这道菜？')) return;
    await DB.delete('recipes', id);
    photoURLs.delete(id);
    show('recipes'); renderRecipeList();
  };

  show('editor');
}

$('btn-save-recipe').onclick = async () => {
  const name = $('f-name').value.trim();
  if (!name) { alert('请填写菜名'); return; }

  const ingredients = [...$('ing-rows').querySelectorAll('.ing-block')].map(b => ({
    name: b.querySelector('.ing-name').value.trim(),
    amount: b.querySelector('.ing-amount').value.trim(),
    pantryId: b.querySelector('.ing-pantry').value || null,
  })).filter(i => i.name);

  const steps = [...$('step-rows').querySelectorAll('.step-text')]
    .map(t => t.value.trim()).filter(Boolean);

  const existing = editorRecipeId ? await DB.get('recipes', editorRecipeId) : null;
  const recipe = {
    id: editorRecipeId ?? uid(),
    createdAt: existing?.createdAt ?? Date.now(),
    name,
    cuisine: $('f-cuisine').value,
    summary: $('f-summary').value.trim(),
    notes: $('f-notes').value.trim(),
    ingredients, steps,
    photo: editorPhotoBlob,
  };
  await DB.put('recipes', recipe);
  photoURLs.delete(recipe.id);
  $('name-suggest').innerHTML = '';
  openDetail(recipe.id);
};

/* ============ 菜名联想 ============ */
const NAME_DECOR = [
  n => `小雨秘制${n}`,
  n => `外婆味道的${n}`,
  n => `深夜食堂 · ${n}`,
  n => `元气${n}`,
];
let suggestTimer = null;
let suggestSeq = 0;

$('f-name').addEventListener('input', () => {
  clearTimeout(suggestTimer);
  const name = $('f-name').value.trim();
  if (name.length < 2) { $('name-suggest').innerHTML = ''; return; }
  suggestTimer = setTimeout(() => suggestNames(name), 700);
});

function renderSuggestions(list, loading = false) {
  const box = $('name-suggest');
  box.innerHTML = '';
  if (loading) {
    const chip = document.createElement('span');
    chip.className = 'suggest-chip loading';
    chip.textContent = '✨ 小雨正在联想……';
    box.appendChild(chip);
    return;
  }
  for (const s of list) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'suggest-chip';
    chip.textContent = '✨ ' + s;
    chip.onclick = () => {
      $('f-name').value = s;
      box.innerHTML = '';
    };
    box.appendChild(chip);
  }
}

async function suggestNames(name) {
  const seq = ++suggestSeq;
  const apiKey = localStorage.getItem('apiKey') || '';
  if (!apiKey) {
    renderSuggestions(NAME_DECOR.map(f => f(name)));
    return;
  }
  renderSuggestions([], true);
  try {
    const model = localStorage.getItem('model') || 'glm-4-flash';
    const resp = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({
        model,
        messages: [{
          role: 'user',
          content: `用户给自己做的一道菜起了名字：「${name}」。请在保留这道菜本身的前提下，给出4个更有食欲、更有生活气息的菜名变体（可以加意境、口感、家常感的修饰，但不要变成另一道菜，每个不超过12个字）。只返回JSON字符串数组，不要任何其他文字。`,
        }],
      }),
    });
    if (!resp.ok) throw new Error('http ' + resp.status);
    const data = await resp.json();
    const text = data.choices?.[0]?.message?.content || '';
    const arr = JSON.parse(text.match(/\[[\s\S]*?\]/)[0]);
    if (seq !== suggestSeq) return; // 用户已继续输入，丢弃过期结果
    renderSuggestions(arr.filter(s => typeof s === 'string').slice(0, 4));
  } catch {
    if (seq === suggestSeq) renderSuggestions(NAME_DECOR.map(f => f(name)));
  }
}

/* ============ 食材库 ============ */
let editorPantryId = null;

async function renderPantryList() {
  const items = await DB.getAll('pantry');
  items.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  const list = $('pantry-list');
  list.innerHTML = '';
  $('pantry-empty').classList.toggle('hidden', items.length > 0);
  for (const p of items) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="thumb">🌿</div>
      <div class="card-info">
        <div class="card-title">${esc(p.name)}</div>
        ${provenanceText(p) ? `<div class="provenance">✓ ${esc(provenanceText(p))}</div>` : ''}
        ${p.notes ? `<div class="card-meta">${esc(p.notes)}</div>` : ''}
      </div>`;
    card.onclick = () => openPantryEditor(p.id);
    list.appendChild(card);
  }
}

$('btn-add-pantry').onclick = () => openPantryEditor(null);
$('btn-cancel-pantry').onclick = () => show('pantry');

async function openPantryEditor(id) {
  editorPantryId = id;
  const p = id ? await DB.get('pantry', id) : null;
  $('pantry-editor-title').textContent = p ? '编辑食材' : '添加食材';
  $('p-name').value = p?.name ?? '';
  $('p-brand').value = p?.brand ?? '';
  $('p-origin').value = p?.origin ?? '';
  $('p-source').value = p?.source ?? '';
  $('p-notes').value = p?.notes ?? '';
  $('btn-delete-pantry').classList.toggle('hidden', !p);
  $('btn-delete-pantry').onclick = async () => {
    if (!confirm('确定删除？已关联它的食谱会失去溯源信息。')) return;
    await DB.delete('pantry', id);
    show('pantry'); renderPantryList();
  };
  show('pantry-editor');
}

$('btn-save-pantry').onclick = async () => {
  const name = $('p-name').value.trim();
  if (!name) { alert('请填写名称'); return; }
  await DB.put('pantry', {
    id: editorPantryId ?? uid(),
    name,
    brand: $('p-brand').value.trim(),
    origin: $('p-origin').value.trim(),
    source: $('p-source').value.trim(),
    notes: $('p-notes').value.trim(),
  });
  show('pantry'); renderPantryList();
};

/* ============ 问小雨 ============ */
const SYSTEM_PROMPT = `你是「小雨」，一位经验丰富、亲切耐心的专业厨师，中餐西餐都精通。\
你特别注重食品安全：讲解菜谱时会主动提醒食材挑选要点、产地与品牌的鉴别方法、\
储存条件和加工安全（如肉类中心温度、生熟分开）。\
回答简洁实用，多给具体的量和火候，语气温暖，偶尔分享后厨小窍门。`;

const GREETING = { role: 'assistant', content: '你好呀，我是小雨 👩‍🍳 今天想做什么菜？挑食材、问火候、查食品安全都可以问我。' };

function loadChatHistory() {
  try { return JSON.parse(localStorage.getItem('chatHistory')) || [GREETING]; }
  catch { return [GREETING]; }
}
let chatHistory = loadChatHistory();
let sending = false;

function renderChat() {
  const box = $('chat-body');
  box.innerHTML = '';
  for (const m of chatHistory) {
    const div = document.createElement('div');
    div.className = 'bubble ' + m.role;
    div.textContent = m.content;
    box.appendChild(div);
  }
  if (sending) {
    const div = document.createElement('div');
    div.className = 'bubble assistant typing';
    div.textContent = '小雨正在想……';
    box.appendChild(div);
  }
  box.scrollTop = box.scrollHeight;
}

$('btn-clear-chat').onclick = () => {
  if (!confirm('清空聊天记录？')) return;
  chatHistory = [GREETING];
  localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  renderChat();
};

const chatInput = $('chat-input');
chatInput.oninput = () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = Math.min(chatInput.scrollHeight, 110) + 'px';
};

$('btn-send').onclick = sendMessage;

async function sendMessage() {
  const text = chatInput.value.trim();
  if (!text || sending) return;
  const apiKey = localStorage.getItem('apiKey') || '';
  if (!apiKey) {
    alert('请先到「设置」页填写智谱 API Key（open.bigmodel.cn 免费注册）');
    show('settings'); loadSettings();
    return;
  }
  chatInput.value = '';
  chatInput.style.height = 'auto';
  chatHistory.push({ role: 'user', content: text });
  sending = true;
  $('btn-send').disabled = true;
  renderChat();

  try {
    const model = localStorage.getItem('model') || 'glm-4-flash';
    const resp = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...chatHistory.slice(-20).map(m => ({ role: m.role, content: m.content })),
        ],
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text();
      throw new Error(`请求失败（${resp.status}）：${detail.slice(0, 200)}`);
    }
    const data = await resp.json();
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) throw new Error('返回内容为空');
    chatHistory.push({ role: 'assistant', content: reply });
    localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
  } catch (err) {
    chatHistory.push({ role: 'assistant', content: '😣 出错了：' + err.message });
  } finally {
    sending = false;
    $('btn-send').disabled = false;
    renderChat();
  }
}

/* ============ 设置 ============ */
function loadSettings() {
  $('s-apikey').value = localStorage.getItem('apiKey') || '';
  $('s-model').value = localStorage.getItem('model') || 'glm-4-flash';
}
$('s-apikey').onchange = () => localStorage.setItem('apiKey', $('s-apikey').value.trim());
$('s-model').onchange = () => localStorage.setItem('model', $('s-model').value.trim() || 'glm-4-flash');

/* 导出：照片转 base64 打进 JSON */
$('btn-export').onclick = async () => {
  const recipes = await DB.getAll('recipes');
  const pantry = await DB.getAll('pantry');
  const out = {
    app: 'xiaoyu-kitchen', version: 1, exportedAt: new Date().toISOString(),
    pantry,
    recipes: await Promise.all(recipes.map(async r => ({
      ...r,
      photo: r.photo ? await blobToDataURL(r.photo) : null,
    }))),
  };
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `小雨厨房备份-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};

$('btn-import').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'xiaoyu-kitchen') throw new Error('这不是小雨厨房的备份文件');
    if (!confirm(`备份包含 ${data.recipes.length} 道菜、${data.pantry.length} 种食材，导入会与现有数据合并，继续？`)) return;
    for (const p of data.pantry) await DB.put('pantry', p);
    for (const r of data.recipes) {
      await DB.put('recipes', { ...r, photo: r.photo ? await dataURLToBlob(r.photo) : null });
      photoURLs.delete(r.id);
    }
    alert('导入完成 ✓');
    renderRecipeList();
  } catch (err) {
    alert('导入失败：' + err.message);
  } finally {
    e.target.value = '';
  }
};

/* ============ 启动 ============ */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
renderRecipeList();
