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
