(() => {
  'use strict';
  const retired = window.HAISHI_RETIRED || {'item-06':'满庭芳','item-12':'贝多芬','item-16':'白露吟','item-19':'奥塔金选','item-21':'橘山行','item-22':'绯莓集','item-24':'桃白','item-26':'桃酪','item-28':'紫岛'};
  const node = document.getElementById('catalog-data');
  let products = window.HAISHI_DATA || [];
  if (!products.length && node) { try { products = JSON.parse(node.textContent); } catch (_) {} }
  const unavailable = new Set([...Object.keys(retired), ...products.filter(p=>p.soldOut).map(p=>p.id)]);
  const nameOf = id => retired[id] || products.find(p=>p.id===id)?.name || '此款';
  const statusOf = id => retired[id] ? '已下架' : '已售罄';
  window.HaishiStock = {isSoldOut:id=>unavailable.has(id),isRetired:id=>Boolean(retired[id]),ids:[...unavailable]};
  const style=document.createElement('style');
  style.textContent='.is-sold-out{position:relative;cursor:default!important}.is-sold-out img{filter:grayscale(1);opacity:.5}.stock-watermark{position:absolute;inset:40% auto auto 50%;transform:translateX(-50%) rotate(-10deg);padding:.2em .4em;border:2px solid currentColor;color:#777;background:#ffffffe8;font:600 28px/1.3 sans-serif;white-space:nowrap;pointer-events:none}.stock-unavailable-button{background:#e7e8e5!important;color:#757871!important;box-shadow:none!important;cursor:default!important}';
  document.head.append(style);
  const disable = el => {el.setAttribute('aria-disabled','true');el.tabIndex=-1;if('disabled' in el)el.disabled=true;if(el.tagName==='A')el.removeAttribute('href');};
  function refresh(){
    for(const id of unavailable){
      document.querySelectorAll(`.product-card[data-product="${id}"],.bean-card[data-id="${id}"],.catalog-row[data-id="${id}"],.related-card[href*="${id}.html"]`).forEach(card=>{
        if(card.classList.contains('is-sold-out'))return;
        card.classList.add('is-sold-out');card.setAttribute('aria-label',nameOf(id)+'，'+statusOf(id));
        if(card.matches('button,a'))disable(card);card.querySelectorAll('button,a,input,select').forEach(disable);
        const art=card.querySelector('.bean-art,.cover-button')||card;
        const mark=document.createElement('span');mark.className='stock-watermark';mark.textContent=statusOf(id);mark.setAttribute('aria-hidden','true');art.append(mark);
      });
      document.querySelectorAll(`[data-action="choose"][data-id="${id}"]`).forEach(el=>{disable(el);el.classList.add('stock-unavailable-button');if(el.textContent!==statusOf(id))el.textContent=statusOf(id);});
    }
  }
  document.addEventListener('click',event=>{
    const el=event.target.closest('.is-sold-out,[data-action][data-id],[data-bean-action][data-id]');
    if(el&&(el.classList.contains('is-sold-out')||unavailable.has(el.dataset.id))){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;refresh();});}).observe(document.body,{childList:true,subtree:true});
  refresh();
})();
