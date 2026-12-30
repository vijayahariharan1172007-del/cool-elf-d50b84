(()=>{
 const $=id=>document.getElementById(id);
 const normalizePhone=v=>String(v??'').replace(/\\D/g,'').slice(-10);
 const setStatus=(message,type='')=>{const el=$('accessStatus');el.textContent=message;el.dataset.state=type};
 const api=async(body)=>{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{const r=await fetch('/api/user-access',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:controller.signal});const t=await r.text();let j={};try{j=JSON.parse(t)}catch{}if(!r.ok||j.ok===false)throw Error(j.error||`Verification service returned ${r.status}`);return j}
  catch(e){if(e.name==='AbortError')throw Error('Verification timed out. Please try again.');throw e}
  finally{clearTimeout(timer)}
 };
 const email=$('accessEmail'),phone=$('accessPhone'),btn=$('verifyAccess'),card=$('recognizedParticipant');
 const setButton=(disabled,label)=>{btn.disabled=disabled;btn.textContent=label};
 email.focus();email.addEventListener('blur',()=>email.value=email.value.trim().toLowerCase());
 phone.addEventListener('input',e=>{const raw=e.target.value;e.target.value=raw.trim().startsWith('+')?raw.replace(/[^0-9+ ]/g,'').slice(0,16):raw.replace(/\\D/g,'').slice(0,10)});
 const verify=async()=>{
  card.hidden=true;setStatus('');
  const gmail=String(email.value||'').trim().toLowerCase(),mobile=normalizePhone(phone.value);email.value=gmail;
  if(!/^[a-z0-9._%+-]+@gmail\\.com$/.test(gmail)){setStatus('Enter your registered Gmail address.','error');email.focus();return}
  if(mobile.length!==10){setStatus('Enter your registered 10-digit mobile number.','error');phone.focus();return}
  phone.value=mobile;setButton(true,'VERIFYING…');setStatus('Checking registered Gmail and mobile…');
  try{const r=await api({email:gmail,phone:mobile});if(!r.accessToken||!r.master?.masterId)throw Error('Secure participant session was not returned.');localStorage.setItem('exc_portal_access',JSON.stringify({accessToken:r.accessToken,master:r.master,expiresAt:Number(r.sessionExpiresAt||Date.now()+1800000)}));$('recognizedName').textContent=r.master.name||'Participant';card.hidden=false;setStatus('Participant recognised. Click ENTER EVENT PORTAL to continue.','ok');setButton(false,'VERIFIED ✓')}
  catch(e){setStatus(e.message||'Invalid registered Gmail or mobile number.','error');setButton(false,'VERIFY PARTICIPANT →')}
 };
 btn.addEventListener('click',verify);$('enterEventPortal').addEventListener('click',()=>location.href='registration-portals.html');
 phone.addEventListener('keydown',e=>{if(e.key==='Enter')verify()});email.addEventListener('keydown',e=>{if(e.key==='Enter')phone.focus()});
})();
