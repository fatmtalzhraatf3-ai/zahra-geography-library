/* مكتبة الزهراء الجغرافية — منطق البحث والتصفية والمساعد البحثي */
(function () {
  'use strict';

  const DATA = window.ZAHRA_DATA || { meta: {}, records: [] };
  const RECORDS = DATA.records || [];
  const META = DATA.meta || {};

  /* ---------- أدوات ---------- */
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))
      .replace(/[ـ]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(n) { return String(n); }

  /* فهرس بحث مسبق */
  const SEARCH_INDEX = RECORDS.map(r => norm(
    [r.title, r.title_en, r.author, r.abstract, r.sub, r.inst, r.branch, r.type].join(' ')
  ));

  /* ---------- الحالة ---------- */
  const state = { q: '', branch: '', type: '', decade: '', inst: '', sort: 'new' };

  const $ = sel => document.querySelector(sel);
  const el = {
    q: $('#q'), clearQ: $('#clear-q'), list: $('#list'), count: $('#count'),
    empty: $('#empty'), chips: $('#branch-chips'),
    fType: $('#f-type'), fDecade: $('#f-decade'), fInst: $('#f-inst'), fSort: $('#f-sort'),
    reset: $('#reset'), emptyReset: $('#empty-reset'),
    statTotal: $('#stat-total'), statBranches: $('#stat-branches'),
    spec: $('#specialty'), branchPick: $('#branch-pick'),
    form: $('#assistant-form'), out: $('#assistant-out')
  };

  /* ---------- تعبئة المرشحات ---------- */
  function countBy(key) {
    const m = new Map();
    RECORDS.forEach(r => { const k = r[key] || 'غير محدد'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }

  function fillSelect(sel, entries, allLabel) {
    sel.innerHTML = `<option value="">${esc(allLabel)}</option>` +
      entries.map(([k, n]) => `<option value="${esc(k)}">${esc(k)} (${num(n)})</option>`).join('');
  }

  const typeEntries = countBy('type');
  const instEntries = countBy('inst');
  const decades = [...new Set(RECORDS.map(r => r.decade).filter(Boolean))].sort((a, b) => b - a);

  fillSelect(el.fType, typeEntries, 'كل الأنواع');
  fillSelect(el.fInst, instEntries, 'كل الجهات');
  el.fDecade.innerHTML = '<option value="">كل العقود</option>' +
    decades.map(d => `<option value="${d}">${d}–${d + 9}</option>`).join('') +
    (RECORDS.some(r => !r.decade) ? '<option value="none">غير محدد</option>' : '');

  /* شرائح الفروع */
  const branchEntries = countBy('branch');
  el.chips.innerHTML = `<button class="chip" data-branch="" aria-pressed="true">كل الفروع <span class="n">${num(RECORDS.length)}</span></button>` +
    branchEntries.map(([b, n]) =>
      `<button class="chip" data-branch="${esc(b)}" aria-pressed="false">${esc(b)} <span class="n">${num(n)}</span></button>`
    ).join('');

  el.statTotal.textContent = num(RECORDS.length);
  el.statBranches.textContent = num(branchEntries.filter(([b]) => b !== 'مناهج البحث الجغرافي').length);

  /* قائمة فروع المساعد */
  el.branchPick.innerHTML = '<option value="">أو اختر فرعًا</option>' +
    branchEntries.map(([b]) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');

  /* ---------- التصفية ---------- */
  function matches(r, i, tokens) {
    if (state.branch && r.branch !== state.branch) return false;
    if (state.type && r.type !== state.type) return false;
    if (state.inst && r.inst !== state.inst) return false;
    if (state.decade) {
      if (state.decade === 'none') { if (r.decade) return false; }
      else if (String(r.decade) !== state.decade) return false;
    }
    if (tokens.length) {
      const hay = SEARCH_INDEX[i];
      for (const t of tokens) if (!hay.includes(t)) return false;
    }
    return true;
  }

  function currentTokens() {
    return norm(state.q).split(' ').filter(Boolean);
  }

  function sortRecords(arr) {
    const s = state.sort;
    if (s === 'az') return arr.slice().sort((a, b) => a.title.localeCompare(b.title, 'ar'));
    if (s === 'old') return arr.slice().sort((a, b) => (a.year || 0) - (b.year || 0));
    return arr.slice().sort((a, b) => (b.year || 0) - (a.year || 0));
  }

  /* ---------- العرض ---------- */
  const TYPE_CLASS = t => t === 'كتاب' ? 'type book' : (t === 'بحث دولي' ? 'type intl' : 'type');

  function card(r) {
    const subs = String(r.sub || '').split('|').map(x => x.trim()).filter(Boolean).slice(0, 4);
    const subsHtml = (!r.abstract && subs.length)
      ? `<p class="subs">${subs.map(x => `<span class="tag subj">${esc(x)}</span>`).join('')}</p>` : '';
    const abs = r.abstract ? `<p class="abst clamp" data-abs>${esc(r.abstract)}</p>` : subsHtml;
    const alt = r.title_en ? `<p class="title-en" lang="en">${esc(r.title_en)}</p>` : '';
    const noAr = /[\u0600-\u06FF]/.test(r.title) ? '' : '<span class="tag src">العنوان الأصلي بالإنجليزية</span>';
    const author = r.author ? esc(r.author) : 'مؤلف غير مذكور';
    const year = r.year ? esc(r.year) : 'دون سنة';
    const more = r.abstract && r.abstract.length > 160
      ? '<button class="more" type="button" data-more>المزيد</button>' : '';
    return `<article class="card">
      <h3><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></h3>
      ${alt}
      <div class="meta">
        <span>${author}</span><span class="dot"></span><span>${year}</span>
        <span class="tag ${TYPE_CLASS(r.type)}">${esc(r.type)}</span>
        <span class="tag">${esc(r.branch)}</span>
        ${noAr}
      </div>
      ${abs}
      ${more}
      <div class="card-foot">
        <span class="inst">${esc(r.inst || '')}</span>
        <a class="link" href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.link || '')}">إلى المصدر <span aria-hidden="true">↗</span></a>
      </div>
    </article>`;
  }

  let visible = [];

  function render() {
    const tokens = currentTokens();
    visible = sortRecords(RECORDS.filter((r, i) => matches(r, i, tokens)));
    el.list.innerHTML = visible.map(card).join('');
    const total = RECORDS.length;
    el.count.textContent = visible.length === 0
      ? 'لا نتائج مطابقة'
      : (visible.length === total
        ? `${num(total)} عمل في الفهرس`
        : `${num(visible.length)} من ${num(total)} عمل`);
    el.empty.hidden = visible.length !== 0;
    el.clearQ.hidden = !state.q;
    syncHash();
  }

  /* ---------- التفاعل ---------- */
  let t = null;
  el.q.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = el.q.value; render(); }, 120);
  });
  el.clearQ.addEventListener('click', () => { el.q.value = ''; state.q = ''; render(); el.q.focus(); });

  el.chips.addEventListener('click', e => {
    const b = e.target.closest('[data-branch]');
    if (!b) return;
    state.branch = b.dataset.branch;
    [...el.chips.querySelectorAll('.chip')].forEach(c =>
      c.setAttribute('aria-pressed', String(c.dataset.branch === state.branch)));
    render();
  });

  el.fType.addEventListener('change', () => { state.type = el.fType.value; render(); });
  el.fDecade.addEventListener('change', () => { state.decade = el.fDecade.value; render(); });
  el.fInst.addEventListener('change', () => { state.inst = el.fInst.value; render(); });
  el.fSort.addEventListener('change', () => { state.sort = el.fSort.value; render(); });

  function resetAll() {
    state.q = ''; state.branch = ''; state.type = ''; state.decade = ''; state.inst = ''; state.sort = 'new';
    el.q.value = ''; el.fType.value = ''; el.fDecade.value = ''; el.fInst.value = ''; el.fSort.value = 'new';
    [...el.chips.querySelectorAll('.chip')].forEach(c =>
      c.setAttribute('aria-pressed', String(c.dataset.branch === '')));
    render();
  }
  el.reset.addEventListener('click', resetAll);
  el.emptyReset.addEventListener('click', resetAll);

  el.list.addEventListener('click', e => {
    const m = e.target.closest('[data-more]');
    if (!m) return;
    const p = m.previousElementSibling;
    const open = p.classList.toggle('clamp') === false;
    m.textContent = open ? 'أقل' : 'المزيد';
  });

  /* ---------- حالة الرابط ---------- */
  function syncHash() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.branch) p.set('br', state.branch);
    if (state.type) p.set('ty', state.type);
    if (state.decade) p.set('d', state.decade);
    if (state.inst) p.set('in', state.inst);
    if (state.sort !== 'new') p.set('s', state.sort);
    const h = p.toString();
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }
  function readHash() {
    if (!location.hash) return;
    const p = new URLSearchParams(location.hash.slice(1));
    state.q = p.get('q') || '';
    state.branch = p.get('br') || '';
    state.type = p.get('ty') || '';
    state.decade = p.get('d') || '';
    state.inst = p.get('in') || '';
    state.sort = p.get('s') || 'new';
    el.q.value = state.q; el.fType.value = state.type; el.fDecade.value = state.decade;
    el.fInst.value = state.inst; el.fSort.value = state.sort;
    [...el.chips.querySelectorAll('.chip')].forEach(c =>
      c.setAttribute('aria-pressed', String(c.dataset.branch === state.branch)));
  }

  /* ---------- المساعد البحثي ---------- */
  const IDEAS = {
    'جغرافيا طبيعية': {
      ideas: [
        'خريطة تفصيلية لأنواع التربة في وادي النيل، ومقارنتها بالتوزيع الزراعي الحالي.',
        'أثر تغيّر الغطاء النباتي على الجريان السطحي في أحواض الصحراء الشرقية.',
        'تقييم تمثيل المحميات الطبيعية بمنهج مكاني: المسافات والتغطية والأنواع.',
        'حصر الموارد المائية غير التقليدية على مستوى المراكز الإدارية.'
      ],
      kw: ['التربة', 'الغطاء النباتي', 'الموارد المائية', 'المحميات الطبيعية', 'الأحواض المائية', 'التصحر']
    },
    'جغرافيا بشرية': {
      ideas: [
        'توزيع الخدمات التعليمية وعلاقته بالكثافة السكانية في مركز ريفي.',
        'الهوية المكانية في الأحياء الجديدة: كيف يبني السكان انتماءهم إلى المكان.',
        'أثر التحول الرقمي على أنماط العمل والتنقل في المدن المتوسطة.',
        'الفجوة بين الجنسين في الوصول إلى الخدمات داخل المحافظة.'
      ],
      kw: ['الخدمات', 'التنمية البشرية', 'الهوية المكانية', 'التوزيع الجغرافي', 'أنماط الحياة']
    },
    'جغرافيا اقتصادية': {
      ideas: [
        'تحليل مكاني لسلاسل القيمة الزراعية من الحقل إلى السوق.',
        'أثر المناطق الصناعية على هيكل العمالة في المراكز المجاورة.',
        'اقتصاديات النقل والتجارة الداخلية في محافظة ساحلية.',
        'الخريطة الصناعية وأثرها على استهلاك الطاقة في المحافظة.'
      ],
      kw: ['الصناعة', 'الزراعة', 'العمالة', 'سلاسل القيمة', 'التجارة الداخلية', 'الطاقة']
    },
    'مناخ': {
      ideas: [
        'اتجاهات الحرارة والأمطار في الدلتا خلال أربعة عقود ببيانات إعادة التحليل.',
        'جزيرة الحرارة الحضرية في القاهرة وعلاقتها بالغطاء الأخضر وكثافة البناء.',
        'التطرف المناخي ومخاطره على البنية التحتية في المدن الساحلية.',
        'تغيّر المناخ وإنتاجية المحاصيل الاستراتيجية: خريطة القابلية.'
      ],
      kw: ['جزيرة الحرارة', 'الأمطار', 'التطرف المناخي', 'إعادة التحليل', 'التغير المناخي', 'الجفاف']
    },
    'جيومورفولوجيا': {
      ideas: [
        'تطور السواحل والدلتا بمقارنة صور فضائية على أربعة عقود.',
        'الكثبان الريحية في الصحراء الغربية: الخصائص ومعدلات الزحف.',
        'الأودية الجافة وأنماط التصريف في الصحراء الشرقية.',
        'مخاطر التعرية الساحلية على المنشآت والطرق.'
      ],
      kw: ['السواحل', 'التعرية', 'الكثبان', 'الأودية', 'التصريف', 'الدلتا']
    },
    'جغرافيا سكان': {
      ideas: [
        'التركيب السكاني وتغيّراته في المحافظات الحدودية.',
        'الهجرة الداخلية إلى المدن الجديدة: من ينتقل، ولماذا، وإلى أين.',
        'الخصوبة والوفيات على مستوى المراكز الإدارية.',
        'الشيخوخة السكانية والطلب المستقبلي على الخدمات.'
      ],
      kw: ['الهجرة الداخلية', 'الخصوبة', 'التركيب السكاني', 'الشيخوخة', 'التوزيع السكاني', 'المدن الجديدة']
    },
    'جغرافيا حضرية': {
      ideas: [
        'التمدد العمراني على الأراضي الزراعية: قياس الحجم وتفسير العوامل.',
        'الأحياء غير المخططة: تحليل مكاني للخدمات والبنية التحتية.',
        'أنماط استخدام الأرض في مدينة متوسطة ومقارنتها بالمدن الكبرى.',
        'الإسكان الجديد وأثره على أنماط التنقل اليومي.'
      ],
      kw: ['التمدد العمراني', 'العشوائيات', 'استخدام الأرض', 'الإسكان', 'التحضر', 'المدينة']
    },
    'جغرافيا سياسية': {
      ideas: [
        'الحدود والموارد: قراءة جغرافية سياسية في ملف المياه.',
        'الجغرافيا الانتخابية وتمثيل الأقاليم في المجالس المحلية.',
        'الجيوبوليتيكا الإقليمية للقرن الأفريقي ومصالح مصر.',
        'الأقليات والتمثيل المكاني داخل الدولة.'
      ],
      kw: ['الحدود', 'المياه', 'الانتخابات', 'الجيوبوليتيكا', 'الأقاليم', 'السيادة']
    },
    'جغرافيا طبية': {
      ideas: [
        'إمكانية الوصول إلى المستشفيات العامة: قياس زمن الوصول من كل مركز.',
        'الأمراض المتوطنة وتوزيعها المكاني داخل المحافظة.',
        'العدالة في توزيع الأطباء وأسرّة المستشفيات بين المحافظات.',
        'الصحة الحضرية وتلوث الهواء في الأحياء الصناعية.'
      ],
      kw: ['إمكانية الوصول', 'الخدمات الصحية', 'الأمراض المتوطنة', 'العدالة الصحية', 'المستشفيات', 'تلوث الهواء']
    },
    'خرائط ونظم المعلومات الجغرافية': {
      ideas: [
        'بناء أطلس رقمي تفاعلي لمحافظة واحدة بطبقات متعددة.',
        'تقييم دقة الخرائط التاريخية مقابل البيانات الحديثة.',
        'دمج صور الأقمار والبيانات المفتوحة في قاعدة مكانية واحدة.',
        'دليل عملي لتصميم الخرائط يخدم الباحثين المبتدئين.'
      ],
      kw: ['الخرائط', 'الأطلس', 'نظم المعلومات الجغرافية', 'الاستشعار عن بعد', 'التحليل المكاني', 'قواعد البيانات المكانية']
    },
    'جغرافيا ريفية': {
      ideas: [
        'تحولات الريف المصري: الأرض والعمل والخدمات في ثلاثة عقود.',
        'العلاقة بين المدينة والريف على الهامش الحضري.',
        'الهجرة الريفية والتحويلات المالية وأثرها على القرية.',
        'كفاءة توزيع الخدمات في القرى الصغيرة.'
      ],
      kw: ['الريف', 'الهامش الحضري', 'الهجرة الريفية', 'الخدمات الريفية', 'الأرض الزراعية', 'القرية']
    },
    'جغرافيا النقل': {
      ideas: [
        'شبكة الطرق والتنمية في المراكز الطرفية.',
        'النقل العام في المدن المتوسطة: التغطية والطلب.',
        'الموانئ والمناطق اللوجستية وأثرها على الإقليم.',
        'حوادث الطرق: تحليل مكاني للنقاط الساخنة.'
      ],
      kw: ['النقل', 'الطرق', 'النقل العام', 'الموانئ', 'اللوجستيات', 'حوادث الطرق']
    },
    'جغرافيا السياحة': {
      ideas: [
        'السياحة الثقافية وأثرها على نسيج المدينة التاريخية.',
        'السياحة الساحلية والضغط على الموارد والبنية.',
        'مسارات سياحية مقترحة بمنهج مكاني.',
        'أثر السياحة على العمالة المحلية في المراكز المجاورة.'
      ],
      kw: ['السياحة', 'السياحة الثقافية', 'السياحة الساحلية', 'المسارات السياحية', 'العمالة', 'المواقع الأثرية']
    },
    'جغرافيا إقليمية': {
      ideas: [
        'دراسة إقليمية مقارنة بين محافظتين في الموارد والسكان.',
        'الجغرافيا الإقليمية للعالم العربي: الموارد والسكان والحدود.',
        'أقاليم مصر الاقتصادية: حدود ومؤشرات.',
        'قراءة نقدية في كتب الجغرافيا الإقليمية العربية.'
      ],
      kw: ['الإقليم', 'الجغرافيا الإقليمية', 'مصر', 'العالم العربي', 'أفريقيا', 'الموارد']
    },
    'مناهج البحث الجغرافي': {
      ideas: [
        'مقارنة مناهج البحث في الرسائل الجغرافية المصرية.',
        'كيف تُصاغ مشكلة بحث جغرافية قابلة للقياس؟',
        'استخدام البيانات المفتوحة في البحث الجغرافي.',
        'أخلاقيات البحث الميداني وتوثيق المصادر.'
      ],
      kw: ['مناهج البحث', 'خطة البحث', 'الفروض', 'البيانات المفتوحة', 'البحث الميداني', 'التوثيق']
    }
  };

  const MATCHERS = [
    [/حضر|مدن|مدين|عمران|تحضر|اسكان/, 'جغرافيا حضرية'],
    [/ريف|قري|قريه/, 'جغرافيا ريفية'],
    [/سكان|هجره|خصوبه|وفيات|سكاني/, 'جغرافيا سكان'],
    [/مناخ|حراره|امطار|جفاف|طقس/, 'مناخ'],
    [/جيومورف|سواحل|ساحل|كثبان|اوديه|وادي|تعرية|تعرية|دلتا/, 'جيومورفولوجيا'],
    [/مياه|تربه|نبات|بيئ|محميات|تصحر|موارد طبيعيه|هيدرولوج/, 'جغرافيا طبيعية'],
    [/صناع|زراع|اقتصاد|تجاره|طاقه|انتاج|عماله/, 'جغرافيا اقتصادية'],
    [/سياس|حدود|جيوبوليت|انتخاب/, 'جغرافيا سياسية'],
    [/طب|صحي|صحه|مرض|مستشفي|وبائي/, 'جغرافيا طبية'],
    [/خرائط|خريطه|نظم معلومات|gis|استشعار|اطلس|كارتوجراف|مساحه/, 'خرائط ونظم المعلومات الجغرافية'],
    [/نقل|طرق|مواصلات|ميناء|موانئ|مرور/, 'جغرافيا النقل'],
    [/سياح/, 'جغرافيا السياحة'],
    [/اقليم|أقاليم|جغرافيا اقليميه/, 'جغرافيا إقليمية'],
    [/مناهج|خطه بحث|منهج|طريقة بحث/, 'مناهج البحث الجغرافي'],
    [/بشر|خدمات|تنميه|مجتمع/, 'جغرافيا بشرية']
  ];

  function detectBranch(text) {
    const n = norm(text);
    if (!n) return '';
    const names = Object.keys(IDEAS);
    const exact = names.find(b => norm(b) === n);
    if (exact) return exact;
    const partial = names.find(b => n.includes(norm(b)) || norm(b).includes(n));
    if (partial) return partial;
    for (const [re, br] of MATCHERS) if (re.test(n)) return br;
    return '';
  }

  function readingPath(branch) {
    const inB = RECORDS.filter(r => r.branch === branch)
      .sort((a, b) => (b.year || 0) - (a.year || 0));
    const order = ['كتاب', 'رسالة دكتوراه', 'رسالة ماجستير', 'خطة بحث ودليل', 'بحث دولي', 'بحث محلي'];
    const picked = [];
    for (const ty of order) {
      const c = inB.find(r => r.type === ty);
      if (c) picked.push(c);
      if (picked.length >= 5) break;
    }
    for (const r of inB) { if (picked.length >= 5) break; if (!picked.includes(r)) picked.push(r); }
    return picked;
  }

  function showAssistant(branch, rawText) {
    const pack = IDEAS[branch];
    if (!pack) {
      el.out.innerHTML = `<p class="assistant-hint">لم أجد فرعًا مطابقًا لـ«${esc(rawText)}». جرّب أحد الفروع، أو اكتب كلمة أقرب مثل: مناخ، مدن، سكان، سواحل، خرائط.</p>
        <div class="kw">${branchEntries.map(([b]) => `<button type="button" data-br="${esc(b)}">${esc(b)}</button>`).join('')}</div>`;
      el.out.querySelectorAll('[data-br]').forEach(btn => btn.addEventListener('click', () => {
        el.branchPick.value = btn.dataset.br; el.spec.value = btn.dataset.br;
        showAssistant(btn.dataset.br, btn.dataset.br);
      }));
      return;
    }
    const path = readingPath(branch);
    const total = RECORDS.filter(r => r.branch === branch).length;
    el.out.innerHTML = `
      <h3>زوايا بحثية في ${esc(branch)}</h3>
      <ul class="ideas">${pack.ideas.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <h3>كلمات مفتاحية للبحث</h3>
      <div class="kw">${pack.kw.map(k => `<button type="button" data-kw="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <h3>مسار قراءة مقترح <span class="muted" style="font-weight:400;font-size:12.5px">(${num(total)} عملًا في هذا الفرع)</span></h3>
      <ol class="path">${path.map((r, i) => `
        <li><span class="rank">${i + 1}</span>
          <span><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a>
          <span class="pmeta">${esc(r.type)} · ${esc(r.year || 'دون سنة')} · ${esc(r.author || 'مؤلف غير مذكور')}</span></span>
        </li>`).join('')}</ol>
      <p class="assistant-hint" style="margin-top:12px">المسار مختار من سجلات هذا الفرع في الفهرس: كتاب، ثم أطروحة دكتوراه، ثم ماجستير، ثم دليل أو بحث.</p>`;

    el.out.querySelectorAll('[data-kw]').forEach(btn => btn.addEventListener('click', () => {
      el.q.value = btn.dataset.kw; state.q = btn.dataset.kw;
      render();
      document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  }

  el.form.addEventListener('submit', e => {
    e.preventDefault();
    const typed = el.spec.value.trim();
    const picked = el.branchPick.value;
    const branch = picked || detectBranch(typed);
    showAssistant(branch, typed);
    if (branch && !picked) el.branchPick.value = branch;
  });

  el.branchPick.addEventListener('change', () => {
    if (el.branchPick.value) { el.spec.value = el.branchPick.value; showAssistant(el.branchPick.value, el.branchPick.value); }
  });

  /* ---------- الإقلاع ---------- */
  readHash();
  render();
  const bd = document.getElementById('build-date');
  if (bd && META.built) bd.textContent = META.built;
})();
