/* Runs only after a user clicks Sync. Reads DOM and same-origin links; no requests. */
function extractUpmindData() {
  const host=location.hostname.toLowerCase();
  if(!(['admin.hosting.com','my.hosting.com','upmind.com'].includes(host)||host.endsWith('.upmind.com')))return {ok:false,reason:'Unsupported admin site.'};
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  const visible=e=>!!(e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  const text=e=>clean(e?.innerText||e?.textContent);
  const sameOrigin=url=>{try{const u=new URL(url,location.href);return u.protocol==='https:'&&u.origin===location.origin?u.href:null}catch{return null}};
  const anchors=[...document.querySelectorAll('a[href]')].filter(visible).map(a=>({el:a,url:sameOrigin(a.href),label:text(a)})).filter(a=>a.url);
  const path=location.pathname.toLowerCase();
  const ticketPage=/(?:^|\/)(?:tickets?|support-tickets?)(?:\/|$)/.test(path);
  const invoicePage=/(?:^|\/)invoices?(?:\/|$)/.test(path);
  const productPage=/(?:^|\/)(?:products?|services?|subscriptions?)(?:\/|$)|\/catalogue\/product\//.test(path);
  const data={};
  const put=(key,value,url)=>{const v=clean(value),u=sameOrigin(url);if(v&&u)data[key]={value:v,url:u}};
  const ticketRE=/\b[A-Z]{2,12}-\d{2,}(?:-\d+)+\b/g;
  const invoiceRE=/\b(?:[A-Z]{2,10}[- ]\d{3,}|(?:INV|INVOICE)[-# ]?\d{3,})\b/i;
  const headingEls=[...document.querySelectorAll('h1,h2,h3,[role="heading"]')].filter(visible);
  const candidates=[];
  // Search individual text nodes so a nested span containing the ticket reference isn't missed.
  // Favor references in the ticket header; never use the subject heading as the ID.
  if(ticketPage){
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node,seen=0;
    while((node=walker.nextNode())&&seen++<30000){
      const parent=node.parentElement;if(!parent||!visible(parent)||parent.closest('script,style,textarea,input,[contenteditable="true"]'))continue;
      const raw=clean(node.nodeValue);if(!raw||raw.length>180)continue;
      for(const match of raw.matchAll(ticketRE)){
        const id=match[0];let score=0;
        if(raw===id)score+=12;
        if(/(?:ticket|reference|ticket\s*id|ticket\s*#)\s*[:#-]?/i.test(raw))score+=8;
        const parentText=text(parent);if(parentText.length<90)score+=4;
        if(parent.closest('header,[class*="header" i],[class*="ticket" i]'))score+=5;
        const rect=parent.getBoundingClientRect();if(rect.top>=0&&rect.top<300)score+=10;
        if(parent.closest('aside,nav,[role="navigation"]'))score-=12;
        if(parent.closest('[class*="message" i],[class*="conversation" i],[class*="timeline" i]'))score-=15;
        if(headingEls.some(h=>h===parent||h.contains(parent)))score-=30;
        candidates.push({id,score});
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    if(candidates.length&&candidates[0].score>=0)put('ticket',candidates[0].id,location.href);
  }
  // Email is shown in the client sidebar and may be a bare text node,
  // not a span or mailto link. Limit scanning to the upper-left profile panel.
  // Client profile URL must be derived from the current client route or
  // the ticket's Client card. Never use generic navigation (bulk-actions).
  const clientCard=[...document.querySelectorAll('.ticket-detail-cell')].find(card=>{
    const content=card.querySelector('.ticket-detail-content');
    return content && /^client\s*:?$/i.test(clean(content.querySelector('span')?.textContent));
  });
  const validClientProfile=url=>{
    const u=sameOrigin(url);if(!u)return null;
    const p=new URL(u).pathname;
    const m=p.match(/^\/admin\/clients\/([0-9a-f]{8}-[0-9a-f-]{27,})\/?/i);
    return m ? location.origin+'/admin/clients/'+m[1]+'/overview' : null;
  };
  const cardClientAnchor=clientCard?.querySelector('.ticket-detail-content a[href]');
  const cardClientUrl=cardClientAnchor?validClientProfile(cardClientAnchor.href):null;
  const routeClientUrl=validClientProfile(location.href);
  const clientLink=anchors.find(a=>validClientProfile(a.url));
  const clientUrl=cardClientUrl||routeClientUrl||(clientLink?validClientProfile(clientLink.url):null);
  const emailRE=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig;
  let email='';
  const profileRoots=[...document.querySelectorAll('aside,[class*="sidebar" i],[class*="profile" i]')].filter(visible);
  for(const root of profileRoots){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n,count=0;
    while((n=walker.nextNode())&&count++<2500){
      if(!visible(n.parentElement)||n.parentElement.closest('script,style,textarea,[contenteditable="true"]'))continue;
      const found=String(n.nodeValue||'').match(emailRE);
      if(found?.length){email=found[0];break}
    }
    if(email)break;
  }
  // If Upmind doesn't mark the sidebar semantically, use only text physically
  // in the top-left profile area, never messages or the conversation timeline.
  if(!email){
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n,count=0;
    while((n=walker.nextNode())&&count++<25000){
      const el=n.parentElement;if(!el||!visible(el)||el.closest('script,style,textarea,[contenteditable="true"]'))continue;
      const r=el.getBoundingClientRect();
      if(r.left>340||r.top<0||r.top>430)continue;
      const found=String(n.nodeValue||'').match(emailRE);
      if(found?.length){email=found[0];break}
    }
  }
  if(email&&clientUrl)put('client',email,clientUrl);
  // Prefer the actual opened product detail page over links to a generic
  // subscription listing. Upmind may use /subscriptions/active for lists.
  const genericProductPath=/\/(?:subscriptions\/(?:active|expired|cancelled|all)|products?|services?)\/?$/i;
  const detailProductPath=/\/catalogue\/product\/[^/]+|\/(?:products?|services?|subscriptions?)\/[^/]+\/(?:overview|details?|manage|settings)\/?$|\/clients\/[^/]+\/products?\/[^/]+/i;
  const isGenericProductValue=v=>/^(?:subscriptions?\s*\/?\s*active|active subscriptions?|products?(?:\s*(?:and|&)\s*services?)?|services?|overview|details|manage|settings|hosting\.com)$/i.test(clean(v));
  const productPath=/\/(?:products?|services?|subscriptions?)\/|\/catalogue\/product\//i;
  const productLinks=anchors.filter(a=>productPath.test(new URL(a.url).pathname)&&a.label.length>2&&a.label.length<220&&!isGenericProductValue(a.label)&&!genericProductPath.test(new URL(a.url).pathname));
  const nearProduct=a=>{let el=a.el;for(let i=0;i<5&&el;i++,el=el.parentElement){const t=text(el);if(t.length<400&&/\bproduct\s*:/i.test(t))return true}return false};
  const isDetailPage=productPage && detailProductPath.test(path) && !genericProductPath.test(path);
  const pickProductTitle=()=>{
    // Explicit product/service headings and labeled detail values outrank
    // navigation links, which often say only 'Subscriptions / Active'.
    const titleCandidates=[];
    const selectors='h1,h2,h3,h4,[role="heading"],.title,.subtitle,[class*="product-name" i],[class*="service-name" i],[class*="subscription-name" i],[class*="product-title" i]';
    for(const el of [...document.querySelectorAll(selectors)].filter(visible).slice(0,350)){
      if(el.closest('nav,aside,[role="navigation"],.breadcrumb,[class*="sidebar" i]'))continue;
      const v=text(el);
      if(v.length<4||v.length>190||isGenericProductValue(v)||/^(?:dashboard|client|billing|ticket|invoice|edit|save|cancel)$/i.test(v))continue;
      const r=el.getBoundingClientRect();
      const score=(el.matches('h1,h2,[role="heading"]')?25:10)+(r.top>=0&&r.top<550?15:0)+(r.left>200?10:0)+(/\([^)]*\.[a-z]{2,}\)/i.test(v)?20:0);
      titleCandidates.push({v,score});
    }
    for(const el of [...document.querySelectorAll('.ticket-detail-cell,.field,[class*="detail" i]')].filter(visible).slice(0,350)){
      const v=text(el);if(v.length>240||!/^(?:product|service|plan|subscription)\s*:/i.test(v))continue;
      const candidate=clean(v.replace(/^(?:product|service|plan|subscription)\s*:\s*/i,''));
      if(candidate.length>3&&!isGenericProductValue(candidate))titleCandidates.push({v:candidate,score:35});
    }
    titleCandidates.sort((a,b)=>b.score-a.score);
    return titleCandidates[0]?.v||'';
  };
  if(isDetailPage){
    const title=pickProductTitle();
    if(title){put('product',title,location.href);put('service',title,location.href)}
  }
  if(!data.product){
    const product=productLinks.find(nearProduct)||(productPage?productLinks.find(a=>detailProductPath.test(new URL(a.url).pathname)):null);
    if(product){const value=product.label.replace(/^product\s*:\s*/i,'');put('product',value,product.url);put('service',value,product.url)}
    else if(isDetailPage){const title=pickProductTitle();if(title){put('product',title,location.href);put('service',title,location.href)}}
  }
  // Customer name: prefer the explicitly labeled Client card. Never scan
  // generic sidebar links, which can contain navigation items like "Orders".
  let customerName='';
  const clientContent=clientCard?.querySelector('.ticket-detail-content');
  const cardName=clean(clientContent?.querySelector('a.u-link,a')?.textContent);
  const invalidCustomerName=v=>!v||v.length<2||v.length>90||v.includes('@')||/\d{3,}|https?:|[\/\\]/i.test(v)||/^(?:orders?|tickets?|invoices?|products?(?:\s*&\s*services?)?|services?|billing|overview|accounts?|logs?|settings?|client|customer|profile|contact|details|email|hosting\.com|upmind|active|edit|view|open|back)$/i.test(v);
  if(!invalidCustomerName(cardName))customerName=cardName;
  // On a client profile, take a name only from the upper-left identity block.
  // Heading/name selectors are restricted to that block, not sidebar navigation.
  if(!customerName){
    const candidates=[...document.querySelectorAll('aside h1,aside h2,aside h3,aside h4,[class*="sidebar" i] h1,[class*="sidebar" i] h2,[class*="sidebar" i] h3,[class*="profile-header" i] [class*="name" i],[class*="client-header" i] [class*="name" i]')]
      .filter(visible).filter(el=>!el.closest('nav,[role="navigation"],.menu,.breadcrumb,[class*="navigation" i]'))
      .map(el=>({value:text(el),rect:el.getBoundingClientRect()}))
      .filter(x=>x.rect.left>=0&&x.rect.left<330&&x.rect.top>=0&&x.rect.top<200&&!invalidCustomerName(x.value));
    candidates.sort((a,b)=>a.rect.top-b.rect.top);
    customerName=candidates[0]?.value||'';
  }
  if(customerName&&clientUrl)put('name',customerName,clientUrl);
  // When syncing from a product detail, use the product destination for the
  // Contact: only inspect the client identity panel, never ticket text,
  // navigation, invoice amounts, external IDs, or arbitrary page numbers.
  const phoneRE=/(?<![\w-])\+?\d[\d\s().-]{7,}\d(?![\w-])/g;
  const normalizePhone=v=>clean(v).replace(/\s+/g,' ');
  const plausiblePhone=v=>{
    const digits=v.replace(/\D/g,'');
    if(digits.length<9||digits.length>15)return false;
    if(/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}|\d{8}-[\da-f]{4}/i.test(v))return false;
    if(/^(\d)\1+$/.test(digits))return false;
    return true;
  };
  const inIdentityPanel=el=>{
    if(!visible(el)||el.closest('nav,[role="navigation"],.menu,.breadcrumb,[class*="navigation" i],.ticket-detail-cell'))return false;
    const r=el.getBoundingClientRect();
    return r.left>=0&&r.left<340&&r.top>=0&&r.top<380;
  };
  let phone='';
  // A tel: link is authoritative, provided it belongs to the profile panel.
  const telLink=[...document.querySelectorAll('a[href^="tel:"]')].find(inIdentityPanel);
  if(telLink){
    try{const value=normalizePhone(decodeURIComponent(telLink.getAttribute('href').slice(4)));
      if(plausiblePhone(value))phone=value;
    }catch{/* malformed URI: ignore */}
  }
  if(!phone){
    // Use short leaf text nodes, preferring a nearby Phone/Mobile/Contact label.
    // Never extract from the entire sidebar, which includes numeric IDs.
    const matches=[];
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node,count=0;
    while((node=walker.nextNode())&&count++<25000){
      const el=node.parentElement;
      if(!el||!inIdentityPanel(el)||el.closest('script,style,textarea,input,[contenteditable="true"]'))continue;
      const raw=clean(node.nodeValue);
      if(!raw||raw.length>65||raw.includes('@'))continue;
      if(/(?:external\s*id|client\s*since|last\s*login|fraudmind|invoice|ticket|order|created|updated|balance|amount|ip\s*address)/i.test(raw))continue;
      const candidates=raw.match(phoneRE)||[];
      for(const candidate of candidates){
        const value=normalizePhone(candidate);
        if(!plausiblePhone(value))continue;
        const context=clean(el.parentElement?.textContent).slice(0,130);
        const label=/\b(?:phone|mobile|telephone|contact|cell|tel|whatsapp)\b/i.test(context);
        // Only accept a bare number when it looks like an international or
        // Bangladeshi phone; otherwise require an explicit phone label.
        const recognizable=/^\+|^01[3-9]\d{8}$|^8801[3-9]\d{8}$/.test(value.replace(/[\s().-]/g,''));
        if(label||recognizable)matches.push({value,score:(label?20:0)+(recognizable?10:0)-el.getBoundingClientRect().top/1000});
      }
    }
    matches.sort((a,b)=>b.score-a.score);
    phone=matches[0]?.value||'';
  }
  if(phone&&clientUrl)put('contact',phone,clientUrl);
  // Client email as requested. On ticket/client pages use the client profile.
  // Client email must always link to the client's own profile, including
  // when bulk syncing from ticket and product detail pages.
  if(email&&clientUrl)put('client',email,clientUrl);
  // Upmind ticket detail invoice card uses a Vue click handler on <a class="u-link">
  // without href. Capture the displayed ID independently of the destination.
  // Never use the ticket subject as a source for the linked invoice.
  const linkedInvoiceCard=[...document.querySelectorAll('.ticket-detail-cell')].find(card=>{
    const content=card.querySelector('.ticket-detail-content');
    return content && /^invoice\s*:?$/i.test(clean(content.querySelector('span')?.textContent));
  });
  let invoiceLinkMissing=false;
  if(linkedInvoiceCard){
    const content=linkedInvoiceCard.querySelector('.ticket-detail-content');
    const a=content?.querySelector('a.u-link, a');
    const id=clean(a?.textContent);
    const missing=/^(?:no related invoice|no invoice|select invoice|none)$/i.test(id);
    if(id && !missing && /^(?:[A-Z]{1,10}-)?INV-\d{3,}$/i.test(id)){
      const href=a?.getAttribute('href');
      const url=href?sameOrigin(href):null;
      // Do not invent the destination. Preserve the invoice ID even if Vue
      // keeps the navigation URL inside its click handler.
      data.invoice={value:id,url:url||'',urlMissing:!url};
      invoiceLinkMissing=!url;
    }
  }
  // Invoice references can be A-INV-1530869, VPX-546436, etc.
  // Only accept a number from the assigned invoice card (not the ticket subject).
  const invoiceIdRE=/\b(?:[A-Z]{1,8}-)?INV-\d{3,}\b|\b[A-Z]{2,12}-\d{3,}\b|\b#\s*\d{3,}\b/i;
  const absentInvoice=/\b(?:no related invoice|no invoice (?:selected|assigned|linked)|select invoice|not assigned)\b/i;
  const invoiceLinks=anchors.filter(a=>/\/(?:invoices?|billing)(?:\/|$)/i.test(new URL(a.url).pathname));
  const invoiceValue=t=>{
    const raw=clean(t);
    if(!raw||raw.length>400||absentInvoice.test(raw))return null;
    const labeled=raw.match(/\binvoice\s*:\s*((?:[A-Z]{1,8}-)?INV-\d{3,}|[A-Z]{2,12}-\d{3,})\b/i);
    return labeled?.[1]||raw.match(invoiceIdRE)?.[0]||null;
  };
  // Locate the small invoice summary card using its label and geometry.
  // Do not use the ticket subject even if it contains an invoice number.
  const invoiceCandidates=[];
  const walkerInvoice=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let invoiceNode,invoiceCount=0;
  while((invoiceNode=walkerInvoice.nextNode())&&invoiceCount++<30000){
    const el=invoiceNode.parentElement;
    if(!el||!visible(el)||el.closest('script,style,textarea,[contenteditable="true"]'))continue;
    const raw=clean(invoiceNode.nodeValue);
    if(!/^invoice\s*:/i.test(raw)&&!/^invoice$/i.test(raw))continue;
    const rect=el.getBoundingClientRect();
    if(ticketPage&&(rect.top<60||rect.top>400))continue;
    for(let ancestor=el,depth=0;ancestor&&depth<5;ancestor=ancestor.parentElement,depth++){
      const t=text(ancestor);
      if(t.length>500)break;
      if(absentInvoice.test(t))break;
      const id=invoiceValue(t);
      if(!id)continue;
      const localLinks=anchors.filter(a=>ancestor.contains(a.el));
      const preferred=localLinks.find(a=>/\/invoices?(?:\/|$)/i.test(new URL(a.url).pathname))||localLinks.find(a=>/invoice/i.test(a.label));
      if(preferred)invoiceCandidates.push({id,url:preferred.url,score:100-depth});
      // Some Upmind invoice cards use a clickable div/button rather than an anchor.
      // If a card is clickable but no link exists, don't invent an invoice URL.
      break;
    }
  }
  invoiceCandidates.sort((a,b)=>b.score-a.score);
  if(!data.invoice&&invoiceCandidates.length)put('invoice',invoiceCandidates[0].id,invoiceCandidates[0].url);
  if(!data.invoice){
    for(const a of invoiceLinks){
      let id=invoiceValue(a.label);
      if(!id){
        for(let el=a.el.parentElement,depth=0;el&&depth<4;el=el.parentElement,depth++){
          const r=el.getBoundingClientRect();
          if(ticketPage&&(r.top<60||r.top>400))break;
          const t=text(el);if(t.length>400||absentInvoice.test(t))break;
          id=invoiceValue(t);if(id)break;
        }
      }
      if(id){put('invoice',id,a.url);break}
    }
  }
  // Invoice detail view: the current URL is authoritative for the link.
  // Prioritize the invoice's own header/details rather than other invoice
  // references in the sidebar, activity feed, or related records.
  if(invoicePage && /\/billing\/invoices\/[^/]+(?:\/view)?\/?$/i.test(path)){
    const invoiceNumberRE=/\b(?:[A-Z]{1,12}-)?INV-\d{3,}\b|\b[A-Z]{2,12}-\d{3,}\b|\b(?:invoice\s*(?:number|no\.?|#)\s*:?\s*)(#?\d{3,})\b/i;
    const hits=[];
    const roots=[...document.querySelectorAll('h1,h2,h3,h4,[role="heading"],.title,.subtitle,dt,dd,th,td,label,[class*="invoice" i],[class*="detail" i]')];
    const candidates=[...new Set(roots)].filter(visible);
    for(const el of candidates.slice(0,1800)){
      if(el.closest('aside,nav,[role="navigation"],script,style,textarea,[contenteditable="true"]'))continue;
      const raw=text(el);
      if(!raw||raw.length>160)continue;
      const match=raw.match(invoiceNumberRE);
      if(!match)continue;
      const id=match[1]||match[0];
      let score=0;
      if(raw===id)score+=30;
      if(/\binvoice\s*(?:number|no\.?|#|id)?\s*[:#]?/i.test(raw))score+=25;
      if(el.matches('h1,h2,h3,h4,[role="heading"],.title,.subtitle'))score+=20;
      const r=el.getBoundingClientRect();
      if(r.top>=0&&r.top<550)score+=15;
      if(r.left>300)score+=10;
      if(el.closest('table,[class*="history" i],[class*="activity" i],[class*="timeline" i]'))score-=25;
      hits.push({id,score});
    }
    // Include direct text nodes, as some Upmind views render the invoice ID
    // as a bare text node inside a generic div.
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node,count=0;
    while((node=walker.nextNode())&&count++<30000){
      const el=node.parentElement;
      if(!el||!visible(el)||el.closest('aside,nav,script,style,textarea,[contenteditable="true"]'))continue;
      const raw=clean(node.nodeValue);
      if(!raw||raw.length>100)continue;
      const match=raw.match(invoiceNumberRE);
      if(!match)continue;
      const id=match[1]||match[0],r=el.getBoundingClientRect();
      let score=(raw===id?35:0)+(r.top>=0&&r.top<550?20:0)+(r.left>300?10:0);
      if(/invoice\s*(?:number|no\.?|#|id)?\s*[:#]?/i.test(raw))score+=20;
      if(el.closest('table,[class*="history" i],[class*="activity" i],[class*="timeline" i]'))score-=25;
      hits.push({id,score});
    }
    hits.sort((a,b)=>b.score-a.score);
    if(hits.length){
      put('invoice',hits[0].id,location.href);
      invoiceLinkMissing=false;
    }
  }
  return {ok:true,data,pageUrl:location.href,invoiceLinkMissing,detected:Object.keys(data),ticketCandidates:candidates.slice(0,3).map(c=>({score:c.score,id:c.id}))};
}