/* ---------- SHARED PIN LOGIN ---------- */

let pinMode='login';

async function pinEndpoint(action,data) {
  const response=await fetch(API_URL,{
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=UTF-8'},
    body:JSON.stringify({
      action,
      data,
      sessionToken:localStorage.getItem('KM_SESSION_TOKEN')||''
    })
  });

  const result=await response.json();

  if(!response.ok || result.success===false) {
    throw new Error(result.error||'PIN request failed.');
  }

  return result;
}

function showPinGate(setup) {
  document.body.classList.remove('authenticated');
  document.getElementById('pinGate').style.display='flex';
  document.getElementById('changePinBtn').style.display='none';
  document.getElementById('pinOldWrap').style.display='none';
  document.getElementById('pinNewWrap').style.display='none';
  document.getElementById('pinCancel').style.display='none';

  pinMode=setup?'setup':'login';

  document.getElementById('pinTitle').textContent=
    setup?'CREATE SHARED PIN':'KINGSMAN LOGIN';

  document.getElementById('pinHint').textContent=
    setup
    ?'Create one 6-digit PIN. Use the same PIN on every device.'
    :'Enter your shared 6-digit PIN.';

  document.getElementById('pinLabel').textContent=
    setup?'Create 6-Digit PIN':'6-Digit PIN';

  document.getElementById('pinSubmit').textContent=
    setup?'Create PIN':'Login';

  document.getElementById('pinValue').value='';
  document.getElementById('pinMessage').textContent='';
}

function showChangePin() {
  pinMode='change';

  document.getElementById('pinGate').style.display='flex';
  document.getElementById('pinOldWrap').style.display='block';
  document.getElementById('pinNewWrap').style.display='block';
  document.getElementById('pinCancel').style.display='block';

  document.getElementById('pinTitle').textContent='CHANGE SHARED PIN';
  document.getElementById('pinHint').textContent=
    'Enter current PIN and choose a new 6-digit PIN.';
  document.getElementById('pinSubmit').textContent='Change PIN';

  document.getElementById('pinOld').value='';
  document.getElementById('pinValue').value='';
  document.getElementById('pinNew').value='';
  document.getElementById('pinMessage').textContent='';
}

function cancelChangePin() {
  document.getElementById('pinGate').style.display='none';
  document.getElementById('pinOldWrap').style.display='none';
  document.getElementById('pinNewWrap').style.display='none';
  document.getElementById('pinCancel').style.display='none';
  pinMode='login';
}

async function submitPin() {
  const msg=document.getElementById('pinMessage');
  const btn=document.getElementById('pinSubmit');

  msg.textContent='';
  btn.disabled=true;

  try {
    let result;

    if(pinMode==='change') {
      result=await pinEndpoint('changePin',{
        oldPin:document.getElementById('pinOld').value,
        newPin:document.getElementById('pinNew').value
      });

      localStorage.removeItem('KM_SESSION_TOKEN');
      localStorage.removeItem('KM_DEVICE_AUTH');
      alert(result.message||'PIN changed. Login again on all devices.');
      showPinGate(false);
      return;
    }

    const pin=document.getElementById('pinValue').value;

    result=await pinEndpoint(
      pinMode==='setup'?'createPin':'loginPin',
      {pin}
    );

    localStorage.setItem('KM_SESSION_TOKEN',result.sessionToken);
    localStorage.setItem('KM_DEVICE_AUTH','1');
    document.getElementById('pinGate').style.display='none';
    document.body.classList.add('authenticated');
    document.getElementById('changePinBtn').style.display='inline-block';

    updateSyncStatus();

if(navigator.onLine){
  syncBusinessData().catch(console.warn);
  syncQueue();
}

  } catch(e) {
    msg.textContent=e.message||'Unable to verify PIN.';
  } finally {
    btn.disabled=false;
  }
}


async function initPinAuth() {
  showPinGate(false);

  const token = localStorage.getItem('KM_SESSION_TOKEN');
  const deviceAuth = localStorage.getItem('KM_DEVICE_AUTH');

  // Previously authenticated device can reopen its saved database offline.
  if (!navigator.onLine) {
    if (token && deviceAuth === '1') {
      const localDB = await getBusinessData();

      if (localDB) {
        document.getElementById('pinGate').style.display = 'none';
        document.body.classList.add('authenticated');
        document.getElementById('changePinBtn').style.display = 'inline-block';
        updateConnectionStatus('OFFLINE — Saved KingsMan database is available.');
        return;
      }
    }

    showPinGate(false);
    document.getElementById('pinMessage').textContent =
      'Connect to internet and login on this device first.';
    return;
  }

  try {
    const status = await pinEndpoint('pinStatus', {});

    if (!status.configured) {
      showPinGate(true);
      return;
    }

    if (token) {
      const check = await fetch(API_URL, {
        method: 'POST',
        headers: {'Content-Type': 'text/plain;charset=UTF-8'},
        body: JSON.stringify({
          action: 'getPendingOrders',
          data: {},
          sessionToken: token
        })
      });

      const result = await check.json();

      if (check.ok && !result.authRequired && result.success !== false) {
        localStorage.setItem('KM_DEVICE_AUTH', '1');

        document.getElementById('pinGate').style.display = 'none';
        document.body.classList.add('authenticated');
        document.getElementById('changePinBtn').style.display = 'inline-block';

        syncBusinessData().catch(console.warn);
        syncQueue();
        return;
      }

      localStorage.removeItem('KM_SESSION_TOKEN');
      localStorage.removeItem('KM_DEVICE_AUTH');
    }

    showPinGate(false);

  } catch (e) {
    // Do not erase saved login or local database on a connection failure.
    const localDB = await getBusinessData();

    if (token && deviceAuth === '1' && localDB) {
      document.getElementById('pinGate').style.display = 'none';
      document.body.classList.add('authenticated');
      document.getElementById('changePinBtn').style.display = 'inline-block';
      updateConnectionStatus('CONNECTION ERROR — Using saved device database.');
    } else {
      document.getElementById('pinMessage').textContent =
        'Connection required for first login on this device.';
    }
  }
}


/* Start offline database and automatic syncing. */
openDB().then(async()=>{
  updateSyncStatus();
  await initPinAuth();
}).catch(showError);
