'use strict';
const {createHash,randomUUID}=require('node:crypto');
const {fail,empty,change}=require('./book');
const hash=x=>createHash('sha256').update(x).digest('hex');
const publicView=(id,row)=>({id,amountMinor:row.amountMinor,status:row.status,at:row.at,...(row.reason?{reason:row.reason}:{})});
const collection=db=>db.collection('withdrawals');
const ledger=(db,uid)=>db.collection('books').doc(hash(uid));
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
function amountOf(amount){
 if(typeof amount!=='string'||!/^\d{1,11}(\.\d{1,2})?$/.test(amount))fail(400,'اكتب مبلغ صحيح بالدولار.');
 const [all,fraction='']=amount.split('.'),value=Number(all)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(value)||value<=0)fail(400,'المبلغ لازم يكون أكبر من صفر.');
 return value;
}
async function request(db,uid,input){
 const amountMinor=amountOf(input?.amount);
 const requestId=input?.requestId;
 if(typeof requestId!=='string'||!uuid.test(requestId))fail(400,'رقم الطلب غير صالح.');
 const id=hash(uid+'\0'+requestId.toLowerCase()),ref=collection(db).doc(id),book=ledger(db,uid);
 return db.runTransaction(async tx=>{
  const [existing,current]=await Promise.all([tx.get(ref),tx.get(book)]);
  if(existing.exists){const row=existing.data();if(row.amountMinor!==amountMinor)fail(409,'رقم الطلب مستخدم لمبلغ آخر.');return publicView(id,row);}
  const s=current.data()||empty(),reserved=s.reservedMinor??0;
  if(amountMinor>s.balanceMinor-reserved)fail(409,'المبلغ أكبر من الرصيد المتاح للسحب.');
  if((s.activeWithdrawalCount??0)>=10)fail(409,'راجع طلبات السحب المفتوحة قبل فتح طلب جديد.');
  const row={userId:uid,owner:hash(uid),amountMinor,status:'pending',open:true,at:new Date().toISOString()};
  tx.create(ref,row);tx.create(book.collection('withdrawalHistory').doc(id),publicView(id,row));tx.set(book,{...s,reservedMinor:reserved+amountMinor,activeWithdrawalCount:(s.activeWithdrawalCount??0)+1});
  return publicView(id,row);
 });
}
async function list(db,uid){
 const query=uid?ledger(db,uid).collection('withdrawalHistory').orderBy('at','desc').limit(50):collection(db).where('open','==',true).limit(75);
 const {docs}=await query.get();
 return docs.map(doc=>{const row=doc.data(),view=publicView(doc.id,row);return uid?view:{...view,uid:row.userId};}).sort((a,b)=>b.at.localeCompare(a.at));
}
async function decide(db,id,actor,input) {
 if(typeof id!=='string'||!/^[a-f\d]{64}$/i.test(id)||!['approved','rejected','paid'].includes(input?.status))fail(400,'الإجراء غير صالح.');
 const {status}=input;
 const field=status==='rejected'?'reason':status==='paid'?'reference':null;
 const note=field&&typeof input[field]==='string'?input[field].normalize('NFKC').trim():'';
 if(field&&(note.length<3||note.length>160||/[\u0000-\u001f]/u.test(note)))fail(400,field==='reason'?'أدخل سبب الرفض.':'أدخل مرجع التحويل.');
 const ref=collection(db).doc(id);
 return db.runTransaction(async tx=>{
  const found=await tx.get(ref);if(!found.exists)fail(404,'الطلب غير موجود.');
  const row=found.data();
  if(row.status===status){
   if(status==='paid'&&row.reference!==note||status==='rejected'&&row.reason!==note)fail(409,'تم تسجيل القرار ببيانات مختلفة.');
   return publicView(id,row);
  }
  if(status==='paid'?row.status!=='approved':row.status!=='pending')fail(409,'الطلب تغيّر. حدّث قائمة الطلبات.');
  const book=ledger(db,row.userId),summary=(await tx.get(book)).data()||empty();
  const at=new Date().toISOString(),open=status==='approved';
  const next={...row,status,open,updatedAt:at,actor,...(status==='rejected'?{reason:note}:status==='paid'?{reference:note}:{})};
  if(!open){
   if((summary.reservedMinor??0)<row.amountMinor)fail(409,'حجز الطلب غير مطابق للسجل.');
   const release={...summary,reservedMinor:summary.reservedMinor-row.amountMinor,activeWithdrawalCount:Math.max(0,(summary.activeWithdrawalCount??1)-1)};
   if(status==='paid'){
    const evidence=book.collection('evidence').doc(hash(note.toLowerCase())),used=await tx.get(evidence);
    if(used.exists)fail(409,'مرجع التحويل مستخدم.');
    const entry={kind:'withdrawal',amountMinor:row.amountMinor,reference:note,requestId:id,uid:row.userId,actor,at,
      ...change(release,{kind:'withdrawal',amountMinor:row.amountMinor}),activeWithdrawalCount:release.activeWithdrawalCount};
    tx.set(book,{...entryFields(entry),activeWithdrawalCount:release.activeWithdrawalCount});
    tx.create(book.collection('entries').doc(id),entry);tx.create(evidence,{entryId:id});
   }else tx.set(book,release);
  }
  tx.set(ref,next);tx.set(book.collection('withdrawalHistory').doc(id),publicView(id,next));
  tx.create(db.collection('withdrawalAudit').doc(randomUUID()),{id,actor,status,at});
  return publicView(id,next);
 });
}
const entryFields=({currency,capitalMinor,resultMinor,balanceMinor,sequence,reservedMinor})=>({currency,capitalMinor,resultMinor,balanceMinor,sequence,reservedMinor});
module.exports={request,list,decide};
