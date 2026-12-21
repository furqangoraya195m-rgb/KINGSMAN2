
/* Kingsman frontend. Cloudflare API contract is isolated here; Worker is not modified. */
const API_URL = 'https://kingsman-api.furqangoraya195m.workers.dev';
let selectedPendingId = null;
let currentArrears = [];
let syncBusy = false;
let installPromptEvent = null;
const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toLocaleString('en-PK',{maximumFractionDigits:2});

function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function newId(){return 'KM-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,7).toUpperCase();}
function updateConnectionStatus(message){let el=$('syncStatus');if(!el){el=document.createElement('div');el.id='syncStatus';el.style.cssText='position:sticky;top:0;z-index:9999;padding:8px;text-align:center;font-weight:700;background:#eee;color:#222';document.body.prepend(el);}el.textContent=message;}
async function updateSyncStatus(){const q=await dbAll('queue');updateConnectionStatus(!navigator.onLine?'OFFLINE — Changes are saved on this device.':q.length?`ONLINE — ${q.length} change(s) waiting to sync.`:'ONLINE — Device is connected.');}
function showTab(id,btn){document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));$(id).classList.add('active');document.querySelectorAll('nav button').forEach(x=>x.classList.remove('active'));if(btn)btn.classList.add('active');if(id==='pending')loadPending();if(id==='summary')loadSummary();}

async function apiRequest(action,data,requestId){
  if(!navigator.onLine)throw new TypeError('Offline');
  const body={action,data,sessionToken:localStorage.getItem('KM_SESSION_TOKEN')||''};if(requestId)body.requestId=requestId;
  const response=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)});
  if(!response.ok)throw new Error('Server error: '+response.status);
  const result=await response.json();
  if(result.authRequired){localStorage.removeItem('KM_SESSION_TOKEN');showPinGate(false);throw new Error(result.error||'Login required.');}
  if(result.success===false)throw new Error(result.error||'Server rejected request.');
  return result;
}
async function enqueue(action,data){const requestId=newId();await dbPut('queue',{requestId,action,data,createdAt:Date.now()});await updateSyncStatus();return requestId;}
async function syncQueue(){if(syncBusy||!navigator.onLine)return;syncBusy=true;try{const q=(await dbAll('queue')).sort((a,b)=>a.createdAt-b.createdAt);for(const item of q){try{await apiRequest(item.action,item.data,item.requestId);await dbDelete('queue',item.requestId);}catch(e){console.warn('Sync paused:',e);break;}}}finally{syncBusy=false;await updateSyncStatus();}}
async function syncBusinessData(){
  if(!navigator.onLine) throw new Error('Internet connection is not available.');
  if(!localStorage.getItem('KM_SESSION_TOKEN')) throw new Error('Please login first.');
  const result=await apiRequest('getOfflineData',{});
  const rows=Array.isArray(result)?result:(result.rows||result.orders||[]);
  await saveOrders(rows);
  updateConnectionStatus(`ONLINE — ${rows.length} order(s) downloaded.`);
  return rows.length;
}
async function uploadAllData(){
  if(!navigator.onLine){alert('Internet connection is not available.');return;}
  if(!localStorage.getItem('KM_SESSION_TOKEN')){alert('Please login first.');return;}
  const rows=await getOrders();
  if(!rows.length){alert('There is no local order data to upload.');return;}
  if(!confirm(`Upload ${rows.length} local order(s) to the server? Existing IDs will be updated, not duplicated.`))return;
  updateConnectionStatus(`UPLOADING — 0 / ${rows.length}`);
  let done=0;
  try{
    for(const row of rows){
      await apiRequest('saveOrder',{row},`manual-upload-${row.ID}`);
      done++;
      updateConnectionStatus(`UPLOADING — ${done} / ${rows.length}`);
    }
    updateConnectionStatus(`UPLOAD COMPLETE — ${done} order(s) sent.`);
    alert(`Upload complete. ${done} order(s) sent.`);
  }catch(e){
    updateConnectionStatus(`UPLOAD STOPPED — ${done} / ${rows.length} sent.`);
    alert(`Upload stopped after ${done} order(s).\n${e.message||e}`);
  }
}
async function downloadAllData(){
  if(!navigator.onLine){alert('Internet connection is not available.');return;}
  if(!localStorage.getItem('KM_SESSION_TOKEN')){alert('Please login first.');return;}
  if(!confirm('Download the latest server data? This will replace the local order list.'))return;
  try{const count=await syncBusinessData();alert(`Download complete. ${count} order(s) saved on this device.`);}
  catch(e){alert('Download failed: '+(e.message||e));}
}
function openSettings(){const modal=$('settingsModal');if(modal)modal.style.display='flex';}
function closeSettings(){const modal=$('settingsModal');if(modal)modal.style.display='none';}
function changeLoginPin(){closeSettings();showChangePin();}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPromptEvent=event;
  const btn=$('installAppBtn');if(btn)btn.hidden=false;
});
window.addEventListener('appinstalled',()=>{installPromptEvent=null;const btn=$('installAppBtn');if(btn)btn.hidden=true;updateConnectionStatus('KINGSMAN APP INSTALLED.');});
async function installApp(){
  if(installPromptEvent){installPromptEvent.prompt();const choice=await installPromptEvent.userChoice;installPromptEvent=null;if(choice?.outcome==='accepted'){$('installAppBtn').hidden=true;}return;}
  alert('If Install is not shown here, open the browser menu (⋮) and choose Install app or Add to Home screen. Make sure the app is opened using HTTPS.');
}
window.addEventListener('online',async()=>{await syncQueue();try{await syncBusinessData();}catch(e){console.warn('Automatic download skipped:',e);}});window.addEventListener('offline',updateSyncStatus);

