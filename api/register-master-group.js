const crypto=require('crypto');
const {supabase,ok,fail,getMailer,getRuntimeSecret}=require('../lib/server');
const FEE_PER_PERSON=50;\nasync function getPaymentUpiId(){const r=await supabase.from('system_settings').select('value_json').eq('key','payment_upi_id').maybeSingle();if(r.error)throw r.error;const value=r.data?.value_json;return typeof value==='string'?value:String(value?.upi_id||'').trim();}
const normalizePhone=v=>String(v??'').replace(/\D/g,'').slice(-10);
const normalizeEmail=v=>String(v??'').trim().toLowerCase();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const years=new Set(['1st Year','2nd Year','3rd Year','4th Year','Intern']);
function cleanParticipants(input){
 if(!Array.isArray(input)||input.length<1||input.length>5)throw Object.assign(new Error('Add between 1 and 5 participants.'),{status:400});
 const seenEmail=new Set(),seenPhone=new Set();
 return input.map((p,i)=>{
  const name=String(p?.name||'').trim(),email=normalizeEmail(p?.email),phone=normalizePhone(p?.phone),year=String(p?.year||'').trim();
  if(name.length<2||name.length>120)throw Object.assign(new Error('Enter a valid name for participant '+(i+1)+'.'),{status:400});
  if(!/^[a-z0-9._%+-]+@gmail\.com$/.test(email))throw Object.assign(new Error('Enter a valid Gmail address for participant '+(i+1)+'.'),{status:400});
  if(!/^\d{10}$/.test(phone))throw Object.assign(new Error('Enter a valid 10-digit mobile number for participant '+(i+1)+'.'),{status:400});
  if(!years.has(year))throw Object.assign(new Error('Select the year for participant '+(i+1)+'.'),{status:400});
  if(seenEmail.has(email)||seenPhone.has(phone))throw Object.assign(new Error('Duplicate Gmail or mobile number found inside this form.'),{status:409});
  seenEmail.add(email);seenPhone.add(phone);
  return {name,email,phone:'+91'+phone,year};
 });
}
async function inspectParticipants(people){
 const emails=people.map(p=>p.email),phones=[...new Set(people.flatMap(p=>[p.phone,normalizePhone(p.phone)]))];
 const [byEmail,byPhone]=await Promise.all([
  supabase.from('master_registrations').select('master_id,full_name,email,phone').in('email',emails),
  supabase.from('master_registrations').select('master_id,full_name,email,phone').in('phone',phones)
 ]);
 if(byEmail.error)throw byEmail.error;if(byPhone.error)throw byPhone.error;
 const emailMap=new Map((byEmail.data||[]).map(r=>[normalizeEmail(r.email),r]));
 const phoneMap=new Map((byPhone.data||[]).map(r=>[normalizePhone(r.phone),r]));
 const results=people.map((p,i)=>{
  const e=emailMap.get(p.email)||null,ph=phoneMap.get(normalizePhone(p.phone))||null;
  if(e||ph){
   if(e&&ph&&e.master_id===ph.master_id)return {index:i,status:'existing',masterId:e.master_id};
   return {index:i,status:'conflict'};
  }
  return {index:i,status:'new'};
 });
 if(results.some(r=>r.status==='conflict'))throw Object.assign(new Error('Some Gmail/mobile details partially match an existing registration. Check the details or contact the registration team.'),{status:409});
 const newCount=results.filter(r=>r.status==='new').length;
 return {results,newCount,total:newCount*FEE_PER_PERSON};
}
async function sendConfirmations(people,mailer){
 if(!mailer)return 0;
 const sender=await getRuntimeSecret('gmail_sender',process.env.GMAIL_SENDER||'');
 if(!sender)return 0;
 let sent=0;
 for(const p of people){
  try{
   await mailer.sendMail({
    from:`EXCELSIOR'26 Registration <${sender}>`,
    to:p.email,
    subject:"EXCELSIOR'26 — Pre-registration successful",
    text:"Hello "+p.name+",\n\nYour EXCELSIOR'26 pre-registration has been successfully completed.\nYour Master ID: "+p.masterId+"\nUse this Master ID and your registered mobile number for event registration.\n\nThank you.",
    html:'<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:26px;background:#0b1010;color:#f5fff7"><h1 style="color:#8cff9e">EXCELSIOR\'26</h1><h2>Pre-registration successful</h2><p>Hello '+esc(p.name)+',</p><p>Your EXCELSIOR\'26 pre-registration has been successfully completed.</p><p><b>Your Master ID: '+esc(p.masterId)+'</b></p><p>Use this Master ID and your registered mobile number for event registration.</p><p style="color:#9eaaa0">Thank you for registering.</p></div>'
   });sent++;
  }catch(e){console.error('group pre-registration email failed',p.email,e?.message||e)}
 }
 return sent;
}
module.exports=async(req,res)=>{
 try{
  if(req.method!=='POST')return fail(res,405,'Method not allowed');
  const body=req.body||{},people=cleanParticipants(body.participants);
  const ctrl=await supabase.from('site_controls').select('global_registration,public_portal').eq('id',1).maybeSingle();
  if(ctrl.data?.global_registration==='closed')return fail(res,403,'Registrations are currently closed.');
  if(ctrl.data?.public_portal==='maintenance')return fail(res,503,'Registration portal is under maintenance.');
  const pre=await supabase.from('registration_portals').select('enabled').eq('key','pre-registration').maybeSingle();
  if(!pre.data||!pre.data.enabled)return fail(res,503,'Pre-registration is currently unavailable.');
  const inspected=await inspectParticipants(people);
  if(body.action==='check'){const upiId=inspected.total>0?await getPaymentUpiId():null;return ok(res,{ok:true,results:inspected.results.map(({index,status})=>({index,status})),newCount:inspected.newCount,total:inspected.total,feePerPerson:FEE_PER_PERSON,upiId});}
  if(body.action!=='submit')return fail(res,400,'Unsupported registration action.');
  const expected=Number(body.expectedTotal);
  if(!Number.isInteger(expected)||expected!==inspected.total)return fail(res,409,'Participant registration status changed. Please review the updated fee before continuing.');
  const utr=String(body.utr||'').trim();
  if(inspected.total>0&&!/^[A-Za-z0-9\-/]{6,40}$/.test(utr))return fail(res,400,'Enter a valid 6–40 character UTR / transaction reference.');
  const newPeople=people.filter((p,i)=>inspected.results[i].status==='new');
  const rows=[];const newIds=new Map();const generatedIds=new Set();
  for(const p of newPeople){
   let masterId='',found=false;
   for(let attempt=0;attempt<12;attempt++){
    const candidate='EX26-'+String(crypto.randomInt(0,1000000)).padStart(6,'0');
    const exists=await supabase.from('master_registrations').select('id').eq('master_id',candidate).maybeSingle();
    if(exists.error)throw exists.error;
    if(!exists.data&&!generatedIds.has(candidate)){masterId=candidate;generatedIds.add(candidate);found=true;break}
   }
   if(!found)throw new Error('Unable to generate a unique registration reference. Please try again.');
   newIds.set(p.email,masterId);rows.push({master_id:masterId,full_name:p.name,email:p.email,phone:p.phone,year:p.year,pre_utr:utr||null,pre_payment_status:'submitted',pre_registration_status:'pending',email_verified:false,phone_verified:false});
  }
  if(rows.length){
   const inserted=await supabase.from('master_registrations').insert(rows);
   if(inserted.error){if(inserted.error.code==='23505')return fail(res,409,'A participant was registered at the same time. Please refresh and check the details again.');throw inserted.error}
  }
  const registeredPeople=people.map((p,i)=>({...p,masterId:newIds.get(p.email)||inspected.results[i].masterId}));
  const mailer=await getMailer();
  const emailSentCount=await sendConfirmations(registeredPeople,mailer);
  return ok(res,{ok:true,registeredCount:people.length,newCount:newPeople.length,existingCount:people.length-newPeople.length,emailSentCount,feePaid:inspected.total,registrationComplete:true});
 }catch(e){
  console.error('register-master-group',e);
  return fail(res,e.status||500,e.status?e.message:'Unable to complete group pre-registration.');
 }
};