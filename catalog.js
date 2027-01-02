(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const grid = $('#grid');
  const empty = $('#empty');
  const query = $('#query');
  const sort = $('#sort');
  const owned = $('#owned');
  const kinds = document.querySelectorAll('[data-kind]');
  const viewer = $('#viewer');
  const scans = $('#scans');
  const stage = $('#stage');
  const photo = $('#photo');
  const zoom = $('#zoom');
  const elements = ['正', '魔', '聖', '獸'];
  const natural = new Intl.Collator('zh-HK', { numeric: true, sensitivity: 'base' });
  const normalise = value => String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, '');

  function showEmpty(title, message, label, action) {
    empty.querySelector('h2').textContent = title;
    empty.querySelector('p').textContent = message;
    const button = empty.querySelector('button');
    button.textContent = label;
    button.onclick = action;
    empty.hidden = false;
  }

  const params = new URLSearchParams(location.search);
  const isX = ['x','x-card','xcard'].includes(normalise(params.get('series') || ''));
  const family = isX ? 'x' : 'card';
  const contribute = $('#contribute');
  const inbox = new URL(contribute.href);
  inbox.searchParams.set('series', family);
  contribute.href = inbox.href;
  document.documentElement.dataset.family = family;
  document.querySelector('.series [data-series="' + family + '"]').setAttribute('aria-current', 'page');
  document.title = 'LFO ' + (isX ? 'X-CARD' : 'CARD GAME') + ' ｜ 實卡圖鑑';
  const library = isX ? window.LFO_X_CARDS : window.LFO_CARDS;
  // Corrections checked against the printed faces. Keep the game, archive and
  // upload records on their original IDs. Only change the gallery's own copies.
  const corrections = {
    '01-02': { atk: 4 },
    '01-06': { text: '〈突擊〉支付〈聖〉元力2點，獲得〈直擊〉直到回合結束。甲賀派唯一的傳人，為了報殺父之仇，到處流浪修練。' },
    '01-08': { label: '黃帝之盾' },
    '03-07': { label: '河童召喚書' },
    '03-09': { label: '武士肩甲' },
    '07-05': { label: '破空閃' },
    'P00094': { label: '破空閃' },
    '09-07': { name: '酋空咒' },
    '11-06': { text: '（隨時）（使用時）每犧任何數量的〈獸〉元力卡1張，1位角色獲得（攻+2）直到回合結束，不能使用多於4次' }
  };
  // Each reference scan fixes a suffix and a short description. Additional
  // copies match by content, independently of the current view or sort order.
  const references = {
    c011: [['22-05'], ['P00131']],
    c023: [['01-06', '支付聖元力獲得直擊'], ['P00145', '進場時可立即攻擊']],
    c024: [['P00139', '主階段回復 1 點'], ['P00149', '防禦 · 回合結束時回復 1 點']],
    c026: [['01-08'], ['P00021']],
    c064: [['03-07'], ['P00126']],
    c067: [['03-09', '卡底印「武士肩甲」'], ['P00127', '卡底印「卡比召喚書」']],
    s011: [['P00099', '費用 4 · 不能復活'], ['P00100', '費用 5 · 對手防禦角色']],
    s016: [['06-06', '隨時 · 攻擊狀態角色'], ['P00085', '對手攻擊狀態角色']],
    s017: [['06-07', '費用 2 · 直到回合結束'], ['P00102', '費用 3 · 直到對手回合結束']],
    s041: [['07-03', '攻 5 或以下 · 不能復活'], ['P00089', '對手攻擊力 5 或以下']],
    s042: [['07-04', '消滅所有面對的角色'], ['P00090', '悟地在場立即生效']],
    s047: [['07-05', '卡底印「破空閃」'], ['P00150', '錯版 · 卡底誤印愛心轟炸']],
    s048: [['07-06', '費用 4 · 正 × 4'], ['P00141', '費用 3 · 正 × 2']],
    s063: [['08-02', '費用 5 · 聖 × 3'], ['P00018', '費用 4 · 正 × 3']],
    s114: [['09-05', '費用 4 · 正 × 4'], ['P00105', '費用 3 · 正 × 2']],
    V021: [['P00013'], ['P00016']]
  };
  function contentKey(card, compareLabel) {
    const {id, name, kind, subtype, e, cost, need, atk, def, move, element, hp, hit, guard, link, items} = card;
    let rules = normalise(card.text || '').replace(/[，,。()〈〉「」"！!]/g, '');
    // Both printings describe the same exception for defending characters.
    if (id === 's047') rules = rules.replace('角色則無效', '角色無效');
    return JSON.stringify([name, kind, subtype, e, cost, need, atk, def, move, element, hp,
      hit, guard, link, items, rules, compareLabel ? card.label : null]);
  }
  function assignEditions(scans) {
    const byNumber = new Map();
    for (const card of scans) {
      if (!/^[a-z]+\d{3}$/i.test(card.id)) continue;
      if (!byNumber.has(card.id)) byNumber.set(card.id, []);
      byNumber.get(card.id).push(card);
    }
    for (const [number, copies] of byNumber) {
      if (copies.length < 2) continue;
      const compareLabel = new Set(copies.map(c => c.label).filter(Boolean)).size > 1;
      const key = card => contentKey(card, compareLabel);
      const versions = new Map();
      function register(card, note) {
        const signature = key(card);
        if (versions.has(signature)) return;
        const suffix = number === 'V021' ? versions.size + 1 : String.fromCharCode(97 + versions.size);
        versions.set(signature, { id: number.toUpperCase() + '-' + suffix, printedId: number, editionNote: note });
      }
      for (const [source, note] of references[number] || []) {
        const card = copies.find(c => c.source === source);
        if (card) register(card, note);
      }
      for (const card of copies) register(card);
      if (versions.size > 1) {
        for (const card of copies) Object.assign(card, versions.get(key(card)));
      }
    }
  }
  const originals = library?.map(card => ({ contributor: 'ND', ...card }));
  const submissions = (window.LFO_COMMUNITY?.[family] || []).map(card => ({ ...card, community: true }));
  const fullLibrary = originals?.concat(submissions);
  if (!isX) for (const card of fullLibrary || []) Object.assign(card, corrections[card.source]);
  assignEditions(fullLibrary || submissions);
  const communityView = params.get('view') === 'community' && submissions.length > 0;
  const cards = communityView ? submissions : fullLibrary;
  const community = $('#community');
  const other = isX ? 'card' : 'x';
  const target = submissions.length ? family : other;
  const posts = window.LFO_COMMUNITY?.[target] || [];
  const readKey = 'lfo-card-catalog:seen:' + target;
  function seenScans() {
    try { return new Set(JSON.parse(localStorage.getItem(readKey) || '[]')); }
    catch { return new Set(); }
  }
  const seen = seenScans();
  const isNew = card => card.community && !seen.has(card.source);
  function updateCount() {
    const count = posts.filter(c => !seen.has(c.source)).length;
    const badge = community.querySelector('b');
    badge.hidden = !count;
    badge.textContent = count + ' 未讀';
  }
  function updateBadge(slot) {
    const badge = slot.button.querySelector('.post-badge');
    badge.hidden = !slot.group.some(c => c.community);
    if (badge.hidden) return;
    const fresh = slot.group.some(isNew);
    badge.classList.toggle('fresh', fresh);
    badge.textContent = fresh ? '新投稿' : '玩家投稿';
  }
  if (posts.length) {
    community.hidden = false;
    community.href = communityView ? '?series=' + family : '?series=' + target + '&view=community';
    community.querySelector('span').textContent = communityView ? '返回全部' :
      (target === family ? '玩家投稿' : (isX ? 'CARD GAME 投稿' : 'X-CARD 投稿'));
    updateCount();
  }
  if (communityView) {
    $('h1').textContent = '玩家投稿';
    document.title = (isX ? 'X-CARD' : 'CARD GAME') + ' ｜ 玩家投稿';
    owned.hidden = true;
    sort.lastChild.textContent = '最新';
    sort.setAttribute('aria-label','按收錄先後排序');
  }
  const images = 'cards/' + (isX ? 'x/' : '');
  const backs = isX ? Array(4).fill('orange') : ['red','blue','blue','red'];
  for (const colour of backs) {
    const image = new Image();
    image.alt = '';
    image.src = 'cards/backs/' + colour + '.webp?v=050ec334faf2';
    $('.back-fan').append(image);
  }
  if (isX) {
    const back = $('.bar .back');
    if (back) back.href = back.dataset.xGame;
    $('meta[name="theme-color"]').content = '#201715';
    const xKinds = ['', '角色', '絕技', '道具', '特別卡'];
    kinds.forEach((button, i) => {
      if (!i) return;
      button.dataset.kind = xKinds[i];
      button.lastChild.textContent = xKinds[i];
      button.disabled = !cards?.some(c => c.kind === xKinds[i]);
      if (button.disabled) button.title = '暫未收錄' + xKinds[i] + '卡';
    });
  }
  if (!Array.isArray(cards) || !cards.length) {
    const loaded = Array.isArray(cards);
    showEmpty(
      loaded ? '卡庫暫時未有實卡' : '未能載入卡庫',
      loaded ? '加入實卡後，請重新載入圖鑑。' : '請重新載入圖鑑，或稍後再試。',
      '重新載入', () => location.reload()
    );
    return;
  }

  // Each catalogue number identifies a design. Each source is a separate scan.
  const groups = new Map();
  for (const card of cards) {
    const id = card.id === '無編號' ? '無編號-' + card.source : normalise(card.id);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(card);
  }
  // Reserve numbers in the gallery only. A missing number is not a physical card.
  const collection = new Map();
  const series = new Map();
  const occupied = new Set();
  for (const [id, group] of groups) {
    group.sort((a, b) => natural.compare(a.source, b.source));
    collection.set(id, { group });
    const printed = group[0].printedId ? normalise(group[0].printedId) : id;
    occupied.add(printed);
    const code = /^([a-z]+)(\d{3})$/.exec(printed);
    if (!code || communityView) continue;
    const [, prefix, number] = code;
    const max = Math.max(Number(number), series.get(prefix)?.max ?? 0);
    series.set(prefix, { max, kind: group[0].kind });
  }
  for (const [prefix, {max, kind}] of series) {
    for (let n = 1; n <= max; n++) {
      const id = prefix + String(n).padStart(3, '0');
      if (!occupied.has(id)) collection.set(id, { vacancy: { id: isX ? id.toUpperCase() : id, kind } });
    }
  }
  function numberOrder(key) {
    if (key === '待確認') return 4;
    if (!isX) return 2;
    // Show the special designs first without opening on a screen of empty SP slots.
    if (/^sp\d/.test(key)) return collection.get(key).vacancy ? 3 : 0;
    return key.startsWith('無編號-') ? 1 : 2;
  }
  const ordered = [...collection.keys()].sort((a,b) =>
    numberOrder(a) - numberOrder(b) || natural.compare(a,b)).map(id => collection.get(id));

  let kind = isX && params.get('kind') === 'special' && !communityView ? '特別卡' : '';
  let prefix = '';
  const prefixOf = card => /^[A-Z]+/.exec(card.id.toUpperCase())?.[0] || card.id;
  const byPrefix = new Map();
  const prefixRow = $('#prefix-row');
  const prefixToggle = $('#prefix-toggle');
  const prefixOptions = $('#prefixes');
  function openPrefixes(open) {
    prefixRow.classList.toggle('open', open);
    prefixToggle.setAttribute('aria-expanded', String(open));
  }
  function syncPrefixes() {
    if (!isX) return;
    for (const button of prefixOptions.children) {
      const value = button.dataset.prefix;
      button.hidden = Boolean(value && kind && !byPrefix.get(value).has(kind));
      button.setAttribute('aria-pressed', String(prefix === value));
    }
    prefixToggle.querySelector('span').textContent = prefix || '字首';
    prefixToggle.setAttribute('aria-label', '卡號字首，' + (prefix || '全部'));
    prefixToggle.classList.toggle('selected', Boolean(prefix));
  }
  if (isX) {
    for (const card of cards) {
      const letter = prefixOf(card);
      if (!byPrefix.has(letter)) byPrefix.set(letter, new Set());
      byPrefix.get(letter).add(card.kind);
    }
    const special = ['SP', '無編號'];
    const letters = special.filter(value => byPrefix.has(value)).concat(
      [...byPrefix.keys()].filter(value => !special.includes(value) && value !== '待確認').sort()
    );
    if (byPrefix.has('待確認')) letters.push('待確認');
    for (const value of ['', ...letters]) {
      const button = document.createElement('button');
      button.dataset.prefix = value;
      button.textContent = value || '全部';
      button.addEventListener('click', () => {
        prefix = value;
        if (prefixRow.classList.contains('open')) {
          openPrefixes(false);
          prefixToggle.focus({preventScroll:true});
        }
        render();
      });
      prefixOptions.append(button);
    }
    prefixRow.hidden = prefixToggle.hidden = false;
    prefixToggle.addEventListener('click', () => openPrefixes(!prefixRow.classList.contains('open')));
    document.addEventListener('click', event => {
      if (!prefixToggle.contains(event.target) && !prefixRow.contains(event.target)) openPrefixes(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && prefixRow.classList.contains('open')) {
        openPrefixes(false);
        prefixToggle.focus({preventScroll:true});
      }
    });
  }
  let descending = false;
  const ownedKey = 'lfo-card-catalog:onlyOwned:' + family;
  function readOnlyOwned() {
    try { return localStorage.getItem(ownedKey) === '1'; }
    catch { return false; }
  }
  let onlyOwned = readOnlyOwned();
  function setOnlyOwned(enabled) {
    onlyOwned = enabled;
    try {
      if (enabled) localStorage.setItem(ownedKey, '1');
      else localStorage.removeItem(ownedKey);
    } catch { /* Keep the toggle usable when storage is blocked. */ }
    render();
  }
  let results = [];
  let current = 0;
  let displayed = null;

  function metadata(container, card) {
    container.querySelector('.id').textContent = card.id;
    const edition = container.querySelector('.edition');
    const misprint = card.printedId === 's047' && card.label === '愛心轟炸';
    edition.classList.toggle('misprint', misprint);
    edition.textContent = misprint && container.classList.contains('details')
      ? '錯版 · 卡底獎品名誤印為「愛心轟炸」，應為「破空閃」。'
      : card.editionNote || '';
    container.querySelector('.kind').textContent = card.link ? card.kind + ' · ' + card.link : card.kind;
    const element = container.querySelector('.element');
    element.textContent = isX ? (card.element ? card.element + '系' : '') : elements[card.e] ?? '';
    element.hidden = !element.textContent;
    container.dataset.element = isX ? card.element ?? '' : card.e ?? '';
  }

  function setImage(image, card) {
    const missing = image.nextElementSibling;
    missing.hidden = true;
    image.hidden = false;
    image.onerror = () => {
      image.hidden = true;
      missing.hidden = false;
    };
    const revision = '?v=050ec334faf2';
    image.src = (card.community ? 'cards/community/' : images) + card.image + revision;
  }

  function render() {
    const term = normalise(query.value);
    const shortCode = /^([a-z]+)([1-9]\d?|\d{3})(-[a-z]|-\d+)?$/.exec(term);
    const matches = card => {
      if (kind && card.kind !== kind) return false;
      if (prefix && prefixOf(card) !== prefix) return false;
      if (!term) return true;
      const id = normalise(card.id);
      if (shortCode) {
        const base = shortCode[1] + shortCode[2].padStart(3, '0');
        return shortCode[3] ? id === base + shortCode[3] : normalise(card.printedId || card.id) === base;
      }
      return id.includes(term)
        || card.items?.some(item => normalise(item).includes(term))
        || normalise(card.name || '').includes(term) || normalise(card.label || '').includes(term)
        || normalise(card.editionNote || '').includes(term)
        || normalise(card.kind).includes(term)
        || (isX && (normalise(card.element ? card.element + '系' : '').includes(term)
          || normalise(card.link || '').includes(term)));
    };
    const slots = [];
    let vacancies = 0;
    for (const {group, vacancy} of ordered) {
      if (vacancy) {
        if (matches(vacancy)) {
          vacancies++;
          if (!onlyOwned) slots.push({vacancy});
        }
        continue;
      }
      const first = group.slice().reverse().find(card => isNew(card) && matches(card)) || group.find(matches);
      if (first) slots.push({ group, first });
    }
    if (communityView) {
      slots.sort((a,b) => natural.compare(b.group.at(-1).source, a.group.at(-1).source));
      sort.lastChild.textContent = descending ? '最早' : '最新';
    }
    if (descending) slots.reverse();
    // A lone high SP number can otherwise fill the whole first screen with blanks.
    if (isX && kind === '特別卡') slots.sort((a,b) => Number(!!a.vacancy) - Number(!!b.vacancy));
    // Detail navigation skips reserved slots, including when sorting backwards.
    results = slots.filter(slot => slot.group);

    const count = results.reduce((sum, result) => sum + result.group.length, 0);
    const summary = $('#summary');
    summary.textContent = results.length + ' 款  ·  ' + count + ' 張實卡';
    if (!onlyOwned && vacancies) {
      const gaps = document.createElement('span');
      gaps.textContent = vacancies + ' 個空位';
      summary.append(gaps);
    }
    owned.setAttribute('aria-pressed', onlyOwned);
    syncPrefixes();
    $('#clear').hidden = !query.value;
    for (const button of kinds) button.setAttribute('aria-pressed', button.dataset.kind === kind);
    sort.setAttribute('aria-pressed', descending);
    sort.title = communityView ? (descending ? '最新收錄優先' : '最早收錄優先') :
      (descending ? '按卡號由小至大排列' : '按卡號由大至小排列');
    empty.hidden = true;
    $('.to-top').hidden = slots.length === 0;

    const fragment = document.createDocumentFragment();
    const template = $('#entry').content.firstElementChild;
    const blank = $('#vacancy').content.firstElementChild;
    const icons = {角色: 'person', 技能: 'bolt', 絕技: 'bolt', 物品: 'item', 道具: 'item', 特別卡: 'special'};
    let index = 0;
    for (const slot of slots) {
      const {group, first, vacancy} = slot;
      if (vacancy) {
        const node = blank.cloneNode(true);
        node.querySelector('.id').textContent = vacancy.id;
        node.querySelector('use').setAttribute('href', '#' + (icons[vacancy.kind] || 'all'));
        node.href = inbox.href + '&card=' + encodeURIComponent(vacancy.id);
        node.title = '補上' + vacancy.kind + '卡圖 ' + vacancy.id;
        node.setAttribute('aria-label', node.title);
        fragment.append(node);
        continue;
      }
      const button = template.cloneNode(true);
      button.querySelector('strong').textContent = first.name;
      if (isX && first.kind === '特別卡') button.classList.add('special-card');
      metadata(button, first);
      const count = button.querySelector('.count');
      count.hidden = group.length < 2;
      count.querySelector('span').textContent = group.length + ' 張';
      setImage(button.querySelector('img'), {...first,image: 'thumbs/' + first.source + '.webp'});
      const position = index++;
      slot.button = button;
      updateBadge(slot);
      button.addEventListener('click', () => showCard(position));
      fragment.append(button);
    }
    grid.replaceChildren(fragment);
    if (!slots.length && vacancies) {
      showEmpty('暫未收錄實卡', '這個卡號已預留空位。', '顯示預留空位', () => {
        setOnlyOwned(false);
      });
    } else if (!slots.length) {
      showEmpty('找不到相符的卡牌', '請試試其他卡號、名稱或種類。', '清除搜尋及篩選', () => {
        kind = '';
        prefix = '';
        query.value = '';
        render();
        query.focus();
      });
    }
    // A sticky filter can be used far down the page. Start at the first result.
    const top = $('.banner').getBoundingClientRect().bottom;
    if (top < 0) window.scrollBy(0, top);
  }

  for (const button of kinds) {
    button.addEventListener('click', () => {
      kind = button.dataset.kind;
      if (!kind || (prefix && !byPrefix.get(prefix).has(kind))) prefix = '';
      render();
    });
  }
  query.addEventListener('input', render);
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) query.blur();
  });
  $('#clear').addEventListener('click', () => {
    query.value = '';
    render();
    query.focus();
  });
  sort.addEventListener('click', () => {
    descending = !descending;
    render();
  });
  owned.addEventListener('click', () => {
    setOnlyOwned(!onlyOwned);
  });

  function showCard(index) {
    resetZoom();
    current = (index + results.length) % results.length;
    const { group, first } = results[current];
    $('#position').textContent = (current + 1) + ' / ' + results.length;
    $('#prev').disabled = $('#next').disabled = results.length === 1;
    scans.replaceChildren();
    if (first.printedId) {
      const printed = document.createElement('span');
      printed.textContent = '原印卡號　' + first.printedId;
      scans.append(printed);
    }
    if (group.length === 1) {
      scans.append('掃描編號　' + first.source);
    } else {
      const label = document.createElement('span');
      label.textContent = '實卡掃描（' + group.length + ' 張）';
      scans.append(label);
      for (const card of group) {
        const button = document.createElement('button');
        button.textContent = card.source;
        button.classList.toggle('fresh', isNew(card));
        button.addEventListener('click', () => showScan(card));
        scans.append(button);
      }
    }
    showScan(first);
    if (!viewer.open) viewer.showModal();
    $('.content').scrollTop = $('.info').scrollTop = 0;
  }

  function showScan(card) {
    displayed = card;
    for (const button of scans.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', button.textContent === card.source);
    }
    zoom.disabled = true;
    photo.alt = card.id + ' ' + card.name + '，掃描編號 ' + card.source;
    setImage(photo, card);
    $('#credit').hidden = !card.contributor;
    $('#credit').textContent = card.contributor ? '卡圖貢獻者【' + card.contributor + '】' : '';
    metadata($('.details'), card);
    $('#name').textContent = card.name;
    $('.costs').hidden = isX || card.cost == null;
    $('#cost').textContent = card.cost ?? '';
    $('#need').textContent = card.e == null ? '' : elements[card.e] + ' × ' + card.need;
    $('#stats').hidden = isX || card.kind !== '角色';
    $('#directions').hidden = !isX || card.kind === '道具' || card.atk == null;
    $('#vitals').hidden = !isX || card.kind !== '角色';
    if (isX) {
      $('#xPower').textContent = card.atk ?? '—';
      $('#xHit').textContent = card.hit || '無';
      $('#xGuard').textContent = card.guard || '無';
      $('#xDef').textContent = card.def ?? '—';
      $('#xHp').textContent = card.hp ?? '—';
    }
    for (const stat of ['atk', 'def', 'move']) $('#' + stat).textContent = card[stat] ?? '';
    $('#text').textContent = card.text;
    const note = $('#scanNote');
    note.hidden = !(isX && card.source === '28-05' && card.id === '待確認');
    $('#items').hidden = !card.items?.length;
    $('#items ul').replaceChildren(...(card.items || []).map(name => {
      const li = document.createElement('li');
      li.textContent = name;
      return li;
    }));
  }

  photo.addEventListener('load', () => {
    zoom.disabled = false;
    if (!viewer.open || !displayed || !isNew(displayed)) return;
    for (const source of seenScans()) seen.add(source);
    seen.add(displayed.source);
    try { localStorage.setItem(readKey, JSON.stringify([...seen])); } catch {}
    updateCount();
    updateBadge(results[current]);
    scans.querySelector('[aria-pressed="true"]')?.classList.remove('fresh');
  });
  function refreshReadState() {
    for (const source of seenScans()) seen.add(source);
    updateCount();
    results.forEach(updateBadge);
  }
  window.addEventListener('pageshow', event => { if (event.persisted) refreshReadState(); });
  window.addEventListener('storage', event => { if (event.key === readKey) refreshReadState(); });
  $('#prev').addEventListener('click', () => showCard(current - 1));
  $('#next').addEventListener('click', () => showCard(current + 1));
  $('#dismiss').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (results.length === 1) return;
    event.preventDefault();
    showCard(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  viewer.addEventListener('cancel', event => {
    if (isZoomed()) {
      event.preventDefault();
      resetZoom();
    }
  });
  viewer.addEventListener('close', () => {
    resetZoom();
    const button = results[current]?.button;
    if (!button) return;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'nearest' });
  });

  // Use the original image for both views. Keep the chosen point centred
  // when moving from the fitted scan into a scrollable full-screen close-up.
  const isZoomed = () => viewer.classList.contains('zoomed');
  function sizeZoom(x, y) {
    const width = photo.naturalWidth;
    const height = photo.naturalHeight;
    const fit = Math.min(stage.clientWidth / width, stage.clientHeight / height);
    const scale = Math.max(2.75 * fit, Math.min(1, 4 * fit));
    photo.style.width = width * scale + 'px';
    stage.scrollLeft = photo.offsetWidth * x - stage.clientWidth / 2;
    stage.scrollTop = photo.offsetHeight * y - stage.clientHeight / 2;
  }

  function toggleZoom(x, y) {
    if (isZoomed()) return resetZoom();
    if (zoom.disabled) return;
    viewer.classList.add('zoomed');
    zoom.querySelector('use').setAttribute('href', '#zoom-out');
    zoom.querySelector('span').textContent = '還原';
    sizeZoom(x, y);
  }

  function resetZoom() {
    if (!isZoomed()) return;
    viewer.classList.remove('zoomed');
    zoom.querySelector('use').setAttribute('href', '#zoom-in');
    zoom.querySelector('span').textContent = '放大卡圖';
    photo.style.removeProperty('width');
    stage.scrollTop = stage.scrollLeft = 0;
  }

  zoom.addEventListener('click', () => toggleZoom(.5, .5));
  window.addEventListener('resize', () => {
    if (isZoomed()) sizeZoom(.5, .5);
  });

  // Touch devices pan natively. Also allow mouse users to drag the scan.
  let drag;
  let moved = false;
  photo.addEventListener('pointerdown', event => {
    moved = false;
    if (!isZoomed() || event.pointerType !== 'mouse' || event.button !== 0) return;
    photo.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
  });
  photo.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    stage.scrollLeft = drag.left + dx;
    stage.scrollTop = drag.top + dy;
  });
  photo.addEventListener('lostpointercapture', () => { drag = null; });
  photo.addEventListener('click', event => {
    if (moved) return;
    const rect = photo.getBoundingClientRect();
    toggleZoom((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  });

  $('.tools').hidden = false;
  query.value = params.get('q') || '';
  render();
  // A direct link can select a specific physical copy.
  const source = params.get('source');
  if (source) {
    const index = results.findIndex(({group}) => group.some(c => c.source === source));
    if (index >= 0) {
      showCard(index);
      showScan(results[index].group.find(c => c.source === source));
    }
  }
})();
