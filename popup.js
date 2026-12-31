'use strict';
const $ = id => document.getElementById(id);
const DEFAULT_LABELS = ['Brand','Client','Ticket','Invoice','Product'];
const DEFAULT_TEMPLATES = {
'Hosting.com Support': DEFAULT_LABELS,
'Verpex Support': DEFAULT_LABELS,
'Billing Issue': ['Brand','Client','Ticket','Invoice','Payment','Notes'],
'Technical Support': ['Brand','Client','Ticket','Product','Domain'],
'Domain Issue': ['Brand','Client','Ticket','Domain','Invoice','Status']
};
const initial = () => ({theme:'light',brands:['Hosting.com','Verpex'],selectedBrand:'Hosting.com',selectedTemplate:'Hosting.com Support',templates:Object.fromEntries(Object.entries(DEFAULT_TEMPLATES).map(([name,labels])=>[name,labels.map((label,i)=>({id:crypto.randomUUID(),label,value:label==='Brand'?'Hosting.com':'',url:''}))])),fields:[]});
let state;
let saveTimer;
let draggedId=null;
const clone = x=>JSON.parse(JSON.stringify(x));
const blank = (label='',value='',url='')=>({id:crypto.randomUUID(),label,value,url});
const safeURL = raw => {const s=raw.trim();if(!s)return '';try{const u=new URL(/^[a-zA-Z][\w+.-]*:/.test(s)?s:`https://${s}`);return ['https:','http:'].includes(u.protocol)&&u.hostname?u.href:null}catch{return null}};
const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&','<':'<','>':'>','"':'"',"'":'''}[c]));
const activeFields=()=>state.fields.filter(f=>f.label.trim()&&f.value.trim());
const plainText=()=>activeFields().map(f=>`${f.label.trim()}: ${f.value}`).join('\n');
const richHTML=()=>activeFields().map(f=>{const label=escapeHTML(f.label.trim());const value=escapeHTML(f.value);const url=safeURL(f.url);return `
${label}: ${f.url.trim()&&url?`${value}`:value}
`}).join('');
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>chrome.storage.local.set({state}),160)}
function message(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error)}
function renderSelectors(){const template=$('template');template.replaceChildren();Object.keys(state.templates).forEach(name=>template.add(new Option(name,name)));template.value=state.selectedTemplate;$('delete-template').disabled=Object.hasOwn(DEFAULT_TEMPLATES,state.selectedTemplate);const brand=$('brand');brand.replaceChildren();state.brands.forEach(name=>brand.add(new Option(name,name)));brand.value=state.selectedBrand}
function updatePreview(){const target=$('preview');target.replaceChildren();const fields=activeFields();$('line-count').textContent=`${fields.length} line${fields.length===1?'':'s'}`;if(!fields.length){const empty=document.createElement('span');empty.className='empty';empty.textContent='Enter values to preview your note.';target.append(empty);return}fields.forEach(f=>{const div=document.createElement('div');div.append(document.createTextNode(`${f.label.trim()}: `));const url=safeURL(f.url);if(f.url.trim()&&url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=f.value;div.append(a)}else div.append(document.createTextNode(f.value));target.append(div)})}
function renderFields(){const container=$('fields');container.replaceChildren();state.fields.forEach(f=>{const row=document.createElement('div');row.className='field-row';row.draggable=true;row.dataset.id=f.id;const handle=document.createElement('button');handle.className='handle';handle.textContent='⠿';handle.title='Drag to reorder';handle.setAttribute('aria-label',`Reorder ${f.label}`);row.append(handle);
for(const key of ['label','value','url']){const input=document.createElement('input');input.type='text';input.value=f[key];input.placeholder=key==='label'?'Label':key==='value'?'Text':'https://…';input.setAttribute('aria-label',`${f.label||'New field'} ${key}`);input.spellcheck=key!=='url';if(key==='url'&&f.url.trim()&&!safeURL(f.url)){input.classList.add('invalid');input.title='Enter a valid HTTP or HTTPS URL'}input.addEventListener('input',()=>{f[key]=input.value;if(key==='url'){const bad=!!f.url.trim()&&!safeURL(f.url);input.classList.toggle('invalid',bad);input.title=bad?'Enter a valid HTTP or HTTPS URL':''}updatePreview();scheduleSave()});row.append(input)}const actions=document.createElement('div');actions.className='field-actions';const sync=document.createElement('button');sync.className='sync-one';sync.textContent='↻';sync.title=`Sync ${f.label || 'field'} from current tab`;sync.setAttribute('aria-label',`Sync ${f.label || 'field'} from current tab`);sync.addEventListener('click',()=>syncField(f.id,sync));actions.append(sync);const remove=document.createElement('button');remove.className='remove';remove.textContent='×';remove.title=`Remove ${f.label}`;remove.setAttribute('aria-label',`Remove ${f.label}`);remove.addEventListener('click',()=>{state.fields=state.fields.filter(x=>x.id!==f.id);renderFields();updatePreview();scheduleSave()});actions.append(remove);row.append(actions);
row.addEventListener('dragstart',e=>{if(e.target instanceof HTMLInputElement){e.preventDefault();return}draggedId=f.id;row.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',f.id)});row.addEventListener('dragover',e=>{e.preventDefault();row.classList.add('drag-over')});row.addEventListener('dragleave',()=>row.classList.remove('drag-over'));row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('drag-over');if(!draggedId||draggedId===f.id)return;const from=state.fields.findIndex(x=>x.id===draggedId),to=state.fields.findIndex(x=>x.id===f.id);if(from<0||to<0)return;state.fields.splice(to,0,state.fields.splice(from,1)[0]);renderFields();updatePreview();scheduleSave()});row.addEventListener('dragend',()=>{draggedId=null;document.querySelectorAll('.field-row').forEach(el=>el.classList.remove('dragging','drag-over'))});container.append(row)})}
function render(){document.body.classList.toggle('dark',state.theme==='dark');renderSelectors();renderFields();updatePreview()}
function setBrand(name){state.selectedBrand=name;let f=state.fields.find(x=>x.label.trim().toLowerCase()==='brand');if(!f){f=blank('Brand',name);state.fields.unshift(f)}else f.value=name;render();scheduleSave()}
async function copy(rich){const invalid=activeFields().find(f=>f.url.trim()&&!safeURL(f.url));if(rich&&invalid){message(`Invalid URL in ${invalid.label}. Fix it before copying.`,true);return}const plain=plainText();if(!plain){message('Enter at least one value first.',true);return}try{if(rich){if(!navigator.clipboard?.write||!window.ClipboardItem)throw new Error('Rich clipboard is unavailable in this browser.');await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([richHTML()],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})])}else await navigator.clipboard.writeText(plain);message(rich?'Formatted text copied with hyperlinks!':'Plain text copied!')}catch(e){message(`Copy failed: ${e.message}`,true)}}
async function readCurrentTab(){
const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
if(!tab?.id||!/^https:\/\//i.test(tab.url||''))throw new Error('Open a secure Upmind admin page first.');
const host=new URL(tab.url).hostname.toLowerCase();
if(!(host==='admin.hosting.com'||host==='my.hosting.com'||host==='upmind.com'||host.endsWith('.upmind.com')))throw new Error('Only Hosting.com / Upmind tabs are supported.');
const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:extractUpmindData});
const info=result?.[0]?.result;
if(!info?.ok)throw new Error(info?.reason||'Unable to read this page.');
return info;
}
function syncUpdates(info,onlyId=null){
const changes=[];
for(const f of state.fields){
if(onlyId&&f.id!==onlyId)continue;
const key=f.label.trim().toLowerCase();
// Custom numbered aliases (Invoice 2, Invoice #3, Invoice-4) sync as Invoice.
// Match only the full label so unrelated custom fields are unaffected.
const canonicalKey=/^invoice(?:\s*[#-]?\s*\d+)$/i.test(key) ? 'invoice' : key;
const match=info.data[canonicalKey];
if(!match){
if(onlyId&&!['ticket','client','name','contact','product','service','invoice'].includes(canonicalKey)&&f.value.trim()){
changes.push({f,value:f.value,url:info.pageUrl});
}
continue;
}
const nextUrl=match.urlMissing ? f.url : match.url;
if(f.value!==match.value||f.url!==nextUrl)changes.push({f,value:match.value,url:nextUrl});
}
if(!changes.length){message(onlyId?'No matching value found on this page, or field already up to date.':'No new ticket, client, product or invoice data found on this page.',true);return}
const overwrites=changes.filter(c=>(c.f.value&&c.f.value!==c.value)||(c.f.url&&c.f.url!==c.url));
if(overwrites.length&&!confirm(`Replace existing values for: ${overwrites.map(c=>c.f.label).join(', ')}?\n\nOnly these fields will be updated.`)){message('Sync canceled. Existing data preserved.');return}
for(const c of changes){c.f.value=c.value;c.f.url=c.url}
renderFields();updatePreview();scheduleSave();
message(`Synced: ${changes.map(c=>c.f.label).join(', ')}.${info.invoiceLinkMissing?' Invoice ID found, but Upmind does not expose its link in the card HTML; existing URL retained.':''} Verify the results before copying.`,info.invoiceLinkMissing);
}
async function syncField(id,button){button.disabled=true;try{syncUpdates(await readCurrentTab(),id)}catch(e){message(`Sync failed: ${e.message}`,true)}finally{button.disabled=false}}
async function syncAll(){const button=$('sync-current');button.disabled=true;try{syncUpdates(await readCurrentTab())}catch(e){message(`Sync failed: ${e.message}`,true)}finally{button.disabled=false}}
async function init(){await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});const saved=await chrome.storage.local.get('state');state=saved.state&&Array.isArray(saved.state.fields)&&saved.state.templates? saved.state:initial();for(const name of ['Hosting.com Support','Verpex Support','Technical Support']){if(Array.isArray(state.templates[name]))state.templates[name]=state.templates[name].filter(f=>f.label.trim().toLowerCase()!=='service'||f.value.trim()||f.url.trim())}state.fields=state.fields.filter(f=>f.label.trim().toLowerCase()!=='service'||f.value.trim()||f.url.trim());if(!state.fields.length)state.fields=clone(state.templates[state.selectedTemplate]||state.templates['Hosting.com Support']);render();scheduleSave();$('sync-current').addEventListener('click',syncAll);$('theme').addEventListener('click',()=>{state.theme=state.theme==='dark'?'light':'dark';render();scheduleSave()});$('add-field').addEventListener('click',()=>{state.fields.push(blank());renderFields();updatePreview();scheduleSave();const inputs=$('fields').lastElementChild?.querySelectorAll('input');inputs?.[0]?.focus()});$('template').addEventListener('change',e=>{state.selectedTemplate=e.target.value;state.fields=clone(state.templates[state.selectedTemplate]).map(f=>({...f,id:crypto.randomUUID()}));const brand=state.fields.find(f=>f.label.toLowerCase()==='brand');if(brand)brand.value=state.selectedBrand;render();scheduleSave()});$('brand').addEventListener('change',e=>setBrand(e.target.value));$('add-brand').addEventListener('click',()=>{const name=prompt('New brand name:')?.trim();if(!name)return;if(!state.brands.some(x=>x.toLowerCase()===name.toLowerCase()))state.brands.push(name);setBrand(state.brands.find(x=>x.toLowerCase()===name.toLowerCase()))});$('save-template').addEventListener('click',()=>{const name=prompt('Template name:')?.trim();if(!name)return;if(Object.hasOwn(state.templates,name)&&!confirm(`Overwrite template "${name}"?`))return;state.templates[name]=clone(state.fields);state.selectedTemplate=name;renderSelectors();scheduleSave();message('Template saved.')});$('delete-template').addEventListener('click',()=>{if(Object.hasOwn(DEFAULT_TEMPLATES,state.selectedTemplate))return;if(!confirm(`Delete template "${state.selectedTemplate}"?`))return;delete state.templates[state.selectedTemplate];state.selectedTemplate='Hosting.com Support';renderSelectors();scheduleSave();message('Template deleted.')});$('copy-rich').addEventListener('click',()=>copy(true));$('copy-plain').addEventListener('click',()=>copy(false));$('clear-values').addEventListener('click',()=>{state.fields.forEach(f=>{f.value=f.label.trim().toLowerCase()==='brand'?state.selectedBrand:'';f.url='' });renderFields();updatePreview();scheduleSave();message('Values and URLs cleared.')});$('reset').addEventListener('click',()=>{if(!confirm('Restore default templates, brands, and fields?'))return;state=initial();state.fields=clone(state.templates[state.selectedTemplate]);render();scheduleSave();message('Defaults restored.')});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();copy(true)}})}
// Transaction generator is entirely local; it never reads or submits banking information to a server.
const TX_MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const txInputs=['tx-type','tx-account','tx-bank','tx-custom-bank','tx-reference','tx-date','tx-ticket'];
const TX_DRAFT_KEY='transactionDraftV1';
const TX_TAB_KEY='activePopupTabV1';
// Persist on each edit, not after a debounce: Chrome destroys action popups on blur.
function txSaveDraft(){
const draft=Object.fromEntries(txInputs.map(id=>[id,$(id).value]));
void chrome.storage.local.set({[TX_DRAFT_KEY]:draft});
}
function txFormatDate(raw){
const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(raw||'');
if(!match)return null;
const y=Number(match[1]),m=Number(match[2]),d=Number(match[3]);
const date=new Date(Date.UTC(y,m-1,d));
if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return null;
return `${String(d).padStart(2,'0')}_${TX_MONTHS[m-1]}_${String(y).slice(-2)}`;
}
function txToken(raw){return String(raw||'').trim().replace(/\s+/g,'_')}
function txBuild(){
const type=$('tx-type').value,bank=$('tx-bank').value,account=$('tx-account').value;
const ref=txToken($('tx-reference').value),ticket=txToken($('tx-ticket').value).toUpperCase();
const date=txFormatDate($('tx-date').value);
if(!date)return {error:'Select a valid payment date.'};
if(!/^[A-Z]{2,10}-\d{1,10}-\d{1,10}$/.test(ticket))return {error:'Enter a ticket ID such as SGU-515-89182.'};
if(type==='cheque'&&!ref)return {error:'Enter the cheque number.'};
if(ref&&!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(ref))return {error:'Reference must contain letters, numbers, dots, hyphens, or underscores only.'};
const bankId=bank==='ebl'?'EBL':bank==='asia'?'Bank_ASIA':txToken($('tx-custom-bank').value);
if(!['','EySoft','EyHost'].includes(account))return {error:'Select a valid account / brand.'};
if(!bankId||!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(bankId))return {error:'Enter a valid bank identifier.'};
const label=type==='cheque'?'Cheq_Deposit':'Bank_Transfer';
const refPart=ref||(type==='transfer'?'00':'');
// Bank Asia's documented prefix places the reference after the bank name.
const accountPart=account?`${account}_`:'';
const value=bank==='asia'?`${label}_on_${accountPart}${bankId}_${refPart}_${date}_Ticket_${ticket}`:`${label}_${refPart}_on_${accountPart}${bankId}_${date}_Ticket_${ticket}`;
return {value};
}
function txRender(){
$('tx-custom-wrap').hidden=$('tx-bank').value!=='custom';
$('tx-reference-label').firstChild.textContent=$('tx-type').value==='cheque'?'Cheque number':'Reference number (optional; defaults to 00)';
const result=txBuild();
$('tx-output').textContent=result.value||'Fill in the details above.';
$('tx-output').classList.toggle('invalid',!!result.error);
$('tx-error').textContent=result.error||'';
$('tx-copy').disabled=$('tx-to-field').disabled=!result.value;
return result;
}
function txSelectTab(tab){
void chrome.storage.local.set({[TX_TAB_KEY]:tab});
const formatter=tab==='formatter';
$('panel-formatter').hidden=!formatter;$('panel-transaction').hidden=formatter;
for(const name of ['formatter','transaction']){const el=$('tab-'+name);el.classList.toggle('active',name===tab);el.setAttribute('aria-selected',String(name===tab))}
}
async function txInit(){
const now=new Date();const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
const saved=await chrome.storage.local.get([TX_DRAFT_KEY,TX_TAB_KEY]);
const draft=saved[TX_DRAFT_KEY];
if(draft&&typeof draft==='object'&&!Array.isArray(draft)){
for(const id of txInputs){
const value=draft[id];
if(typeof value!=='string')continue;
const el=$(id);
if(el.tagName==='SELECT'&&![...el.options].some(opt=>opt.value===value))continue;
el.value=value;
}
}else $('tx-date').value=local;
txSelectTab(saved[TX_TAB_KEY]==='transaction'?'transaction':'formatter');
$('tab-formatter').addEventListener('click',()=>txSelectTab('formatter'));
$('tab-transaction').addEventListener('click',()=>{txSelectTab('transaction');txRender()});
txInputs.forEach(id=>{
$(id).addEventListener('input',()=>{txSaveDraft();txRender()});
$(id).addEventListener('change',()=>{txSaveDraft();txRender()});
});
$('tx-copy').addEventListener('click',async()=>{const r=txBuild();if(!r.value)return txRender();try{await navigator.clipboard.writeText(r.value);message('Transaction ID copied.')}catch(e){message('Copy failed: '+e.message,true)}});
$('tx-to-field').addEventListener('click',()=>{const r=txBuild();if(!r.value)return txRender();let f=state.fields.find(f=>f.label.trim().toLowerCase()==='transaction id');if(f&&f.value&&f.value!==r.value&&!confirm('Replace existing Transaction ID field value?'))return;if(!f){f=blank('Transaction ID');state.fields.push(f)}f.value=r.value;f.url='';renderFields();updatePreview();scheduleSave();txSelectTab('formatter');message('Transaction ID added to formatter.')});
txRender();
}
init().then(txInit).catch(e=>message(`Initialization error: ${e.message}`,true));