const {supabase,ok,fail}=require('../lib/server');
const digits=v=>String(v??'').replace(/\\D/g,'').slice(-10);
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const b=req.body||{},email=String(b.email||b.gmail||'').trim().toLowerCase(),phone=digits(b.phone||b.mobile);
 if(!/^[a-z0-9._%+-]+@gmail\\.com$/.test(email)||!/^[0-9]{10}$/.test(phone))return fail(res,400,'Enter the team member registered Gmail and 10-digit mobile number.');
 const {data,error}=await supabase.from('master_registrations').select('master_id,full_name,email,phone,year').eq('email',email).limit(2);
 if(error)throw error;
 if(!data||data.length!==1)return fail(res,401,'Team member registration was not found.');
 const member=data[0];
 if(digits(member.phone)!==phone)return fail(res,401,'Team member mobile number does not match the registered Gmail.');
 return ok(res,{ok:true,master:{masterId:member.master_id,name:member.full_name,email:member.email||'',phone:member.phone,year:member.year||''}});
}catch(e){console.error(e);return fail(res,500,'Unable to verify team member');}};
