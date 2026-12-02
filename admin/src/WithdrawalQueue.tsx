import {useEffect,useRef,useState} from "react";

type State="pending"|"approved"|"rejected"|"paid";
type Row={id:string;uid:string;amountMinor:number;status:State;at:string};
type Call=(path:string,init?:RequestInit)=>Promise<Response>;
const money=new Intl.NumberFormat("ar-EG",{style:"currency",currency:"USD",currencyDisplay:"code"});
export default function WithdrawalQueue({request,refreshBook}:{request:Call;refreshBook:()=>void}){
 const call=useRef(request);useEffect(()=>{call.current=request;},[request]);
 const [items,setItems]=useState<Row[]>([]),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[updated,setUpdated]=useState(0);
 const [draft,setDraft]=useState<{id:string;status:"rejected"|"paid";note:string}|null>(null);
 const lock=useRef(false);
 useEffect(()=>{
  let active=true;
  async function fetchRows(){
   if(lock.current)return;
   try{
    const body=await(await call.current("/withdrawals")).json();
    if(!Array.isArray(body?.requests))throw Error("تعذّر قراءة الطلبات.");
    if(active)setItems(body.requests.filter((r:Row)=>r&&typeof r.id==="string"&&typeof r.uid==="string"&&Number.isSafeInteger(r.amountMinor)&&(r.status==="pending"||r.status==="approved")));
   }catch(e){if(active)setNotice(e instanceof Error?e.message:"تعذّر تحميل قائمة السحب.");}
  }
  void fetchRows();const timer=window.setInterval(fetchRows,30000);
  return()=>{active=false;window.clearInterval(timer);};
 },[updated]);
 async function submit(row:Row,status:Exclude<State,"pending">,note=""){
  if(lock.current)return;
  if(status!=="approved"&&note.trim().length<3){setNotice("أدخل سبب الرفض أو مرجع التحويل.");return;}
  lock.current=true;setBusy(true);setNotice("");
  try{
   await call.current("/withdrawals/"+row.id,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({status,...(status==="rejected"?{reason:note}:status==="paid"?{reference:note}:{})})});
   setDraft(null);setUpdated(v=>v+1);refreshBook();setNotice(status==="approved"?"تمت الموافقة. المبلغ يظل محجوز إلى أن تتأكد من التحويل.":status==="paid"?"تم تسجيل التحويل في سجل الحساب.":"تم الرفض ورجع المبلغ للمتاح.");
  }catch(err){setNotice(err instanceof Error?err.message:"تعذّر تسجيل القرار.");}
  finally{lock.current=false;setBusy(false);}
 }
 const pending=items.filter(x=>x.status==="pending").length;
 return <section className="un-card" aria-busy={busy}><h3>طلبات السحب</h3><p role="status">{pending?pending+" قيد المراجعة":"ما فيه طلبات سحب قيد المراجعة."}</p>
  <button type="button" disabled={busy} onClick={()=>{setNotice("");setUpdated(v=>v+1);}}>تحديث الطلبات</button>
  {notice&&<p role="status">{notice}</p>}
  {items.map(row=><article className="un-row" key={row.id}>
   <p>المبلغ: <bdi>{money.format(row.amountMinor/100)}</bdi> · {row.status==="pending"?"قيد المراجعة":"بانتظار التحويل"}</p>
   <p>حساب المستثمر: <bdi>{row.uid}</bdi></p>
   <div className="un-actions">{row.status==="pending"?<><button type="button" disabled={busy} onClick={()=>submit(row,"approved")}>موافقة</button><button type="button" disabled={busy} onClick={()=>setDraft({id:row.id,status:"rejected",note:""})}>رفض</button></>:<button type="button" disabled={busy} onClick={()=>setDraft({id:row.id,status:"paid",note:""})}>تسجيل التحويل</button>}</div>
   {draft?.id===row.id&&<form onSubmit={e=>{e.preventDefault();submit(row,draft.status,draft.note);}}>
    <label className="un-field"><span>{draft.status==="paid"?"مرجع التحويل بعد تنفيذه":"سبب الرفض الظاهر للمستثمر"}</span><input required maxLength={160} value={draft.note} onChange={e=>setDraft({...draft,note:e.target.value})}/></label>
    <button type="submit" disabled={busy}>حفظ القرار</button>
   </form>}
  </article>)}
 </section>;
}
