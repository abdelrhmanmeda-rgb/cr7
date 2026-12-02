'use strict';
const {createHash,randomUUID}=require('node:crypto');
const digest=value=>createHash('sha256').update(value).digest('hex');
const brands={property:'صندوق الاستثمارات العقارية',gold:'صندوق الذهب والمعادن الثمينة',market:'صندوق الأسواق المالية والتداول',energy:'صندوق الطاقة والمشروعات'};
const money=new Intl.NumberFormat('ar-EG',{style:'currency',currency:'USD',currencyDisplay:'name',maximumFractionDigits:2});
const mailRef=(db,uid,id)=>db.collection('depositEmails').doc(digest(uid+'\0'+id));
const recipient=email=>typeof email==='string'&&email.length<=254&&/^[^\s@<>,\r\n]+@[^\s@<>,\r\n]+\.[^\s@<>,\r\n]+$/.test(email);
function enqueueDeposit(tx,db,entry,email){
 if(entry.kind!=='deposit'||!recipient(email))return;
 tx.create(mailRef(db,entry.uid,entry.requestId),{to:email,amountMinor:entry.amountMinor,balanceMinor:entry.balanceMinor,fund:entry.fund||null,reference:entry.requestId,status:'queued',at:entry.at});
}
function depositEmailText(mail){
 const fund=brands[mail.fund];
 const fundLine=fund?'الصندوق: '+fund+'\n':'';
 return 'حيّاك في صناديق الخليج الذكية.\n\nتم تسجيل إيداعك بنجاح.\nالمبلغ: '+money.format(mail.amountMinor/100)+'\n'+fundLine+
  'رصيد الحساب وقت تسجيل الإيداع: '+money.format(mail.balanceMinor/100)+'\nمرجع العملية: '+mail.reference+'\n\nتقدر تراجع تفاصيل الإيداع من حساب المستثمر.';
}
const windowMs=23*60*60*1000; // Stop automated retries before provider idempotency keys expire.
async function deliverDeposit(db,uid,id,{env=process.env,send=fetch,now=Date.now}={}){
 const ref=mailRef(db,uid,id),from=env.SGF_DEPOSIT_MAIL_FROM?.trim(),key=env.RESEND_API_KEY?.trim();
 const work=await db.runTransaction(async tx=>{
  const row=(await tx.get(ref)).data();if(!row)return {status:'missing'};
  if(row.status==='sent')return {status:'sent'};
  const nowMs=now();
  if(!from||!key||!recipient(from)||/[<>]/u.test(from))return {status:'not_configured'};
  if(row.firstAttempt&&nowMs-row.firstAttempt>=windowMs)return {status:'needs_review'};
  if(row.leaseUntil>nowMs)return {status:'queued'};
  const firstAttempt=row.firstAttempt||nowMs,lease=randomUUID();
  tx.set(ref,{...row,lease,leaseUntil:nowMs+20000,firstAttempt});
  return {status:'send',row,lease};
 });
 if(work.status!=='send')return work.status;
 let mailId;
 try{
  const response=await send('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'sgf-deposit-'+ref.id},body:JSON.stringify({
   from:'صناديق الخليج الذكية <'+from+'>',to:[work.row.to],subject:'تم تسجيل إيداعك | صناديق الخليج الذكية',text:depositEmailText(work.row)
  }),signal:AbortSignal.timeout(6500),redirect:'error'});
  const payload=response.ok?await response.json():null;
  if(typeof payload?.id==='string'&&payload.id.length<100)mailId=payload.id;
 }catch{/* Leave the saved message eligible for a retry. */}
 return db.runTransaction(async tx=>{
  const row=(await tx.get(ref)).data();if(!row||row.lease!==work.lease)return row?.status==='sent'?'sent':'queued';
  tx.set(ref,{...row,lease:'',leaseUntil:0,status:mailId?'sent':'queued',...(mailId?{providerId:mailId,sentAt:new Date(now()).toISOString()}:{})});
  return mailId?'sent':'queued';
 });
}
module.exports={deliverDeposit,enqueueDeposit,depositEmailText};