function getFormRow(){
  const total=Number($('totalAmount').value||0),received=Number($('receivedAmount').value||0);
  if(received>total)throw new Error('Received amount cannot be greater than Total Amount.');
  const oldId=$('editingId').value;
  return {
    ID:oldId||newId(),Timestamp:oldId?undefined:new Date().toISOString(),Date:$('date').value||today(),
    'Customer Name':$('customerName').value.trim(),'Contact No':$('customerPhone').value.trim(),Address:$('customerAddress').value.trim(),
    Lambai:$('lambai').value.trim(),Bazu:$('bazu').value.trim(),Teera:$('teera').value.trim(),Gala:$('gala').value.trim(),Shirt:$('shirt').value.trim(),Chati:$('chati').value.trim(),Qamar:$('qamar').value.trim(),Shalwar:$('shalwar').value.trim(),Paincha:$('paincha').value.trim(),Tafseel:$('tafseel').value.trim(),
    'Front Jaib':$('frontJaib').checked?'Yes':'No','Shalwar Jaib':$('shalwarJaib').checked?'Yes':'No','Side Jaib':$('sideJaib').value,
    'Order Receiving Date':$('orderReceivingDate').value||today(),'Expected Delivery Date':$('deliveryDate').value,
    Ready:'No',Delivered:'No','Total Amount':total,Received:received,Arrears:total-received
  };
}
function updateArrears(){const total=Number($('totalAmount').value||0),received=Number($('receivedAmount').value||0);$('arrears').value=Math.max(0,total-received);}
['totalAmount','receivedAmount'].forEach(id=>$(id).addEventListener('input',updateArrears));
async function saveOrder(){
  try{
    const row=getFormRow();if(!row['Customer Name'])throw new Error('Enter customer name.');if(!row['Expected Delivery Date'])throw new Error('Select expected delivery date.');
    const existing=$('editingId').value?await getOrder($('editingId').value):null;
    if(existing){row.Timestamp=existing.Timestamp;row.Ready=existing.Ready;row.Delivered=existing.Delivered;}
    await putOrder(row);
    const action='saveOrder',data={row};
    let queued=false;
    try{await apiRequest(action,data,newId());}catch(e){if(!navigator.onLine||e instanceof TypeError){await enqueue(action,data);queued=true;}else{console.warn('Server save failed; kept locally:',e);await enqueue(action,data);queued=true;}}
    $('saveMessage').textContent=queued?'Saved on this device. It will sync when connection is available.':'Order saved successfully.';
    resetForm(false);await updateSyncStatus();
  }catch(e){alert(e.message||String(e));}
}
function resetForm(clearMessage=true){$('editingId').value='';$('formHeading').textContent='New Order';$('customerName').value='';$('customerPhone').value='';$('customerAddress').value='';['lambai','bazu','teera','gala','shirt','chati','qamar','shalwar','paincha','tafseel'].forEach(id=>$(id).value='');$('frontJaib').checked=false;$('shalwarJaib').checked=false;$('sideJaib').value='0';$('date').value=today();$('orderReceivingDate').value=today();$('deliveryDate').value='';$('totalAmount').value='0';$('receivedAmount').value='0';updateArrears();if(clearMessage)$('saveMessage').textContent='';}
function fillForm(r){$('editingId').value=r.ID;$('formHeading').textContent='Edit Order — '+r.ID;$('customerName').value=r['Customer Name'];$('customerPhone').value=r['Contact No'];$('customerAddress').value=r.Address;$('date').value=r.Date;$('orderReceivingDate').value=r['Order Receiving Date'];$('deliveryDate').value=r['Expected Delivery Date'];const map={lambai:'Lambai',bazu:'Bazu',teera:'Teera',gala:'Gala',shirt:'Shirt',chati:'Chati',qamar:'Qamar',shalwar:'Shalwar',paincha:'Paincha',tafseel:'Tafseel'};Object.entries(map).forEach(([id,key])=>$(id).value=r[key]??'');$('frontJaib').checked=String(r['Front Jaib']).toLowerCase()==='yes';$('shalwarJaib').checked=String(r['Shalwar Jaib']).toLowerCase()==='yes';$('sideJaib').value=r['Side Jaib'];$('totalAmount').value=r['Total Amount'];$('receivedAmount').value=r.Received;updateArrears();showTab('new',document.querySelector('nav button'));window.scrollTo({top:0,behavior:'smooth'});}

