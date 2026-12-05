(() => {
  'use strict';
  const clone=value=>JSON.parse(JSON.stringify(value));
  function build(catalog,trades,downloadData){
    if(!Array.isArray(catalog)||!catalog.length)throw new Error('商品目录未加载');
    const tradeMap=new Map((trades||[]).map(p=>[p.id,p]));
    const details=new Map((downloadData?.products||[]).map(p=>[p.id,p]));
    const products=catalog.map(c=>{
      const trade=tradeMap.get(c.id),shared=details.get(c.id);
      if(!trade||!shared)throw new Error('缺少团长或资料记录：'+c.id);
      const sizes=c.sizes.map(size=>{
        const supply=trade.sizes.find(s=>s.grams===size.grams);
        if(!supply||!Number.isInteger(supply.supplyCents)||supply.supplyCents<0)throw new Error('供货规格未确认：'+c.id+' '+size.grams);
        return {...clone(size),supplyCents:supply.supplyCents};
      });
      const basic=Object.fromEntries(shared.basic.map(row=>[row.label,row.status==='missing'?'':row.value]));
      const profile={...clone(trade.profile||{}),roast:c.roast||'',enhanced:Boolean(c.enhanced),milkSuitable:Boolean(c.milk),serving:c.serving||'',guide:c.descriptor,guideText:(shared.summary||[]).join(' '),mainImage:'assets/'+(c.scene||c.id+'-scene.png')};
      if('品种' in basic)profile.variety=basic['品种'];
      if('海拔' in basic)profile.altitude=basic['海拔'];
      if('庄园 / 来源节点' in basic)profile.place=basic['庄园 / 来源节点'];
      return {...clone(c),scene:c.scene||c.id+'-scene.png',soldOut:Boolean(c.soldOut||window.HAISHI_RETIRED?.[c.id]),launchNew:Boolean(c.launchNew),sizes,profile,sharedData:shared};
    });
    return products;
  }
  const mainImageUrl=p=>'assets/'+p.scene;
  try{
    const trades=JSON.parse(document.getElementById('partner-trade-data').textContent);
    const products=build(window.HAISHI_DATA,trades,window.HAISHI_DOWNLOAD_DATA);
    window.HaishiPartnerCatalog={products,byId:new Map(products.map(p=>[p.id,p])),mainImageUrl,build};
  }catch(error){
    window.HaishiPartnerCatalog={products:[],error:error.message,mainImageUrl,build};
    console.error('Partner catalog:',error);
  }
})();
