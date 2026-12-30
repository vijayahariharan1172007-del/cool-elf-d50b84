const {supabase,signProof,verifyProof,ok,fail}=require('../lib/server');
function masterPayload(masterData){return {masterId:data.master_id,name:data.full_name,email:data.email,phone:data.phone,preRegistered:true,prePaymentStatus:data.pre_payment_status,preRegistrationStatus:data.pre_registration_status||'pending',officialGmailSent:!!data.official_gmail_sent_at,year:data.year||''};}
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 let b=req.body||{};
 if(typeof b==='string'){try{b=JSON.parse(b)}catch{b={}}}
 if(b.action==='validate_session'){
  const proof=await verifyProof(b.accessToken,'access');
  if(!proof?.masterId)return fail(res,401,'Registration access session expired.');
  const {data,error}=await supabase.from('master_registrations').select('*').eq('master_id',String(proof.masterId)).maybeSingle();
  if(error)throw error;
  if(!data)return fail(res,401,'Registration access session is no longer valid.');
  const dbPhone=String(data.phone||'').replace(/\D/g,'').slice(-10);
  const proofPhone=String(proof.phone||'').replace(/\D/g,'').slice(-10);
  if(data.full_name!==proof.name||dbPhone!==proofPhone)return fail(res,401,'Registration access session is no longer valid.');
  return ok(res,{ok:true,sessionValid:true,master:masterPayload(data),sessionMinutes:30,sessionExpiresAt:Number(proof.exp)});
 }
 const phoneDigits=String(b.phone??b.mobile??b.registeredMobile??b.registered_mobile??'').normalize('NFKC').replace(/\\D/g,'');
 const phone=phoneDigits.slice(-10);
 const email=String(b.email??b.gmail??'').trim().toLowerCase();
 if(!/^[0-9]{10}$/.test(phone)||!/^[a-z0-9._%+-]+@gmail\\.com$/.test(email))return fail(res,400,'Enter your registered Gmail address and 10-digit mobile number.');
 const {data,error}=await supabase.from('master_registrations').select('*').eq('email',email).limit(2);
 if(error)throw error;
 if(!data||data.length!==1)return fail(res,401,'Registration not found. Check your registered Gmail and mobile number.');
 const row=data[0];
 const stored=String(row.phone||'').replace(/\\D/g,'').slice(-10);
 if(stored!==phone)return fail(res,401,'The registered mobile number does not match this Gmail address.');
 const masterData=row;
 const sessionMinutes=30;
 const sessionExpiresAt=Date.now()+sessionMinutes*60*1000;
 const accessToken=await signProof('access',{masterId:masterData.master_id,name:masterData.full_name,phone:masterData.phone},sessionMinutes*60*1000);
 return ok(res,{ok:true,accessToken,master:masterPayload(data),sessionMinutes,sessionExpiresAt});
}catch(e){console.error(e);return fail(res,500,'Unable to verify registration identity')}};