let searchTimer;
function searchNow(){clearTimeout(searchTimer);searchTimer=setTimeout(async()=>{const q=$('searchBox').value.trim().toLowerCase();const box=$('searchResults');if(!q){box.innerHTML='';return;}const rows=await getOrders();const found=rows.filter(r=>[r.ID,r['Customer Name'],r['Contact No']].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,20);box.innerHTML=found.length?found.map(r=>`<div class="card search-result"><b>${esc(r['Customer Name'])}</b> — ${esc(r.ID)}<br><small>${esc(r['Contact No'])} · ${esc(r['Order Receiving Date'])} · Balance Rs. ${money(r.Arrears)}</small><div class="actions"><button class="btn gold" onclick="editOrder('${esc(r.ID)}')">Open / Edit</button></div></div>`).join(''):'<p class="muted">No matching order.</p>';},180);}
async function editOrder(id){const r=await getOrder(id);if(r)fillForm(r);}
async function loadPending(){
  const rows=(await getOrders()).filter(r=>r.Delivered!=='Yes').sort((a,b)=>String(a['Expected Delivery Date']).localeCompare(String(b['Expected Delivery Date'])));
  $('pendingList').innerHTML=rows.length?rows.map(r=>`<div class="order-chip ${selectedPendingId===r.ID?'selected':''}" onclick="selectPending('${esc(r.ID)}')"><b>${esc(r['Customer Name'])}</b><span class="chip-line">ID: ${esc(r.ID)}</span><span class="chip-line">Delivery: ${esc(r['Expected Delivery Date'])}</span><span class="chip-status">${r.Ready==='Yes'?'READY':'PENDING'}</span><span class="chip-balance">Balance: Rs. ${money(r.Arrears)}</span></div>`).join(''):'<p class="muted">No pending orders.</p>';
  if(selectedPendingId&&rows.some(r=>r.ID===selectedPendingId))selectPending(selectedPendingId);else {$('pendingDetails').innerHTML='<p class="muted">Select an order to view details.</p>';selectedPendingId=null;}
}
function yesNo(value){
  if(value===true||value===1)return 'Yes';
  const v=String(value??'').trim().toLowerCase();
  return ['yes','true','1','checked'].includes(v)?'Yes':'No';
}
function hasMeasurementValue(value){
  if(value===null||value===undefined)return false;
  const v=String(value).trim();
  if(!v)return false;
  return !/^[-+]?0+(?:\.0+)?(?:\s*(?:in|inch|inches|cm|mm))?$/i.test(v);
}

