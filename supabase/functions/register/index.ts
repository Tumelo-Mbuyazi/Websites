// Provision only pseudonymous demo accounts. No arbitrary email, role or metadata inputs.
const headers = {
  'Access-Control-Allow-Origin':'https://tumelo-mbuyazi.github.io',
  'Access-Control-Allow-Headers':'authorization, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store'
};
const reply = (status:number,message:string) => Response.json({message},{status,headers});
Deno.serve(async req => {
  if(req.method==='OPTIONS') return new Response(null,{headers});
  if(req.method!=='POST') return reply(405,'POST required');
  if(Number(req.headers.get('content-length'))>2048) return reply(413,'Body too large');
  try {
    const {handle,password} = await req.json();
    if(typeof handle!=='string'||!/^[a-z0-9_]{4,24}$/.test(handle)||
       typeof password!=='string'||password.length<12||new TextEncoder().encode(password).length>72)
      return reply(400,'Use 4–24 letters, numbers or underscores and a password of 12–72 bytes.');
    const url=Deno.env.get('SUPABASE_URL')!;
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const post=(path:string,body:object)=>fetch(url+path,{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    const quota=await post('/rest/v1/rpc/allow_registration',{});
    if(!quota.ok) return reply(503,'Registration is temporarily unavailable.');
    if(await quota.json()!==true) return reply(429,'Hourly demo limit reached. Please try later.');
    const result=await post('/auth/v1/admin/users',{
      email:handle+'@accounts.portfolio.invalid',password,email_confirm:true
    });
    if(!result.ok) return reply(400,'Try another username or a stronger password.');
    return reply(201,'Created');
  } catch { return reply(400,'Could not create an account.'); }
});
