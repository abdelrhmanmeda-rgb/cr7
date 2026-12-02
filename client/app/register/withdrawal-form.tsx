"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import {parseMinor} from "../subscribe/draft";

const statuses={pending:"قيد المراجعة",approved:"بانتظار التحويل",paid:"تم التحويل",rejected:"مرفوض"} as const;
type Row={id:string;status:keyof typeof statuses;amountMinor:number;at:string;reason?:string};
const money=new Intl.NumberFormat("ar-EG",{style:"currency",currency:"USD",currencyDisplay:"code"});
const date=new Intl.DateTimeFormat("ar-EG",{dateStyle:"medium",timeZone:"Asia/Riyadh"});
export default function WithdrawalForm({available,request,refresh}:{available:number;request:(body?:unknown)=>Promise<unknown>;refresh:()=>void}) {
 const [amount,setAmount]=useState(""),[items,setItems]=useState<Row[]>([]),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[load,setLoad]=useState(0);
 const lock=useRef(false),retry=useRef<{minor:number;id:string}|null>(null);
 useEffect(()=>{
  let live=true;request().then(data=>{
   const rows=(data as {requests?:Row[]})?.requests;
   if(live&&Array.isArray(rows))setItems(rows.filter(x=>x&&typeof x.id==="string"&&Object.hasOwn(statuses,x.status)&&Number.isSafeInteger(x.amountMinor)&&Number.isFinite(Date.parse(x.at))));
  }).catch(()=>{if(live)setNotice(old=>old||"تعذّر تحميل طلبات السحب.");});
  return()=>{live=false;};
 },[request,load]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;
  const value=parseMinor(amount);
  if(!value||value>available){setNotice("أدخل مبلغ سحب صحيح ما يتجاوز الرصيد المتاح.");return;}
  lock.current=true;setBusy(true);setNotice("");
  const attempt=retry.current?.minor===value?retry.current:{minor:value,id:crypto.randomUUID()};retry.current=attempt;
  try{
   await request({amount:(value/100).toFixed(2),requestId:attempt.id});
   retry.current=null;setAmount("");setLoad(n=>n+1);setNotice("تم استلام طلب السحب. الحالة: قيد المراجعة.");refresh();
  }catch(err){setNotice(err instanceof Error?err.message:"تعذّر تأكيد الطلب. جرّب مرّة ثانية بنفس المبلغ.");}
  finally{lock.current=false;setBusy(false);}
 }
 return <section className="sa-panel" id="sa-withdrawals"><span className="sa-caption">إدارة الرصيد</span><h2>طلب سحب</h2>
  <p>المتاح للسحب: <strong><bdi>{money.format(available/100)}</bdi></strong></p>
  <form className="sa-withdraw-form" onSubmit={submit}><label>مبلغ السحب بالدولار<input value={amount} onChange={e=>setAmount(e.target.value)} dir="ltr" inputMode="decimal" maxLength={16} required disabled={busy}/></label><button className="sa-outline" type="submit" disabled={busy||available<=0}>إرسال طلب السحب</button></form>
  {notice&&<p role="status">{notice}</p>}
  <h3>طلبات السحب</h3>{items.length?<ul className="sa-withdraw-list">{items.map(x=><li key={x.id}><bdi>{money.format(x.amountMinor/100)}</bdi> · {date.format(new Date(x.at))} · <strong>{statuses[x.status]}</strong>{x.reason&&<p>{x.reason}</p>}</li>)}</ul>:<p>ما فيه طلبات سحب مسجّلة.</p>}
 </section>;
}