/* Updated Pending Order Details */
async function selectPending(id){
  selectedPendingId=id;
  const r=await getOrder(id);
  if(!r)return;

  const labels=[
    ['Lambai','Lambai'],
    ['Bazu','Bazu'],
    ['Teera','Teera'],
    ['Gala','Gala'],
    ['Shirt','Shirt'],
    ['Chati','Chati'],
    ['Qamar','Qamar'],
    ['Shalwar','Shalwar'],
    ['Paincha','Paincha']
  ];

  const measures=labels
    .filter(([k])=>hasMeasurementValue(r[k]))
    .map(([k,l])=>`
      <div class="detail-measure">
        <span>${l}</span>
        <b>${esc(r[k])}</b>
      </div>
    `).join('');

  const tafseel=String(
    r.Tafseel??r.Details??r.details??r.detail??r.description??''
  ).trim();

  const frontJaib=yesNo(r['Front Jaib']??r.frontPocket);
  const shalwarJaib=yesNo(r['Shalwar Jaib']??r.shalwarPocket);
  const sideJaib=String(r['Side Jaib']??r.sidePocketQty??'0').trim();

  const pocketItems=[
    frontJaib==='Yes'?`
      <div class="detail-measure">
        <span>Front Jaib</span>
        <b>Yes</b>
      </div>
    `:'',
    shalwarJaib==='Yes'?`
      <div class="detail-measure">
        <span>Shalwar Jaib</span>
        <b>Yes</b>
      </div>
    `:'',
    Number(sideJaib)>0?`
      <div class="detail-measure">
        <span>Side Jaibs</span>
        <b>${esc(sideJaib)}</b>
      </div>
    `:''
  ].filter(Boolean).join('');

  $('pendingDetails').innerHTML=`
    <div class="card">
      <h2>Order Details</h2>
      <b>${esc(r['Customer Name'])}</b><br>
      Contact: ${esc(r['Contact No'])}<br>
      Address: ${esc(r.Address)}<br>
      Order ID: ${esc(r.ID)}<br>
      Order Date: ${esc(r.Date)}<br>
      Received Date: ${esc(r['Order Receiving Date'])}<br>
      Expected Delivery: ${esc(r['Expected Delivery Date'])}<br>
      Total: Rs. ${money(r['Total Amount'])}<br>
      Received: Rs. ${money(r.Received)}<br>
      Arrears: Rs. ${money(r.Arrears)}<br>
      Ready: ${esc(yesNo(r.Ready))} ·
      Delivered: ${esc(yesNo(r.Delivered))}
    </div>

    <div class="measure-card">
      <h3>Measurements</h3>

      <div class="detail-grid">
        ${measures||'<p class="muted">No measurements entered.</p>'}
      </div>

      ${pocketItems?`
        <div class="pocket-details">
          ${pocketItems}
        </div>
      `:''}

      <div class="tafseel-details">
        <h3>Detail</h3>
        <p>${tafseel?esc(tafseel).replace(/\n/g,'<br>'):' '}</p>
      </div>
    </div>

    <div class="actions">
      <button class="btn gold" onclick="setReady('${esc(r.ID)}')">
        ${r.Ready==='Yes'?'Unmark Ready':'Mark Ready'}
      </button>
      <button class="btn green" onclick="setDelivered('${esc(r.ID)}')">Mark Delivered</button>
      <button class="btn" onclick="receivePayment('${esc(r.ID)}')">Receive Payment</button>
      <button class="btn" onclick="editOrder('${esc(r.ID)}')">Edit Order</button>
      <button class="btn" onclick="sendOrderWhatsApp('${esc(r.ID)}')">WhatsApp</button>
      <button class="btn danger" onclick="deleteOrder('${esc(r.ID)}')">Delete Order</button>
    </div>
  `;
}

