/* ==========================================================================
   deck.js — 可编辑 HTML 幻灯片运行时
   · 等比缩放到视口（画布固定 1600×900）
   · 自动收缩适配：内容超高时整体缩小，避免溢出裁切
   · 键盘/滚轮翻页、缩略图总览、编辑模式、另存为 HTML、打印为 PDF
   ========================================================================== */
(function () {
  'use strict';

  var deck = document.getElementById('deck');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var counter = document.getElementById('counter');
  var overview = document.getElementById('overview');
  var ovGrid = document.getElementById('ov-grid');
  var current = 0;
  var editing = false;
  var stageScale = 1;

  /* ---------------- 缩放：整块画布适配视口 ---------------- */
  function scaleStage() {
    var k = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    stageScale = k;
    deck.style.transform = 'scale(' + k + ')';
  }
  window.addEventListener('resize', scaleStage);

  /* ---------------- 自适应：先按设计放大填满，真实溢出再回收 ---------------- */
  var MIN_Z = 0.78;     // 最多缩到 78%
  var BASE_ZOOM = 1.0; // 设计基准放大系数（对齐原 PPT 的版面密度）
  function applyZ(wrap, z) {
    wrap.style.width = 'calc(100% / ' + z + ')';
    wrap.style.transform = 'scale(' + z + ')';
    return wrap.scrollHeight;
  }
  function fitSlide(slide) {
    var wrap = slide.querySelector('.body-wrap');
    if (!wrap) return 1;
    var avail = wrap.clientHeight;
    var limit = avail - 3;
    var z = parseFloat(slide.getAttribute('data-zoom') || BASE_ZOOM);
    wrap.style.transformOrigin = 'top left';
    var h = applyZ(wrap, z);
    if (h > limit) {
      // 判断是"弹性拉伸"（缩小后高度不变）还是"真溢出"（缩小后高度下降）
      var hProbe = applyZ(wrap, z * 0.9);
      if (hProbe < h - 2) {
        z = Math.max(MIN_Z, z * limit / h);
        for (var i = 0; i < 8; i++) {
          var hh = applyZ(wrap, z);
          if (hh <= limit) break;
          z = Math.max(MIN_Z, z * limit / hh);
        }
      }
      applyZ(wrap, z);
    }
    slide.setAttribute('data-fit', z.toFixed(3));
    return z;
  }

  /* ---------------- 翻页 ---------------- */
  function noOf(i) { return (slides[i] && slides[i].getAttribute('data-no')) || String(i + 1).padStart(2, '0'); }
  function show(i, push) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    slides[current].classList.remove('active');
    current = i;
    slides[current].classList.add('active');
    if (counter) counter.textContent = noOf(current) + ' / ' + slides.length;
    if (push !== false && history.replaceState) {
      history.replaceState(null, '', '#s' + noOf(current));
    }
  }
  function next() { show(current + 1); }
  function prev() { show(current - 1); }

  /* ---------------- 总览 ---------------- */
  function buildOverview() {
    ovGrid.innerHTML = '';
    slides.forEach(function (s, idx) {
      var item = document.createElement('div');
      item.className = 'ov-item';
      var frame = document.createElement('div');
      frame.className = 'ov-frame';
      frame.style.width = '360px';
      frame.style.height = '202px';
      var clone = s.cloneNode(true);
      clone.classList.add('active');
      clone.style.transform = 'scale(0.225)';
      clone.style.transformOrigin = 'top left';
      clone.style.display = 'block';
      clone.style.padding = '52px 76px 0';
      frame.appendChild(clone);
      var no = document.createElement('div');
      no.className = 'ov-no';
      no.textContent = String(idx + 1).padStart(2, '0');
      frame.appendChild(no);
      item.appendChild(frame);
      item.addEventListener('click', function () { toggleOverview(false); show(idx); });
      ovGrid.appendChild(item);
    });
  }
  function toggleOverview(on) {
    var willShow = typeof on === 'boolean' ? on : !overview.classList.contains('show');
    if (willShow && !ovGrid.children.length) buildOverview();
    overview.classList.toggle('show', willShow);
  }

  /* ---------------- 编辑模式 ---------------- */
  var BLOCK_TAGS = /^(div|p|section|article|header|footer|main|aside|nav|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|td|th|caption|h1|h2|h3|h4|h5|h6|figure|figcaption|blockquote|pre|hr|form|fieldset)$/i;
  function hasBlockChild(el) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      if (BLOCK_TAGS.test(kids[i].tagName)) return true;
    }
    return false;
  }
  function makeEditable(root, on) {
    var els = root.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = el.tagName.toLowerCase();
      if (tag === 'svg' || el.closest('svg')) {                   // 矢量图：<text> 走弹窗编辑
        if (tag === 'text') {
          if (on) el.classList.add('svg-editable');
          else el.classList.remove('svg-editable');
        }
        continue;
      }
      if (el.closest('#hud') || el.closest('#overview')) continue;
      if (tag === 'br' || tag === 'img' || tag === 'hr') continue;
      if (!el.textContent.trim()) continue;                      // 纯装饰块没有文字
      if (hasBlockChild(el)) continue;                           // 只给最内层的文字块
      if (el.parentElement && el.parentElement.isContentEditable) continue; // 不要嵌套
      if (on) el.setAttribute('contenteditable', 'true');
      else el.removeAttribute('contenteditable');
    }
  }
  /* SVG 里的 <text>（图表数字、轴标签）用弹窗改字；几何不重排，改数与柱长会不一致，需自行判断 */
  document.addEventListener('click', function (e) {
    if (!editing) return;
    var t = e.target;
    if (t && t.tagName && t.tagName.toLowerCase() === 'text' && t.closest('svg')) {
      e.preventDefault();
      e.stopPropagation();
      var cur = t.textContent;
      var nv = window.prompt('修改图表内文字（图表几何不会自动重排）：', cur);
      if (nv !== null && nv !== cur) { t.textContent = nv; setDirty(true); }
    }
  }, true);

  /* ---------------- 插入：文本框 / 卡片 / 标签 / 矩形 / 圆形 / 横线 ---------------- */
  var INS_DEF = {
    text:   { w: 340, h: 56,  cls: 'obj-text',   html: '双击可改这段文字' },
    card:   { w: 320, h: 120, cls: 'obj-card',   html: '<b>小标题</b><br>这里是卡片正文，可直接编辑。' },
    chip:   { w: 160, h: 44,  cls: 'obj-chip',   html: '标签文字' },
    rect:   { w: 200, h: 110, cls: 'obj-rect',   html: '' },
    circle: { w: 150, h: 150, cls: 'obj-circle', html: '' },
    line:   { w: 320, h: 3,   cls: 'obj-line',   html: '' }
  };
  function slideScale(slide) {
    return (stageScale || 1) * (parseFloat(slide.getAttribute('data-fit') || '1') || 1);
  }
  function makeHost(slide) { return slide.querySelector('.body-wrap') || slide; }
  function addTools(el) {
    var tools = document.createElement('span');
    tools.className = 'obj-tools';
    tools.setAttribute('contenteditable', 'false');
    tools.innerHTML = '<button class="obj-btn obj-color" title="换色">■</button>' +
                      '<button class="obj-btn obj-dup" title="复制">⧉</button>' +
                      '<button class="obj-btn obj-del" title="删除">✕</button>';
    el.appendChild(tools);
    var grip = document.createElement('span');
    grip.className = 'obj-resize';
    el.appendChild(grip);
  }
  function insertObject(kind) {
    var d = INS_DEF[kind];
    if (!d) return;
    var slide = slides[current];
    var host = makeHost(slide);
    var n = host.querySelectorAll('.obj').length;
    var el = document.createElement('div');
    el.className = 'obj ' + d.cls;
    el.setAttribute('data-obj', kind);
    el.style.left = (260 + (n % 5) * 46) + 'px';
    el.style.top = (190 + (n % 5) * 40) + 'px';
    el.style.zIndex = String(20 + n);
    el.style.width = d.w + 'px';
    el.style.height = d.h + 'px';
    el.innerHTML = d.html;
    if (d.html) el.setAttribute('contenteditable', 'true');
    addTools(el);
    host.appendChild(el);
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 2600);
    setDirty(true);
    toast('已插入' + ({ text: '文本框', card: '卡片', chip: '标签', rect: '矩形', circle: '圆形', line: '横线' }[kind]) + '：Shift+拖动可移动，右下角可缩放');
    return el;
  }
  function cycleColor(el) {
    var PRESETS = [
      { bg: 'transparent', fg: '#111111', bd: 'transparent' },
      { bg: '#EAF2FF', fg: '#111111', bd: '#D8DEE8' },
      { bg: '#003F8F', fg: '#FFFFFF', bd: '#003F8F' },
      { bg: '#0B5CAD', fg: '#FFFFFF', bd: '#0B5CAD' },
      { bg: '#B5121B', fg: '#FFFFFF', bd: '#B5121B' }
    ];
    var i = (parseInt(el.getAttribute('data-ci') || '-1', 10) + 1) % PRESETS.length;
    el.setAttribute('data-ci', String(i));
    var p = PRESETS[i];
    el.style.background = p.bg;
    el.style.color = p.fg;
    el.style.borderColor = p.bd;
    if (p.bd === 'transparent') el.style.borderStyle = 'solid', el.style.borderWidth = '0';
    else { el.style.borderStyle = 'solid'; el.style.borderWidth = '1px'; }
    setDirty(true);
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('obj-del')) {
      var o = t.closest('.obj'); if (o) { o.remove(); setDirty(true); }
      e.stopPropagation(); return;
    }
    if (t.classList && t.classList.contains('obj-dup')) {
      var src = t.closest('.obj');
      if (src) {
        var c = src.cloneNode(true);
        c.style.left = (parseFloat(src.style.left || '0') + 26) + 'px';
        c.style.top = (parseFloat(src.style.top || '0') + 26) + 'px';
        src.parentNode.appendChild(c);
        setDirty(true);
      }
      e.stopPropagation(); return;
    }
    if (t.classList && t.classList.contains('obj-color')) {
      var oc = t.closest('.obj'); if (oc) cycleColor(oc);
      e.stopPropagation(); return;
    }
  }, true);

  /* ---------------- 浮动对象（插入的图/框/圆/线）：免 Shift 拖动 + 右下角缩放 ---------------- */
  document.addEventListener('pointerdown', function (e) {
    if (!editing) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('.obj-tools')) return;              // 工具按钮自己处理
    var grip = t.closest('.obj-resize');
    var box = grip ? grip.closest('.obj') : (t.closest('.obj') || null);
    if (!box) return;
    var slide = box.closest('.slide');
    var sc = (stageScale || 1) * (parseFloat((slide && slide.getAttribute('data-fit')) || '1') || 1) || 1;
    e.preventDefault(); e.stopPropagation();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    selectBlock(box);
    var sx = e.clientX, sy = e.clientY;
    box.style.zIndex = '40';
    if (grip) {
      var w0 = box.offsetWidth, h0 = box.offsetHeight;
      var ratio = parseFloat(box.getAttribute('data-ratio') || '0');
      function mvR(ev) {
        var w = Math.max(40, w0 + (ev.clientX - sx) / sc);
        box.style.width = w + 'px';
        if (ev.shiftKey && ratio > 0) box.style.height = Math.max(20, w / ratio) + 'px';
        else box.style.height = Math.max(12, h0 + (ev.clientY - sy) / sc) + 'px';
        if (selEl === box) placeSelBar();
      }
      function upR() {
        document.removeEventListener('pointermove', mvR);
        document.removeEventListener('pointerup', upR);
        setDirty(true); toast('尺寸已调整（Ctrl+S 保存后生效）');
      }
      document.addEventListener('pointermove', mvR);
      document.addEventListener('pointerup', upR);
      return;
    }
    var x0 = parseFloat(box.style.left || '0'), y0 = parseFloat(box.style.top || '0');
    function mvD(ev) {
      box.style.left = (x0 + (ev.clientX - sx) / sc) + 'px';
      box.style.top = (y0 + (ev.clientY - sy) / sc) + 'px';
      if (selEl === box) placeSelBar();
    }
    function upD() {
      document.removeEventListener('pointermove', mvD);
      document.removeEventListener('pointerup', upD);
      setDirty(true);
    }
    document.addEventListener('pointermove', mvD);
    document.addEventListener('pointerup', upD);
  }, true);

  /* ---------------- 图片：拖入 / 粘贴 / 选文件 ---------------- */
  function hostPoint(host, clientX, clientY, w, h) {
    var r = host.getBoundingClientRect();
    var sc = (stageScale || 1) * (parseFloat(host.closest('.slide').getAttribute('data-fit') || '1') || 1);
    var x = (clientX - r.left) / sc - w / 2;
    var y = (clientY - r.top) / sc - h / 2;
    x = Math.max(0, Math.min(x, host.clientWidth - w));
    y = Math.max(0, Math.min(y, host.clientHeight - h));
    return { x: x, y: y };
  }
  function insertImageAt(dataUrl, natW, natH, clientX, clientY) {
    var slide = slides[current];
    var host = makeHost(slide);
    var maxW = 620, maxH = 420;
    var k = Math.min(1, maxW / (natW || maxW), maxH / (natH || maxH));
    var w = Math.round((natW || maxW) * k), h = Math.round((natH || maxH) * k);
    var el = document.createElement('div');
    el.className = 'obj obj-img';
    el.setAttribute('data-obj', 'img');
    el.setAttribute('data-ratio', String((natW || 1) / (natH || 1)));
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    var im = document.createElement('img');
    im.src = dataUrl;
    im.draggable = false;
    im.alt = '';
    el.appendChild(im);
    addTools(el);
    var n = host.querySelectorAll('.obj').length;
    var p = (typeof clientX === 'number')
      ? hostPoint(host, clientX, clientY, w, h)
      : { x: 260 + (n % 4) * 40, y: 200 + (n % 4) * 36 };
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    el.style.zIndex = String(20 + n);
    host.appendChild(el);
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 2600);
    setDirty(true);
    toast('已插入图片：直接拖动移动，拖右下角缩放（按住 Shift 等比）');
    return el;
  }
  function readImageFile(file, x, y) {
    if (!file || !/^image\//.test(file.type)) return;
    var rd = new FileReader();
    rd.onload = function () {
      var raw = rd.result;
      var img = new Image();
      img.onload = function () {
        var nw = img.naturalWidth, nh = img.naturalHeight;
        var big = file.size > 500 * 1024 || nw > 1600;
        if (!big) { insertImageAt(raw, nw, nh, x, y); return; }
        var k = Math.min(1, 1600 / nw);
        var cv = document.createElement('canvas');
        cv.width = Math.round(nw * k); cv.height = Math.round(nh * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        var keepPng = /png/i.test(file.type) && file.size < 900 * 1024;
        var out = keepPng ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.88);
        insertImageAt(out, cv.width, cv.height, x, y);
      };
      img.src = raw;
    };
    rd.readAsDataURL(file);
  }
  function pickImage() {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.multiple = true;
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var fs = inp.files || [];
      for (var i = 0; i < fs.length; i++) readImageFile(fs[i]);
      inp.remove();
    });
    inp.click();
  }
  function hasImageFiles(dt) {
    if (!dt) return false;
    var items = dt.items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) return true;
    }
    var fs = dt.files || [];
    for (var j = 0; j < fs.length; j++) if (/^image\//.test(fs[j].type)) return true;
    return false;
  }
  document.addEventListener('dragover', function (e) {
    if (hasImageFiles(e.dataTransfer)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
  });
  document.addEventListener('drop', function (e) {
    if (!hasImageFiles(e.dataTransfer)) return;
    e.preventDefault();
    var fs = e.dataTransfer.files || [];
    for (var i = 0; i < fs.length; i++) readImageFile(fs[i], e.clientX, e.clientY);
  });
  document.addEventListener('paste', function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//.test(items[i].type)) {
        e.preventDefault();
        readImageFile(items[i].getAsFile());
        return;
      }
    }
  });

  function insertTest() {
    insertObject('chip');
    insertObject('rect');
    insertObject('circle');
    insertObject('text');
  }

  function toggleEdit() {
    editing = !editing;
    document.body.classList.toggle('editing', editing);
    slides.forEach(function (s) { makeEditable(s, editing); s.classList.toggle('active', s === slides[current]); });
    if (editing) decorateBlocks(); else undecorate();
    if (editing) {
      setHudCollapsed(true, false);
      try {
        if (!sessionStorage.getItem('deck-hud-tip')) {
          sessionStorage.setItem('deck-hud-tip', '1');
          toast('已收起工具条：点右上角 ☰ 展开（H 也可以）');
        }
      } catch (e) {}
    } else setHudCollapsed(false, false);
    var btn = document.getElementById('btn-edit');
    if (btn) btn.textContent = editing ? '✎ 编辑中' : '✎ 编辑';
  }

  /* ---------------- 拖动排版：编辑模式下按住 Shift 拖动任意文字块 / 卡片 ---------------- */
  var DRAG_HOSTS = '.card,.node,.step,.stat,.pill,.kpi,.tile,.box';
  function dragTargetFor(node, slide) {
    var el = node;
    var textBlock = null, boxBlock = null;
    while (el && el !== slide) {
      if (el.nodeType === 1) {
        if (!textBlock && el.getAttribute && el.getAttribute('contenteditable') === 'true') textBlock = el;
        if (!boxBlock && el.matches && el.matches(DRAG_HOSTS)) boxBlock = el;
        if (!boxBlock && el.parentElement && el.parentElement.classList && el.parentElement.classList.contains('body-wrap')) boxBlock = el;
      }
      el = el.parentElement;
    }
    return textBlock || boxBlock;
  }
  function applyStoredOffsets(root) {
    var els = root.querySelectorAll('[data-dx]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      el.style.position = 'relative';
      el.style.transform = 'translate(' + el.getAttribute('data-dx') + 'px,' + el.getAttribute('data-dy') + 'px)';
    }
  }
  document.addEventListener('pointerdown', function (e) {
    if (!editing || !e.shiftKey) return;
    var slide = e.target.closest ? e.target.closest('.slide') : null;
    if (!slide) return;
    var el = dragTargetFor(e.target, slide);
    if (!el || el.classList.contains('body-wrap') || el.classList.contains('slide')) return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var z = parseFloat(slide.getAttribute('data-fit') || '1') || 1;
    var dx = parseFloat(el.getAttribute('data-dx') || '0');
    var dy = parseFloat(el.getAttribute('data-dy') || '0');
    var sx = e.clientX, sy = e.clientY;
    el.style.position = 'relative';
    el.style.zIndex = '30';
    el.classList.add('dragging-now');
    document.body.classList.add('dragging');
    function move(ev) {
      var nx = dx + (ev.clientX - sx) / (stageScale * z);
      var ny = dy + (ev.clientY - sy) / (stageScale * z);
      el.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
      el.setAttribute('data-dx', nx.toFixed(1));
      el.setAttribute('data-dy', ny.toFixed(1));
    }
    function up() {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.body.classList.remove('dragging');
      el.classList.remove('dragging-now');
      setDirty(true);
    }
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });

  /* ---------------- 另存为 HTML ---------------- */
  /* ---------------- 保存 ---------------- */
  var fileHandle = null, dirty = false;
  function setDirty(v) {
    dirty = v;
    document.body.classList.toggle('dirty', v);
    var tip = document.getElementById('dirty-tip');
    if (tip) tip.style.visibility = v ? 'visible' : 'hidden';
  }
  function toast(msg, bad) {
    var t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.className = ''; }, 2600);
  }
  function serialize() {
    var doc = document.documentElement.cloneNode(true);
    doc.querySelectorAll('[contenteditable]').forEach(function (el) { el.removeAttribute('contenteditable'); });
    var ov = doc.querySelector('#overview'); if (ov) ov.remove();
    var rep = doc.querySelector('#report'); if (rep) rep.remove();
    var ts = doc.querySelector('#toast'); if (ts) ts.remove();
    var body = doc.querySelector('body');
    if (body) { body.classList.remove('editing'); body.classList.remove('dirty'); }
    doc.querySelectorAll('.dragging-now').forEach(function (el) { el.classList.remove('dragging-now'); });
    doc.querySelectorAll('.obj.flash').forEach(function (el) { el.classList.remove('flash'); });
    doc.querySelectorAll('[data-runtime]').forEach(function (el) { el.remove(); });
    doc.querySelectorAll('.sel-obj').forEach(function (el) { el.classList.remove('sel-obj'); });
    doc.querySelectorAll('.has-grip').forEach(function (el) { el.classList.remove('has-grip'); });
    doc.querySelectorAll('.slide').forEach(function (s, i) {
      s.classList.toggle('active', i === current);
      s.removeAttribute('data-fit');
    });
    return '<!DOCTYPE html>\n' + doc.outerHTML;
  }
  function download(html, name) {
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function suggestedName() {
    var base = (location.pathname.split('/').pop() || 'deck.html').replace(/\.html?$/i, '');
    return base + '-已修改.html';
  }
  function doSave(forcePicker) {
    var html = serialize();
    var ok = function (name) {
      setDirty(false);
      toast('已保存：' + name);
    };
    if (!forcePicker && fileHandle && fileHandle.createWritable) {
      fileHandle.createWritable().then(function (w) {
        return w.write(html).then(function () { return w.close(); });
      }).then(function () { ok(fileHandle.name); })
        .catch(function (err) { toast('保存失败：' + err.message, true); });
      return;
    }
    if (window.showSaveFilePicker) {
      window.showSaveFilePicker({
        suggestedName: suggestedName(),
        types: [{ description: 'HTML 文件', accept: { 'text/html': ['.html'] } }]
      }).then(function (handle) {
        fileHandle = handle;
        return handle.createWritable().then(function (w) {
          return w.write(html).then(function () { return w.close(); });
        }).then(function () { ok(handle.name); });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        download(html, suggestedName());
        setDirty(false);
        toast('已下载新版：' + suggestedName() + '（浏览器不允许直接改写原文件，请手动替换）');
      });
      return;
    }
    download(html, suggestedName());
    setDirty(false);
    toast('已下载新版：' + suggestedName() + '（浏览器不允许直接改写原文件，请手动替换）');
  }

  /* ---------------- 键盘 / 滚轮 / 触摸 ---------------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      doSave(false);
      return;
    }
    if (editing && (e.target.isContentEditable)) return;
    switch (e.key) {
      case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); prev(); break;
      case 'Home': show(0); break;
      case 'End': show(slides.length - 1); break;
      case 'o': case 'O': toggleOverview(); break;
      case 'Escape': toggleOverview(false); break;
      case 'e': case 'E': toggleEdit(); break;
      case 'p': case 'P': window.print(); break;
      case 'h': case 'H': toggleHud(); break;
    }
  });
  var wheelLock = false;
  window.addEventListener('wheel', function (e) {
    if (overview.classList.contains('show')) return;
    if (wheelLock) return;
    if (Math.abs(e.deltaY) < 24) return;
    wheelLock = true;
    setTimeout(function () { wheelLock = false; }, 420);
    if (e.deltaY > 0) next(); else prev();
  }, { passive: true });

  document.addEventListener('click', function (e) {
    if (e.target.closest('#hud') || e.target.closest('#overview')) return;
    if (editing) return;
    if (e.clientX < window.innerWidth * 0.18) prev();
    else if (e.clientX > window.innerWidth * 0.82) next();
  });

  /* ---------------- 工具条收起 / 展开 ---------------- */
  var HUD_KEY = 'deck-hud-collapsed';
  function setHudCollapsed(v, save) {
    var hud = document.getElementById('hud');
    if (!hud) return;
    hud.classList.toggle('collapsed', !!v);
    document.body.classList.toggle('hud-collapsed', !!v);
    var t = document.getElementById('hud-toggle');
    if (t) t.textContent = v ? '☰' : '⌃ 收起';
    if (save) { try { localStorage.setItem(HUD_KEY, v ? '1' : '0'); } catch (e) {} }
  }
  function toggleHud() {
    var hud = document.getElementById('hud');
    setHudCollapsed(!(hud && hud.classList.contains('collapsed')), true);
  }

  /* ---------------- 控件自动隐藏 ---------------- */
  var idleTimer = null;
  function wakeHud() {
    document.body.classList.remove('hud-idle');
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { document.body.classList.add('hud-idle'); }, 2200);
  }
  window.addEventListener('mousemove', wakeHud);
  window.addEventListener('keydown', wakeHud);

  /* ---------------- 初始化 ---------------- */
  function boot() {
    scaleStage();
    wakeHud();
    // 截图/放映用：?clean=1 彻底隐藏控件层
    if (/[?&]clean=1/.test(location.search)) {
      document.body.classList.add('hud-idle');
      var hud = document.getElementById('hud');
      if (hud) hud.style.display = 'none';
    }
    var m = /^#s(\d{1,2})$/.exec(location.hash || '');
    var start = 0;
    if (m) {
      for (var k = 0; k < slides.length; k++) {
        if (slides[k].getAttribute('data-no') === String(parseInt(m[1], 10)).padStart(2, '0')) { start = k; break; }
      }
    }
    slides.forEach(function (s) { s.classList.remove('active'); });
    show(start, false);
    slides.forEach(applyStoredOffsets);

    // 适配 + 体检报告（供无头浏览器抓取）
    var lines = ['FIT-REPORT'];
    slides.forEach(function (s, i) {
      var z = fitSlide(s);
      var flag = z < 0.86 ? ' TIGHT' : (z < 0.97 ? ' ok*' : ' ok');
      lines.push('s' + noOf(i) + ' z=' + z.toFixed(3) + flag);
    });
    lines.push('TOTAL ' + slides.length);
    var rep = document.createElement('pre');
    rep.id = 'report';
    rep.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:pre';
    rep.textContent = lines.join('\n');
    document.body.appendChild(rep);

    var ht = document.getElementById('hud-toggle');
    if (ht) ht.addEventListener('click', function (e) { e.stopPropagation(); toggleHud(); });
    try { if (localStorage.getItem(HUD_KEY) === '1') setHudCollapsed(true, false); } catch (e) {}
    var b = document.getElementById('btn-edit');
    if (b) b.addEventListener('click', toggleEdit);
    var s = document.getElementById('btn-save');
    if (s) s.addEventListener('click', function () { doSave(false); });
    var sa = document.getElementById('btn-saveas');
    if (sa) sa.addEventListener('click', function () { doSave(true); });
    var ib = document.getElementById('insert-bar');
    if (ib) ib.addEventListener('click', function (e) {
      var k = e.target && e.target.getAttribute && e.target.getAttribute('data-ins');
      if (k === 'img') { e.preventDefault(); pickImage(); return; }
      if (k) { e.preventDefault(); insertObject(k); }
    });
    // 任何文字改动 / 拖动 / 图表改字 → 标记未保存
    document.addEventListener('input', function (e) {
      if (e.target && e.target.closest && e.target.closest('.slide')) setDirty(true);
    }, true);
    window.addEventListener('beforeunload', function (e) {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '有未保存的修改，确定离开吗？';
      return e.returnValue;
    });
    // 直接用编辑模式打开：?edit=1
    if (/[?&]edit=1/.test(location.search) && !editing) toggleEdit();
    // 自检：?imgtest=1 用画布生成一张图并调用插入逻辑
    if (/[?&]imgtest=1/.test(location.search)) {
      setTimeout(function () {
        var cv = document.createElement('canvas');
        cv.width = 420; cv.height = 260;
        var g = cv.getContext('2d');
        g.fillStyle = '#EAF2FF'; g.fillRect(0, 0, 420, 260);
        g.fillStyle = '#003F8F'; g.fillRect(0, 0, 420, 54);
        g.fillStyle = '#fff'; g.font = '700 24px "Microsoft YaHei"';
        g.fillText('测试图片 (420×260)', 20, 38);
        g.fillStyle = '#0B5CAD'; g.fillRect(24, 82, 372, 8);
        g.fillRect(24, 108, 300, 8);
        g.fillStyle = '#B5121B'; g.font = '700 20px "Microsoft YaHei"';
        g.fillText('插入后：Shift 移动 / 右下角缩放', 24, 180);
        insertImageAt(cv.toDataURL('image/png'), 420, 260, 800, 500);
      }, 400);
    }
    // 自检：?objtest=1 在当前页插入四种对象，用于目检样式与手柄
    if (/[?&]objtest=1/.test(location.search)) { setTimeout(insertTest, 350); }
    // 自检：?selftest=1 用一个合成 Shift+拖动验证文本块可拖动
    if (/[?&]selftest=1/.test(location.search)) {
      setTimeout(function () {
        var s = slides[current];
        var el = s.querySelector('[contenteditable="true"]');
        var out = 'SELFTEST no-editable';
        if (el) {
          var b = el.getBoundingClientRect();
          var cx = b.left + Math.min(24, b.width / 2), cy = b.top + Math.min(12, b.height / 2);
          function ev(type, x, y, target) {
            (target || document).dispatchEvent(new PointerEvent(type, {
              bubbles: true, cancelable: true, clientX: x, clientY: y,
              shiftKey: true, pointerId: 1, isPrimary: true, pointerType: 'mouse'
            }));
          }
          ev('pointerdown', cx, cy, el);
          ev('pointermove', cx + 42, cy + 26);
          ev('pointerup', cx + 42, cy + 26);
          out = 'SELFTEST dx=' + (el.getAttribute('data-dx') || '0') + ' dy=' + (el.getAttribute('data-dy') || '0');
          el.dispatchEvent(new Event('input', { bubbles: true }));
          out += ' dirty=' + (document.body.classList.contains('dirty') ? '1' : '0');
        }
        var rep = document.getElementById('report');
        if (rep) rep.textContent = rep.textContent + '\n' + out;
      }, 400);
    }
    var o = document.getElementById('btn-ov');
    if (o) o.addEventListener('click', function () { toggleOverview(); });
    var pr = document.getElementById('btn-print');
    if (pr) pr.addEventListener('click', function () { window.print(); });
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(boot, 0);
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }

  /* 自检：?dragtest=1 用合成指针事件验证"对象拖动 + 右下角缩放"真的生效 */
  (function () {
    if (!/dragtest=1/.test(location.search)) return;
    function pt(el, x, y, type, opt) {
      var e = new PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true }, opt || {}));
      el.dispatchEvent(e);
    }
    setTimeout(function () {
      if (!editing) toggleEdit();
      setTimeout(function () {
        var s = slides[current];
        var host = s.querySelector('.body-wrap') || s;
        var canvas = document.createElement('canvas');
        canvas.width = 420; canvas.height = 260;
        var c = canvas.getContext('2d');
        c.fillStyle = '#EAF2FF'; c.fillRect(0, 0, 420, 260);
        c.fillStyle = '#003F8F'; c.fillRect(16, 16, 388, 12);
        c.font = '700 22px "Microsoft YaHei"'; c.fillStyle = '#B5121B';
        c.fillText('DRAGTEST', 20, 120);
        var el = insertImageAt(canvas.toDataURL('image/png'), 420, 260, host.getBoundingClientRect().left + 300, host.getBoundingClientRect().top + 300);
        var r0 = { l: parseFloat(el.style.left), t: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight };
        var b = el.getBoundingClientRect();
        pt(el, b.left + 30, b.top + 30, 'pointerdown');
        pt(el, b.left + 90, b.top + 70, 'pointermove');
        pt(el, b.left + 90, b.top + 70, 'pointerup');
        var r1 = { l: parseFloat(el.style.left), t: parseFloat(el.style.top) };
        var grip = el.querySelector('.obj-resize');
        var gb = grip.getBoundingClientRect();
        pt(grip, gb.left + 6, gb.top + 6, 'pointerdown');
        pt(grip, gb.left + 86, gb.top + 66, 'pointermove');
        pt(grip, gb.left + 86, gb.top + 66, 'pointerup');
        var r2 = { w: el.offsetWidth, h: el.offsetHeight };
        var rep = document.getElementById('report');
        if (rep) rep.textContent += '\nDRAGTEST from(' + r0.l + ',' + r0.t + ') to(' + r1.l + ',' + r1.t + ') size(' +
          r0.w + 'x' + r0.h + ')->(' + r2.w + 'x' + r2.h + ') moved=' +
          ((Math.abs(r1.l - r0.l) > 10 && Math.abs(r1.t - r0.t) > 10) ? 'YES' : 'NO') +
          ' resized=' + ((r2.w - r0.w > 10 && r2.h - r0.h > 10) ? 'YES' : 'NO');
      }, 400);
    }, 300);
  })();

  window.addEventListener('load', function () { scaleStage(); });

  /* ================= SEL-BLOCK-DELETE：选中 / 删除 / 换图 / 微移 ================= */
  var selEl = null, selBar = null;

  var ARROW_CH = /^[\s]*[→←↑↓▶►▸▹⟶⟹➜➔⇒⇨›»←→\-\|]+[\s]*$/;

  function isArrowLike(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.tagName && el.tagName.toLowerCase() === 'svg') return true;
    var cls = (el.className || '') + '';
    if (/arrow|arr-|-arr|tri|chev|sep|line-h/.test(cls)) return true;
    if (el.children.length === 0 && ARROW_CH.test(el.textContent || '')) return true;
    return false;
  }

  function blockList(slide) {
    var wrap = slide.querySelector('.body-wrap') || slide;
    var out = [], i;
    for (i = 0; i < wrap.children.length; i++) {
      if (wrap.children[i].classList.contains('grip-layer')) continue;
      out.push(wrap.children[i]);
    }
    for (i = 0; i < slide.children.length; i++) {
      var ch = slide.children[i];
      if (ch !== wrap && !ch.classList.contains('rule') && !ch.classList.contains('grip-layer')) out.push(ch);
    }
    var hosts = wrap.querySelectorAll(DRAG_HOSTS + ',svg');
    for (i = 0; i < hosts.length; i++) if (out.indexOf(hosts[i]) < 0) out.push(hosts[i]);
    // 箭头/连线类元素，任何层级都算一块
    var cand = wrap.querySelectorAll('svg,div,span,i,b,em');
    for (i = 0; i < cand.length; i++) {
      var el = cand[i];
      if (el.closest('.grip-layer')) continue;
      if (out.indexOf(el) < 0 && isArrowLike(el) && el.getBoundingClientRect().width > 4) out.push(el);
    }
    return out;
  }

  function decorateBlocks() {
    slides.forEach(function (s) {
      var wrap = s.querySelector('.body-wrap') || s;
      var old = wrap.querySelector(':scope > .grip-layer');
      if (old) old.remove();
      var layer = document.createElement('div');
      layer.className = 'grip-layer';
      layer.setAttribute('data-runtime', '1');
      var sr = s.getBoundingClientRect();
      var sc = (sr.width / 1600) || 1;
      var wr = wrap.getBoundingClientRect();
      blockList(s).forEach(function (b, idx) {
        var r = b.getBoundingClientRect();
        if (r.width < 6 && r.height < 6) return;
        var g = document.createElement('span');
        g.className = 'deco-grip';
        g.setAttribute('data-runtime', '1');
        g.setAttribute('contenteditable', 'false');
        g.title = '点击选中这一块（Del 删除 · 方向键微移 · Esc 取消）';
        g.textContent = '⠿';
        g.style.left = ((r.left - wr.left) / sc - 9) + 'px';
        g.style.top = ((r.top - wr.top) / sc - 9) + 'px';
        g.__target = b;
        layer.appendChild(g);
      });
      wrap.appendChild(layer);
    });
  }

  function undecorate() {
    document.querySelectorAll('.grip-layer').forEach(function (l) { l.remove(); });
    document.querySelectorAll('.sel-obj').forEach(function (b) { b.classList.remove('sel-obj'); });
    clearSel();
  }

  function hideSelBar() { if (selBar) { selBar.remove(); selBar = null; } }
  function ensureSelBar() {
    if (selBar && document.body.contains(selBar)) return selBar;
    selBar = document.createElement('div');
    selBar.className = 'sel-bar';
    selBar.setAttribute('data-runtime', '1');
    selBar.innerHTML =
      '<button data-act="del" title="删除（Del）">🗑 删除</button>' +
      '<button data-act="dup" title="复制一份">⧉ 复制</button>' +
      '<button data-act="img" title="用一张新图片替换">⇄ 换图</button>' +
      '<button data-act="off" title="取消选中（Esc）">✕</button>';
    document.body.appendChild(selBar);
    selBar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    selBar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var act = b.getAttribute('data-act');
      if (act === 'del') delSelected();
      else if (act === 'dup') dupSelected();
      else if (act === 'img') replaceSelectedImage();
      else clearSel();
    });
    return selBar;
  }
  function placeSelBar() {
    if (!selEl || !selBar) return;
    var r = selEl.getBoundingClientRect();
    selBar.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 300)) + 'px';
    selBar.style.top = Math.max(8, r.top - 42) + 'px';
  }
  function selectBlock(el) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (selEl) selEl.classList.remove('sel-obj');
    selEl = el || null;
    if (!selEl) { hideSelBar(); return; }
    selEl.classList.add('sel-obj');
    ensureSelBar();
    var hasImg = selEl.tagName === 'IMG' || (selEl.querySelector && selEl.querySelector('img'));
    var bi = selBar.querySelector('[data-act="img"]');
    if (bi) bi.style.display = hasImg ? '' : 'none';
    placeSelBar();
  }
  function clearSel() { if (selEl) selEl.classList.remove('sel-obj'); selEl = null; hideSelBar(); }
  function delSelected() {
    if (!selEl) return;
    var el = selEl;
    clearSel();
    el.remove();
    if (editing) decorateBlocks();
    setDirty(true);
    toast('已删除该块（Ctrl+S 保存后生效）');
  }
  function dupSelected() {
    if (!selEl || !selEl.parentNode) return;
    var c = selEl.cloneNode(true);
    c.classList.remove('sel-obj', 'flash', 'dragging-now');
    c.querySelectorAll('[data-runtime]').forEach(function (x) { x.remove(); });
    var dx = parseFloat(c.getAttribute('data-dx') || '0') + 26;
    var dy = parseFloat(c.getAttribute('data-dy') || '0') + 26;
    c.setAttribute('data-dx', dx.toFixed(1));
    c.setAttribute('data-dy', dy.toFixed(1));
    c.style.position = 'relative';
    c.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    selEl.parentNode.insertBefore(c, selEl.nextSibling);
    if (editing) decorateBlocks();
    setDirty(true);
    selectBlock(c);
  }
  function replaceSelectedImage() {
    if (!selEl) return;
    var img = selEl.tagName === 'IMG' ? selEl : selEl.querySelector('img');
    if (!img) { toast('这块里没有图片', true); return; }
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        img.src = rd.result;
        img.style.objectFit = 'cover';
        setDirty(true);
        toast('已替换图片（Ctrl+S 保存后生效）');
      };
      rd.readAsDataURL(f);
    });
    inp.click();
  }

  document.addEventListener('pointerdown', function (e) {
    if (!editing) return;
    var g = e.target.closest ? e.target.closest('.deco-grip') : null;
    if (g) {
      e.preventDefault(); e.stopPropagation();
      selectBlock(g.__target || g.parentElement);
      return;
    }
    if (e.altKey) {
      var sl = e.target.closest ? e.target.closest('.slide') : null;
      if (!sl) return;
      var blk = objectTargetForSel(e.target, sl);
      if (blk) { e.preventDefault(); e.stopPropagation(); selectBlock(blk); }
      return;
    }
    if (selEl && !e.target.closest('.sel-bar') && !selEl.contains(e.target)) clearSel();
  }, true);

  function objectTargetForSel(node, slide) {
    var el = node, wrap = slide.querySelector('.body-wrap') || slide, guard = 0;
    while (el && el !== slide && guard++ < 40) {
      if (el.nodeType === 1) {
        if (el.classList && (el.classList.contains('obj') || el.classList.contains('deco-grip'))) return el;
        if (el.tagName && el.tagName.toLowerCase() === 'svg') return el;
        if (isArrowLike(el) && el.getBoundingClientRect().width > 4) return el;
        if (el.tagName === 'TABLE') return el;
        if (el.parentElement === wrap) return el;
        if (el.parentElement === slide && el !== wrap && !el.classList.contains('rule')) return el;
      }
      el = el.parentElement;
    }
    return null;
  }

  document.addEventListener('keydown', function (e) {
    if (!editing) return;
    if (e.key === 'Escape') { clearSel(); return; }
    if (!selEl) return;
    // 正在编辑文字时，Del/方向键归文字框，不能删块或移块
    var ae = document.activeElement;
    if (ae && (ae.isContentEditable || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault(); e.stopPropagation(); delSelected(); return;
    }
    var step = e.shiftKey ? 10 : 2, mv = null;
    if (e.key === 'ArrowLeft') mv = [-step, 0];
    else if (e.key === 'ArrowRight') mv = [step, 0];
    else if (e.key === 'ArrowUp') mv = [0, -step];
    else if (e.key === 'ArrowDown') mv = [0, step];
    if (mv) {
      e.preventDefault(); e.stopPropagation();
      var sc = stageScale || 1;
      var dx = parseFloat(selEl.getAttribute('data-dx') || '0') + mv[0] / sc;
      var dy = parseFloat(selEl.getAttribute('data-dy') || '0') + mv[1] / sc;
      selEl.style.position = 'relative';
      selEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      selEl.setAttribute('data-dx', dx.toFixed(1));
      selEl.setAttribute('data-dy', dy.toFixed(1));
      placeSelBar(); setDirty(true);
    }
  }, true);

  window.addEventListener('scroll', placeSelBar, true);
  window.addEventListener('resize', placeSelBar);
  document.addEventListener('scroll', placeSelBar, true);

  /* 自检钩子：?seltest=1 选中一块（截图看描边与工具条）；?seltest=2 顺带删除 */
  (function () {
    var m = (location.search.match(/seltest=(\d)/) || [])[1];
    if (!m) return;
    setTimeout(function () {
      if (!editing) toggleEdit();
      setTimeout(function () {
        var s = slides[current];
        var list = blockList(s).filter(function (b) { return b.nodeType === 1; });
        var t = list[2] || list[0];
        if (m === '3') {
          t = list.filter(function (b) { return b.tagName && b.tagName.toLowerCase() === 'svg'; })[0] || t;
        }
        selectBlock(t);
        var rep = document.getElementById('report');
        if (rep) rep.textContent += '\nSELTEST blocks=' + list.length + ' target=' + t.tagName + '.' + (t.className || '') +
          ' bar=' + (selBar ? 'yes' : 'no');
        if (m === '2' || m === '3') setTimeout(function () {
          delSelected();
          var r2 = document.getElementById('report');
          if (r2) r2.textContent += '\nSELTEST after-del blocks=' + blockList(s).length;
        }, 250);
      }, 350);
    }, 300);
  })();

})();
