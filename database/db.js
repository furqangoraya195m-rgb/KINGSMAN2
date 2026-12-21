
/* Kingsman single-row local database.
   Existing local orders are never cleared by automatic downloads. */

const DB_NAME = 'KingsManOfflineDB';
const DB_VERSION = 3;

const ORDER_HEADERS = [
  'ID','Timestamp','Date','Customer Name','Contact No','Address',
  'Lambai','Bazu','Teera','Gala','Shirt','Chati','Qamar','Shalwar',
  'Paincha','Tafseel','Front Jaib','Shalwar Jaib','Side Jaib',
  'Order Receiving Date','Expected Delivery Date','Ready','Delivered',
  'Total Amount','Received','Arrears'
];

function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);

    request.onupgradeneeded=()=>{
      const db=request.result;

      if(!db.objectStoreNames.contains('queue'))
        db.createObjectStore('queue',{keyPath:'requestId'});

      if(!db.objectStoreNames.contains('cache'))
        db.createObjectStore('cache',{keyPath:'key'});

      if(!db.objectStoreNames.contains('businessData'))
        db.createObjectStore('businessData',{keyPath:'id'});

      if(!db.objectStoreNames.contains('orders'))
        db.createObjectStore('orders',{keyPath:'ID'});
    };

    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

async function dbPut(storeName,value){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,'readwrite');
    tx.objectStore(storeName).put(value);

    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error);};
  });
}

async function dbGet(storeName,key){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const req=db.transaction(storeName,'readonly')
      .objectStore(storeName).get(key);

    req.onsuccess=()=>{db.close();resolve(req.result);};
    req.onerror=()=>{db.close();reject(req.error);};
  });
}

async function dbAll(storeName){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const req=db.transaction(storeName,'readonly')
      .objectStore(storeName).getAll();

    req.onsuccess=()=>{db.close();resolve(req.result||[]);};
    req.onerror=()=>{db.close();reject(req.error);};
  });
}

async function dbDelete(storeName,key){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,'readwrite');
    tx.objectStore(storeName).delete(key);

    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error);};
  });
}

/*
  SAFE SAVE:
  - New server orders are added.
  - Existing local orders are NOT overwritten.
  - Local orders are NOT deleted.
*/
async function saveOrders(rows){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const tx=db.transaction('orders','readwrite');
    const store=tx.objectStore('orders');

    (rows||[]).forEach(row=>{
      const normalized=normalizeOrder(row);

      if(!normalized || !normalized.ID) return;

      const request=store.get(normalized.ID);

      request.onsuccess=()=>{
        // Keep the existing local record.
        if(!request.result){
          store.put(normalized);
        }
      };
    });

    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error);};
    tx.onabort=()=>{db.close();reject(tx.error);};
  });
}

async function getOrders(){
  return (await dbAll('orders')).map(normalizeOrder);
}

async function getOrder(id){
  return normalizeOrder(await dbGet('orders',id));
}

async function putOrder(row){
  await dbPut('orders',normalizeOrder(row));
}

function normalizeOrder(row){
  if(!row) return null;

  return {
    ID:String(row.ID ?? row.id ?? ''),
    Timestamp:row.Timestamp ?? row.timestamp ?? '',
    Date:row.Date ?? row.date ?? '',
    'Customer Name':row['Customer Name'] ?? row.name ?? '',
    'Contact No':row['Contact No'] ?? row.phone ?? '',
    Address:row.Address ?? row.address ?? '',
    Lambai:row.Lambai ?? row.lambai ?? '',
    Bazu:row.Bazu ?? row.bazu ?? '',
    Teera:row.Teera ?? row.tera ?? '',
    Gala:row.Gala ?? row.gala ?? '',
    Shirt:row.Shirt ?? row.shirt ?? '',
    Chati:row.Chati ?? row.chati ?? '',
    Qamar:row.Qamar ?? row.qamar ?? row.kamar ?? '',
    Shalwar:row.Shalwar ?? row.shalwar ?? '',
    Paincha:row.Paincha ?? row.paincha ?? '',
    Tafseel:row.Tafseel ?? row.tafseel ?? row.Details ??
      row.details ?? row.detail ?? row.description ?? '',
    'Front Jaib':row['Front Jaib'] ?? row.frontPocket ??
      row.front_jaib ?? 'No',
    'Shalwar Jaib':row['Shalwar Jaib'] ?? row.shalwarPocket ??
      row.shalwar_jaib ?? 'No',
    'Side Jaib':row['Side Jaib'] ?? row.sidePocketQty ??
      row.side_jaib ?? '',
    'Order Receiving Date':row['Order Receiving Date'] ??
      row.orderReceivingDate ?? row.orderDate ?? '',
    'Expected Delivery Date':row['Expected Delivery Date'] ??
      row.expectedDeliveryDate ?? row.deliveryDate ?? '',
    Ready:row.Ready ?? (row.status==='Ready'?'Yes':'No'),
    Delivered:row.Delivered ?? (row.status==='Delivered'?'Yes':'No'),
    'Total Amount':Number(row['Total Amount'] ?? row.total ?? 0),
    Received:Number(row.Received ?? row.received ?? 0),
    Arrears:Number(row.Arrears ?? row.remaining ??
      ((row.total||0)-(row.received||0)))
  };
}

async function saveBusinessData(data){
  const rows=Array.isArray(data)
    ?data
    :(data?.rows||data?.orders||[]);

  await saveOrders(rows);

  await dbPut('businessData',{
    id:'FULL_DATABASE',
    downloadedAt:Date.now(),
    count:rows.length
  });
}

async function getBusinessData(){
  const marker=await dbGet('businessData','FULL_DATABASE');

  if(!marker) return null;

  return {rows:await getOrders()};
}