async function deleteOrder(id){
  const r=await getOrder(id);if(!r)return;
  if(!confirm(`Delete order ${r.ID} (${r['Customer Name']})? This cannot be undone.`))return;
  await dbDelete('orders',id);
  // Remove any queued saves/updates for this ID before queuing the deletion.
  const queue=await dbAll('queue');
  for(const item of queue){if(item.data?.id===id||item.data?.row?.ID===id)await dbDelete('queue',item.requestId);}
  let queued=false;
  try{await apiRequest('deleteOrder',{id},newId());}
  catch(e){await enqueue('deleteOrder',{id});queued=true;}
  selectedPendingId=null;await loadPending();await updateSyncStatus();
  alert(queued?'Order deleted from this device. Server deletion will sync when supported/connected.':'Order deleted successfully.');
}
async function updateRow(id,patch,action){let r=await getOrder(id);if(!r)return;r={...r,...patch};r.Arrears=Math.max(0,Number(r['Total Amount'])-Number(r.Received));await putOrder(r);let queued=false;try{await apiRequest(action,{id,row:r},newId());}catch(e){await enqueue(action,{id,row:r});queued=true;}await loadPending();if(queued)alert('Saved on this device; will sync later.');}
async function setReady(id){const r=await getOrder(id);await updateRow(id,{Ready:r.Ready==='Yes'?'No':'Yes'},'changeOrderStatus');}
async function setDelivered(id){await updateRow(id,{Delivered:'Yes'},'changeOrderStatus');}
async function receivePayment(id){const r=await getOrder(id);const amount=Number(prompt('Payment received (Rs.):','')||0);if(!amount)return;if(amount<0||amount>Number(r.Arrears)){alert('Enter an amount up to Rs. '+r.Arrears);return;}await updateRow(id,{Received:Number(r.Received)+amount},'addPayment');}
function whatsappNumber(r){let p=String(r['Contact No']||'').replace(/\D/g,'');if(p.startsWith('0'))p='92'+p.slice(1);if(p.length===10&&p.startsWith('3'))p='92'+p;return p.length===12&&p.startsWith('92')?p:null;}
function sendOrderWhatsApp(id){getOrder(id).then(r=>{if(!r)return;const p=whatsappNumber(r);if(!p)return alert('Invalid mobile number.');const msg=r.Ready==='Yes'?`Dear ${r['Customer Name']}, your Kingsman order ${r.ID} is ready. You can collect it now. Expected delivery: ${r['Expected Delivery Date']}. Thank you.`:`Dear ${r['Customer Name']}, we have received your order ${r.ID} at Kingsman. Your order is currently in process. Expected delivery: ${r['Expected Delivery Date']}. Thank you.`;window.open('https://wa.me/'+p+'?text='+encodeURIComponent(msg),'_blank');});}
function sendPaymentWhatsApp(id){getOrder(id).then(r=>{if(!r)return;const balance=Number(r.Arrears)||0;if(balance<=0)return alert('Is order ki koi payment pending nahi hai.');const p=whatsappNumber(r);if(!p)return alert('Invalid mobile number.');const msg=`Dear ${r['Customer Name']}, this is a gentle reminder from Kingsman regarding your order ${r.ID}. Your outstanding payment is Rs. ${money(balance)}. Kindly deposit the pending amount at your earliest convenience. Thank you.`;window.open('https://wa.me/'+p+'?text='+encodeURIComponent(msg),'_blank');});}
async function loadSummary(){const from=$('fromDate').value||'0000-01-01',to=$('toDate').value||'9999-12-31';const rows=await getOrders();const period=rows.filter(r=>r.Date>=from&&r.Date<=to);const delivered=period.filter(r=>r.Delivered==='Yes');const outstanding=rows.filter(r=>Number(r.Arrears)>0);currentArrears=outstanding;$('summaryResult').innerHTML=`<div class="statgrid"><div class="stat"><span>Orders Booked</span><b>${period.length}</b></div><div class="stat"><span>Delivered Orders</span><b>${delivered.length}</b></div><div class="stat"><span>Total Value</span><b>Rs. ${money(period.reduce((s,r)=>s+Number(r['Total Amount']),0))}</b></div><div class="stat"><span>Received</span><b>Rs. ${money(period.reduce((s,r)=>s+Number(r.Received),0))}</b></div><div class="stat"><span>Total Arrears</span><b>Rs. ${money(rows.reduce((s,r)=>s+Number(r.Arrears),0))}</b></div></div><h3>Payment Pending — All Orders</h3><div id="arrearsList"></div>`;filterArrears();}
function filterArrears(){const box=$('arrearsSearch'),list=$('arrearsList');if(!list)return;const q=String(box?.value||'').toLowerCase();const found=currentArrears.filter(r=>!q||r['Customer Name'].toLowerCase().includes(q)||r['Contact No'].toLowerCase().includes(q));list.innerHTML=found.length?found.map(r=>`<div class="arrears-card"><b>${esc(r['Customer Name'])}</b><div class="arrears-row"><span>Contact</span><strong>${esc(r['Contact No'])}</strong></div><div class="arrears-row"><span>Order ID</span><strong>${esc(r.ID)}</strong></div><div class="arrears-amount">Arrears: Rs. ${money(r.Arrears)}</div><div class="actions"><button class="btn green" onclick="receivePayment('${esc(r.ID)}')">Receive Payment</button><button class="btn" onclick="sendPaymentWhatsApp('${esc(r.ID)}')">WhatsApp Payment Reminder</button></div></div>`).join(''):'<p class="muted">No outstanding delivered orders.</p>';}
function showError(e){alert(e?.message||String(e));}

/* Startup defaults */
$('date').value=today();$('orderReceivingDate').value=today();$('fromDate').value=today().slice(0,8)+'01';$('toDate').value=today();updateArrears();
openDB().then(updateSyncStatus).catch(showError);
