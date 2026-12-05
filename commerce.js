(() => {
  'use strict';
  const products = window.HAISHI_DATA || [];
  const byId = new Map(products.map(p => [p.id, p]));
  const root = document.body.dataset.siteRoot || '.';
  const storageKey = 'haishi-coffee-unified-selection-v1';
  const money = cents => '¥' + Number((cents / 100).toFixed(2));
  const escape = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const weightLabel = g => g === 5000 ? '5kg整批' : g + 'g';
  const cover = p => `${root}/assets/${p.scene||p.id+'-scene.png'}`;
  const grindOptions = [
    {id:'whole', label:'整豆（不研磨）'},
    {id:'pour-over', label:'手冲（滤杯）'},
    {id:'siphon', label:'虹吸壶'},
    {id:'drip-machine', label:'美式滴滤机'},
    {id:'moka-pot', label:'摩卡壶'},
    {id:'cold-brew', label:'冷萃（浸泡）'},
    {id:'cold-drip', label:'冰滴'}
  ];
  const grindById = new Map(grindOptions.map(option => [option.id, option]));
  const grindLabel = id => grindById.get(id)?.label || '研磨方式待确认';
  const isUnavailable = id => !byId.has(id) || Boolean(byId.get(id).soldOut) || Boolean(window.HaishiStock?.isSoldOut(id));
  const sameSelection = (a, b) => a.id === b.id && a.grams === b.grams && a.grind === b.grind;
  function normalizeCart(value) {
    if (!Array.isArray(value)) return [];
    const result = [];
    for (const row of value) {
      if (!row || isUnavailable(row.id) || !byId.get(row.id).sizes.some(size => size.grams === row.grams) || !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 99) continue;
      // Old selections did not store grinding; keep their beans whole.
      const grind = row.grind == null ? 'whole' : row.grind;
      if (!grindById.has(grind)) continue;
      const clean = {id:row.id, grams:row.grams, quantity:row.quantity, grind};
      const existing = result.find(item => sameSelection(item, clean));
      if (existing) existing.quantity = Math.min(99, existing.quantity + clean.quantity);
      else result.push(clean);
    }
    return result;
  }
  let cart = [];
  try { cart = normalizeCart(JSON.parse(localStorage.getItem(storageKey) || '[]')); } catch (_) {}
  function save() {
    cart = normalizeCart(cart);
    try { localStorage.setItem(storageKey, JSON.stringify(cart)); } catch (_) {}
    document.querySelectorAll('[data-cart-count]').forEach(el => el.textContent = cart.reduce((n, row) => n + row.quantity, 0));
  }
  save();

  let toastTimer;
  function toast(message) {
    let el = document.querySelector('.site-toast');
    if (!el) { el = document.createElement('div'); el.className = 'site-toast'; el.setAttribute('role', 'status'); }
    const modal = Boolean(dialog.open);
    el.classList.toggle('dialog-toast', modal);
    (modal ? dialog : document.body).append(el);
    el.textContent = message; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 2600);
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'site-dialog'; dialog.setAttribute('aria-labelledby', 'dialog-title');
  document.body.append(dialog);
  let previousFocus, dialogKind, chosen, grams, grind = 'whole', quantity = 1, editingIndex = null;
  function open(content, kind) {
    if (!dialog.open) previousFocus = document.activeElement;
    dialogKind = kind; dialog.dataset.kind = kind;
    dialog.innerHTML = '<button class="dialog-close" type="button" data-action="close-dialog" aria-label="关闭">×</button><div class="dialog-inner">' + content + '</div>';
    if (!dialog.open) dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
  }
  function restorePage() { if (dialog.open) return; document.documentElement.style.overflow = ''; previousFocus?.focus({preventScroll:true}); }
  function close() { dialog.close(); restorePage(); }
  dialog.addEventListener('close', restorePage);
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
  });

  function priceOf(row) { return byId.get(row.id).sizes.find(s => s.grams === row.grams).retailCents; }
  function total() { return cart.reduce((n, row) => n + priceOf(row) * row.quantity, 0); }
  function selectionText() {
    return ['海市咖啡｜选豆单', '', ...cart.flatMap((row, i) => [
      `${i+1}. 【${byId.get(row.id).name}】`,
      `规格：${weightLabel(row.grams)}${row.grams === 454 ? '（227g × 2 包装）' : ''} × ${row.quantity} 份`,
      `研磨：${grindLabel(row.grind)}`,
      `单价：${money(priceOf(row))}｜小计：${money(priceOf(row) * row.quantity)}`, ''
    ]), '商品小计：' + money(total()), '以上未含运费及优惠；包邮按优惠后商品实付计算。',
      '请确认批次、库存、运费和应付金额后再付款。', '',
      '收件信息', '收件人：', '联系电话：', '收货地址：', '备注：'].join('\n');
  }
  function productFacts(p) {
    return [
      ['烘焙', typeof p.roast === 'string' && p.roast.trim() ? p.roast + (p.roastStatus === 'historical_reference' ? '（历史参考，本批待确认）' : '') : '待确认'],
      ['产地', p.origin || '待确认'],
      ['风味', p.flavorByMethod ? '浓缩：' + p.flavorByMethod.espresso.join(' · ') + '；奶咖：' + p.flavorByMethod.milk.join(' · ') : p.descriptor || '待确认'],
      ['适合冲煮', p.serving || '待确认']
    ];
  }
  function choose(id, index = null) {
    chosen = byId.get(id); if (!chosen) return;
    if (isUnavailable(id)) { toast(chosen.name + '已售罄，暂不能加入选豆单'); return; }
    editingIndex = Number.isInteger(index) ? index : null;
    const existing = editingIndex === null ? null : cart[editingIndex];
    grams = existing?.grams || null; grind = existing?.grind || 'whole'; quantity = existing?.quantity || 1;
    open(`<div class="dialog-product"><img src="${escape(cover(chosen))}" alt="" width="98" height="98"><div><p class="dialog-eyebrow">${existing?'修改选豆信息':'选择规格与研磨'}</p><h2 id="dialog-title">${escape(chosen.name)}</h2><p>${escape(chosen.descriptor)}</p>${chosen.lowInventory?'<p class="dialog-stock-note">供方豆单标记低库存，余量下单确认。</p>':''}</div></div><fieldset class="spec-step"><legend>选择规格</legend><div class="size-options${chosen.bulkOnly?' is-bulk':''}">${chosen.sizes.map(size => `<label class="size-option"><input type="radio" name="bean-size" value="${size.grams}" ${size.grams === grams ? 'checked' : ''}><strong class="size-price">${money(size.retailCents)}</strong><span class="size-weight">${weightLabel(size.grams)}</span>${size.grams === 454 ? '<small>227g × 2 包装</small>' : size.grams===5000?'<small>整批售卖，不拆分</small>':''}</label>`).join('')}</div></fieldset><p id="grind-prompt" class="grind-prompt"${grams?' hidden':''}>选好规格后，再选择整豆或研磨方式。</p><fieldset class="grind-step" id="grind-fields"${grams?'':' hidden'}><legend>选择研磨方式</legend><div class="grind-options">${grindOptions.map(option => `<label class="grind-option"><input type="radio" name="bean-grind" value="${option.id}"${option.id === grind?' checked':''}><span>${escape(option.label)}</span></label>`).join('')}</div><p class="grind-help">按实际使用器具选择；意式机请在微信说明机型，另行确认研磨。</p></fieldset><div class="quantity-row"><span>数量</span><div class="stepper"><button type="button" data-action="quantity-minus" aria-label="减少数量">−</button><output id="chosen-quantity" aria-live="polite">1</output><button type="button" data-action="quantity-plus" aria-label="增加数量">＋</button></div></div><button class="clay-button dialog-add" type="button" data-action="add-selection"><span id="chosen-action">${existing?'保存选择':'加入选豆单'}</span><strong id="chosen-total"></strong></button><p class="dialog-note">${chosen.bulkOnly?'仅按5kg整批售卖，不提供其他拆分规格。':''}选豆单用于整理意向，批次与库存以下单确认为准。</p>${existing?'<button class="text-button choose-back" type="button" data-action="cart">返回选豆单</button>':''}`, 'choose');
    updateChosen();
  }
  function updateChosen() {
    if (dialogKind !== 'choose' || !chosen) return;
    const size = chosen.sizes.find(option => option.grams === grams);
    const selected = Boolean(size);
    dialog.querySelector('#chosen-quantity').value = quantity;
    dialog.querySelector('#chosen-quantity').textContent = quantity;
    dialog.querySelector('#chosen-total').textContent = selected ? money(size.retailCents * quantity) : '';
    dialog.querySelector('#chosen-action').textContent = selected ? (editingIndex === null ? '加入选豆单' : '保存选择') : '先选择规格';
    dialog.querySelector('[data-action="add-selection"]').disabled = !selected;
    dialog.querySelector('#grind-fields').hidden = !selected;
    dialog.querySelector('#grind-fields').disabled = !selected;
    dialog.querySelector('#grind-prompt').hidden = selected;
    dialog.querySelector('[data-action="quantity-minus"]').disabled = !selected || quantity === 1;
    dialog.querySelector('[data-action="quantity-plus"]').disabled = !selected || quantity === 99;
  }
  dialog.addEventListener('change', e => {
    if (dialogKind !== 'choose') return;
    if (e.target.name === 'bean-size') { grams = Number(e.target.value); updateChosen(); }
    if (e.target.name === 'bean-grind' && grindById.has(e.target.value)) { grind = e.target.value; }
  });

  function showCart() {
    save();
    if (!cart.length) {
      open('<p class="dialog-eyebrow">你的选豆单</p><h2 id="dialog-title">先挑一支喜欢的。</h2><div class="cart-empty"><span class="clay-icon beans" aria-hidden="true"></span><p>选好豆款、规格和研磨方式后，再到微信确认下单。</p><a class="clay-button" href="' + root + '/index.html#bean-shelf">去选咖啡</a></div>', 'cart');
      return;
    }
    const rows = cart.map((row, index) => {
      const p = byId.get(row.id), label = `${p.name} ${weightLabel(row.grams)} ${grindLabel(row.grind)}`;
      return `<article class="cart-row" data-cart-index="${index}"><div class="cart-product-head"><img src="${escape(cover(p))}" alt="" width="64" height="64"><div><h3>${escape(p.name)}</h3>${p.lowInventory?'<p class="cart-stock-note">低库存 · 余量下单确认</p>':''}<p class="cart-spec">${weightLabel(row.grams)}${row.grams === 454 ? ' · 227g × 2 包装' : ''}<span>单价 ${money(priceOf(row))}</span></p><button class="cart-grind" type="button" data-action="cart-edit" data-index="${index}" aria-label="修改${escape(label)}的规格与研磨"><span>${escape(grindLabel(row.grind))}</span><small>修改</small></button></div></div><dl class="cart-bean-facts">${productFacts(p).map(([key,value]) => `<div><dt>${key}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl><div class="cart-row-controls"><div class="stepper" role="group" aria-label="${escape(label)}数量"><button type="button" data-action="cart-minus" data-index="${index}" aria-label="减少${escape(label)}数量"${row.quantity===1?' disabled':''}>−</button><output aria-label="${escape(label)}数量">${row.quantity}</output><button type="button" data-action="cart-plus" data-index="${index}" aria-label="增加${escape(label)}数量"${row.quantity===99?' disabled':''}>＋</button></div><button class="cart-remove" type="button" data-action="cart-remove" data-index="${index}" aria-label="删除${escape(label)}">删除</button><div class="cart-row-total"><small>小计</small><strong>${money(priceOf(row)*row.quantity)}</strong></div></div></article>`;
    }).join('');
    const shipping = total() >= 18800 ? '商品小计已达188元。优惠后商品实付仍满188元时，同一顾客、同一收货地址一单顺丰包邮，偏远地区除外。' : `距188元包邮门槛还差 ${money(18800 - total())}。按优惠后商品实付计算，同一顾客、同一收货地址一单，偏远地区除外。`;
    open(`<p class="dialog-eyebrow">确认规格、研磨与数量</p><h2 id="dialog-title">你的选豆单</h2><div class="cart-rows">${rows}</div><div class="cart-total" aria-live="polite"><span>商品小计</span><strong>${money(total())}</strong></div><p class="dialog-note">未含运费及优惠，实际应付金额在微信确认。</p><div class="shipping-hint">${shipping}</div><div class="cart-cta"><button type="button" class="clay-button" data-action="copy-selection">复制选豆单</button><button class="text-button" type="button" data-action="wechat">联系海市工作微信</button></div><details class="cart-draft"><summary>查看下单文案</summary><label class="sr-only" for="order-draft">可复制的下单文案</label><textarea id="order-draft" readonly>${escape(selectionText())}</textarea></details>`, 'cart');
  }

  function wechat() {
    open('<p class="dialog-eyebrow">微信下单与售后</p><h2 id="dialog-title">联系海市咖啡</h2><p class="contact-dialog-intro">把选豆单发给我，确认可供批次、研磨需求、运费和金额后，在微信完成下单。</p><div class="contact-qr"><div class="qr-pending"><strong>工作微信二维码</strong><small>设计预留位置<br>待放入海市工作微信二维码</small></div></div><ol class="contact-steps"><li>在网站选好豆款、规格和数量。</li><li>复制选豆单，添加工作微信后发送。</li><li>确认当前批次与应付金额，再转账下单。</li></ol><button type="button" class="clay-button dialog-add" data-action="cart">查看选豆单 <span aria-hidden="true">↗</span></button><p class="dialog-note">此处是联系入口，不是收款码。</p>', 'wechat');
    // The user supplies this contact image; its absence keeps the honest preview placeholder.
    const qr = new Image();
    qr.alt = '海市咖啡工作微信二维码';
    qr.onload = () => { if (dialogKind === 'wechat') dialog.querySelector('.contact-qr')?.replaceChildren(qr); };
    if (window.HAISHI_WORK_WECHAT_QR) qr.src = root + '/' + window.HAISHI_WORK_WECHAT_QR;
  }

  async function copySelection() {
    const text = selectionText();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const input = dialog.querySelector('#order-draft');
      if (input) {
        input.closest('details').open = true; input.focus(); input.select();
        try { ok = document.execCommand('copy'); } catch (_) {}
      }
    }
    toast(ok ? '选豆单已复制，可粘贴到微信' : '未能自动复制，请长按下方文字手动复制');
  }

  document.addEventListener('click', e => {
    const control = e.target.closest('[data-action]'); if (!control) return;
    const action = control.dataset.action;
    if (action === 'choose') choose(control.dataset.id);
    if (action === 'cart') showCart();
    if (action === 'wechat') wechat();
    if (action === 'close-dialog') close();
    if (action === 'quantity-minus' || action === 'quantity-plus') {
      if (dialogKind !== 'choose' || grams == null) return;
      quantity = Math.max(1, Math.min(99, quantity + (action === 'quantity-plus' ? 1 : -1))); updateChosen();
    }
    if (action === 'add-selection') {
      if (dialogKind !== 'choose' || !chosen || isUnavailable(chosen.id) || !chosen.sizes.some(size => size.grams === grams) || !grindById.has(grind)) return;
      const selection = {id:chosen.id, grams, quantity, grind};
      const wasEditing = editingIndex !== null;
      if (wasEditing) cart.splice(editingIndex, 1);
      const row = cart.find(item => sameSelection(item, selection));
      const capped = Boolean(row && row.quantity + quantity > 99);
      if (row) row.quantity = Math.min(99, row.quantity + quantity); else cart.push(selection);
      save();
      if (wasEditing) showCart(); else close();
      toast(capped ? '此项已达99份上限，请核对选豆单' : wasEditing ? '选豆信息已更新' : `${chosen.name} ${weightLabel(grams)} · ${grindLabel(grind)} 已加入选豆单`);
      if (!wasEditing) document.dispatchEvent(new CustomEvent('haishi:selection-added', {detail: {id: chosen.id, grams, quantity, grind}}));
    }
    if (action === 'cart-edit') {
      const index = Number(control.dataset.index), row = cart[index];
      if (row) choose(row.id, index);
    }
    if (action === 'cart-minus' || action === 'cart-plus' || action === 'cart-remove') {
      const index = Number(control.dataset.index), row = cart[index]; if (!row) return;
      if (action === 'cart-remove') cart.splice(index, 1);
      else row.quantity = Math.max(1, Math.min(99, row.quantity + (action === 'cart-plus' ? 1 : -1)));
      save(); showCart();
      const nextIndex = Math.min(index, cart.length - 1);
      (dialog.querySelector(`[data-action="${action}"][data-index="${nextIndex}"]`) || dialog.querySelector('[data-action="copy-selection"]') || dialog.querySelector('#dialog-title'))?.focus({preventScroll:true});
    }
    if (action === 'copy-selection') copySelection();
    if (action === 'reset-search') {
      const input = document.querySelector('#bean-search'); if (input) input.value = '';
      filter = 'all'; applyFilters(); input?.focus({preventScroll:true});
    }
  });

  const cards = [...document.querySelectorAll('.product-card')];
  let filter = 'all';
  function applyFilters() {
    const query = document.querySelector('#bean-search')?.value.trim().toLocaleLowerCase() || '';
    let count = 0;
    cards.forEach(card => {
      const show = (filter === 'all' || card.dataset.tags.split(' ').includes(filter)) && (!query || card.dataset.search.toLocaleLowerCase().includes(query));
      card.hidden = !show; if (show) count++;
    });
    document.querySelectorAll('.catalog-filter button').forEach(b => { const active = b.dataset.filter === filter; b.classList.toggle('selected', active); b.setAttribute('aria-pressed', String(active)); });
    const status = document.querySelector('.filter-status'); if (status) status.textContent = query ? `找到 ${count} 款` : `共 ${count} 款`;
    const empty = document.querySelector('.empty-search'); if (empty) empty.hidden = count > 0;
  }
  document.querySelectorAll('.catalog-filter button').forEach(b => b.addEventListener('click', () => { filter = b.dataset.filter; applyFilters(); }));
  document.querySelector('#bean-search')?.addEventListener('input', applyFilters);
  window.addEventListener('storage', e => { if (e.key === storageKey) location.reload(); });
})();
