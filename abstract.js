(() => {
 const $=id=>document.getElementById(id);
 const accessKey='exc_portal_access';
 let auth=null,current=null,currentEventKey='';
 const readSession=()=>{try{return JSON.parse(localStorage.getItem(accessKey)||'null')}catch{return null}};
 const saveSession=r=>{auth={accessToken:r.accessToken,master:r.master,expiresAt:Number(r.sessionExpiresAt||Date.now()+Number(r.sessionMinutes||30)*60000)};localStorage.setItem(accessKey,JSON.stringify(auth));};
 const api=async body=>{const r=await fetch('/api/submit-abstract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});const raw=await r.text();let j={};try{j=JSON.parse(raw)}catch{}if(!r.ok||j.ok===false)throw Error(j.error||(raw&&raw.slice(0,240))||`HTTP ${r.status}`);return j;};
 const sessionApi=async body=>{const r=await fetch('/api/user-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});const j=await r.json().catch(()=>({}));if(!r.ok||j.ok===false)throw Error(j.error||'Session expired');return j;};
 const normalize=s=>String(s||'').replace(/\D/g,'').slice(-10);
 function setStage(stage){
   const stages={login:$('abstractLogin'),events:$('abstractEvents'),editor:$('abstractEditor')};
   Object.entries(stages).forEach(([name,el])=>{const active=name===stage;el.classList.toggle('stage-hidden',!active);el.hidden=!active;if(active){el.classList.remove('abstract-stage-transition');void el.offsetWidth;el.classList.add('abstract-stage-transition');}});
   window.scrollTo({top:0,behavior:'smooth'});
 }
 function showLogin(message=''){setStage('login');$('abstractLoginStatus').textContent=message;$('verifyAbstract').disabled=false;}
 async function loadEligible(){
   const r=await api({action:'eligible',accessToken:auth.accessToken,masterId:auth.master.masterId});
   $('abstractUserName').textContent=auth.master.name||'PARTICIPANT';
   $('abstractUserId').textContent=auth.master.email||'';
   const list=$('abstractEventList');
   if(!r.events?.length){list.innerHTML='<div class="identity-card"><h3>SUBMISSION NOT AVAILABLE</h3><p>You can submit only for an event where Abstract Submission was selected during registration.</p></div>';}
   else{list.innerHTML=r.events.map((e,i)=>`<button class="abstract-event" type="button" data-key="${e.eventKey}"><span>${String(i+1).padStart(2,'0')}</span><b>${e.eventTitle}</b><small>${e.submitted?'SUBMISSION ALREADY RECEIVED':'SUBMISSION SELECTED'}</small><i>→</i></button>`).join('');list.querySelectorAll('.abstract-event').forEach(btn=>btn.onclick=()=>openEditor(r.events.find(e=>e.eventKey===btn.dataset.key)));}
   setStage('events');
 }
 async function tryExistingSession(){const stored=readSession();if(!stored?.accessToken||!stored?.master?.masterId||Date.now()>=Number(stored.expiresAt||0))return false;try{const v=await sessionApi({action:'validate_session',accessToken:stored.accessToken});if(!v.sessionValid)throw Error('Session expired');auth={accessToken:stored.accessToken,master:v.master,expiresAt:Number(v.sessionExpiresAt||stored.expiresAt||0)};localStorage.setItem(accessKey,JSON.stringify(auth));await loadEligible();return true}catch(e){localStorage.removeItem(accessKey);return false;}}
 $('verifyAbstract').onclick=async()=>{const email=String($('abstractEmail').value||'').trim().toLowerCase(),phone=normalize($('abstractPhone').value),status=$('abstractLoginStatus');if(!/^[a-z0-9._%+-]+@gmail\\.com$/.test(email)||phone.length!==10)return status.textContent='ENTER YOUR REGISTERED GMAIL AND 10-DIGIT MOBILE NUMBER.';$('verifyAbstract').disabled=true;status.textContent='VERIFYING PARTICIPANT…';try{const v=await sessionApi({email,phone});saveSession(v);await loadEligible();}catch(e){status.textContent=e.message;$('verifyAbstract').disabled=false;}};
 function openEditor(e){if(!e||!e.eventKey){$('abstractStatus').textContent='Unable to identify the selected event.';return;}current=e;currentEventKey=String(e.eventKey).trim();$('editorEventTitle').textContent=e.eventTitle||currentEventKey.toUpperCase();$('abstractStatus').textContent=e.submitted?'A submission has already been received for this event.':'SELECT THE FILE YOU WANT TO SUBMIT.';$('submissionFile').value='';$('submissionFileName').textContent='NO FILE SELECTED';const disabled=!!e.submitted;$('submissionFile').disabled=disabled;$('submitAbstract').disabled=disabled;setStage('editor');}
 $('submissionFile').onchange=()=>{const f=$('submissionFile').files?.[0];$('submissionFileName').textContent=f?`${f.name} • ${(f.size/1024/1024).toFixed(2)} MB`:'NO FILE SELECTED';};
 $('abstractBack').onclick=()=>{current=null;currentEventKey='';setStage('events');$('abstractStatus').textContent='';};
 $('submitAbstract').onclick=async()=>{const file=$('submissionFile').files?.[0];if(!file)return $('abstractStatus').textContent='CHOOSE YOUR ABSTRACT FILE FIRST.';if(file.size>10*1024*1024)return $('abstractStatus').textContent='FILE MUST BE 10 MB OR SMALLER.';$('submitAbstract').disabled=true;$('abstractStatus').textContent='PREPARING SECURE UPLOAD…';try{const eventKey=String(currentEventKey||'').trim();if(!eventKey)throw Error('No event selected. Please go back and select the event again.');const fileType=file.type||'application/octet-stream';const u=await api({action:'upload-url',accessToken:auth.accessToken,masterId:auth.master.masterId,eventKey,fileName:file.name,fileType,fileSize:file.size});$('abstractStatus').textContent='UPLOADING FILE…';const up=await fetch(u.signedUrl,{method:'PUT',headers:{'content-type':fileType,'x-upsert':'false','cache-control':'3600'},body:file});if(!up.ok){const detail=await up.text().catch(()=> '');throw Error(detail||'FILE UPLOAD FAILED');}await api({action:'submit',accessToken:auth.accessToken,masterId:auth.master.masterId,eventKey,filePath:u.path,fileName:file.name,fileType,fileSize:file.size});if(current)current.submitted=true;$('abstractStatus').textContent='FILE UPLOADED • SUBMISSION RECEIVED • AWAITING REVIEW.';$('submissionFile').value='';$('submissionFileName').textContent='SUBMISSION RECEIVED';}catch(e){$('abstractStatus').textContent=e.message||'Unable to submit file.';$('submitAbstract').disabled=false;}};
 (async()=>{setStage('login');$('abstractLoginStatus').textContent='CHECKING SECURE SESSION…';if(!(await tryExistingSession()))showLogin('VERIFY YOUR REGISTERED GMAIL AND MOBILE TO ENTER.');})();
})();
