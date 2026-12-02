import {useEffect,useRef,useState,type FormEvent} from 'react';
import {fundIds,parseContent} from './PublicationContent';

const endpoint=(import.meta.env.VITE_SGF_UNIVERSE_API?.replace(/\/+$/,'')||'https://cr7-kappa.vercel.app')+'/api/universe/admin/publication';
const names={property:'الاستثمارات العقارية',gold:'الذهب والمعادن الثمينة',market:'الأسواق المالية والتداول',energy:'الطاقة والمشروعات'};
type ID=typeof fundIds[number];
type Fields={rate:string;minimum:string};
type Settings={funds:Record<ID,Fields>;chat:string;channel:string};
type Feed={version:1;revision:number;metrics:unknown[];opportunities:unknown[];content?:unknown};
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
function read(f?:Feed):Settings {
  const v=parseContent(f?.content,f?.opportunities);
  return {funds:Object.fromEntries(fundIds.map(id=>[id,{rate:v.funds[id].rate,minimum:v.funds[id].minimum}])) as Record<ID,Fields>,chat:v.contact.telegramChat,channel:v.contact.telegramChannel};
}
function number(value:string,max:number,label:string){
  const s=value.trim().replace(/[٠-٩]/gu,n=>String(n.charCodeAt(0)-0x660)).replace(/٫/gu,'.');
  if(!s)return null;
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(s)||Number(s)>max)throw Error('راجع '+label+'.');
  return Number(s);
}
async function api(token:string, init:RequestInit={}):Promise<Feed> {
  const res=await fetch(endpoint,{...init,cache:'no-store',headers:{Authorization:'Bearer '+token,...(init.body?{'Content-Type':'application/json'}:{})}});
  const body=await res.json().catch(()=>null);
  if(res.status===409)throw Error('فيه نسخة أحدث. حدّث الصفحة قبل ما تحفظ من جديد.');
  if(!res.ok||body?.success!==true||body.data?.version!==1||!Number.isSafeInteger(body.data.revision))throw Error(body?.message||'تعذّر تحميل الإعدادات أو حفظها.');
  return body.data;
}
export default function UniverseEditor({getToken}:{getToken:()=>Promise<string|undefined>}){
  const [feed,setFeed]=useState<Feed|null>(null),[draft,setDraft]=useState<Settings>(()=>read()),[busy,setBusy]=useState(true);
  const [confirmed,setConfirmed]=useState(false),[notice,setNotice]=useState(''),[reload,setReload]=useState(0);
  const get=useRef(getToken),lock=useRef(false);
  useEffect(()=>{get.current=getToken;},[getToken]);
  useEffect(()=>{
    const controller=new AbortController();
    (async()=>{try{
      const token=await get.current();if(!token)throw Error('سجّل الدخول بحساب الإدارة.');
      const result=await api(token,{signal:controller.signal});
      if(!controller.signal.aborted){setFeed(result);setDraft(read(result));setNotice('');}
    }catch(err){if(!controller.signal.aborted)setNotice(err instanceof Error?err.message:'تعذّر الاتصال.');}
    finally{if(!controller.signal.aborted)setBusy(false);}})();
    return ()=>controller.abort();
  },[reload]);
  const baseline=read(feed??undefined);
  const touched=fundIds.filter(id=>draft.funds[id].rate!==baseline.funds[id].rate||draft.funds[id].minimum!==baseline.funds[id].minimum);
  const dirty=touched.length>0||draft.chat!==baseline.chat||draft.channel!==baseline.channel;
  function edit(id:ID,key:keyof Fields,value:string){setDraft({...draft,funds:{...draft.funds,[id]:{...draft.funds[id],[key]:value}}});setConfirmed(false);}
  async function save(e:FormEvent){
    e.preventDefault();if(!feed||!dirty||busy||lock.current||touched.length&&!confirmed)return;
    lock.current=true;setBusy(true);setNotice('');
    try{
      const content=record(feed.content),funds={...record(content.funds)},contact={...record(content.contact)};
      for(const id of touched){
        const rate=number(draft.funds[id].rate,100,'نسبة العائد'),minimum=number(draft.funds[id].minimum,1e9,'الحد الأدنى');
        const publishTerms=rate!==null||minimum!==null;
        funds[id]={...record(funds[id]),rate,minimum,publishTerms,source:publishTerms?'إدارة صناديق الخليج الذكية':'',asOf:publishTerms?new Date().toISOString().slice(0,10):''};
      }
      if(draft.chat!==baseline.chat){contact.telegramChat=draft.chat;if(draft.chat.trim())contact.hideChat=false;}
      if(draft.channel!==baseline.channel)contact.telegramChannel=draft.channel;
      const token=await get.current();if(!token)throw Error('سجّل الدخول من جديد.');
      const result=await api(token,{method:'PUT',body:JSON.stringify({...feed,content:{...content,funds,contact}})});
      setFeed(result);setDraft(read(result));setConfirmed(false);setNotice('تم الحفظ. تظهر التعديلات بعد تحديث الموقع.');
    }catch(err){setNotice(err instanceof Error?err.message:'ما تم الحفظ.');}
    finally{setBusy(false);lock.current=false;}
  }
  return <form className="un-editor" dir="rtl" onSubmit={save}>
    <div className="un-banner"><div><small>صناديق الخليج الذكية</small><h3>إعدادات الصناديق والتواصل</h3><p>عدّل النسب والحدود الدنيا للصناديق الأربعة وروابط تيليجرام.</p></div></div>
    {feed?<fieldset disabled={busy}>
      <legend>العائد المستهدف والحد الأدنى</legend>
      {fundIds.map(id=><section key={id} className="un-row">
        <h3>صندوق {names[id]}</h3><div className="un-grid">
          <label className="un-field"><span>العائد الأسبوعي المستهدف (%)</span><input dir="ltr" inputMode="decimal" maxLength={16} value={draft.funds[id].rate} onChange={e=>edit(id,'rate',e.target.value)}/></label>
          <label className="un-field"><span>الحد الأدنى (دولار أمريكي)</span><input dir="ltr" inputMode="decimal" maxLength={16} value={draft.funds[id].minimum} onChange={e=>edit(id,'minimum',e.target.value)}/></label>
        </div>
      </section>)}
      {touched.length>0&&<label className="un-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>راجعت الأرقام وأعتمد نشرها</label>}
      <section className="un-row"><h3>تيليجرام</h3><div className="un-grid">
        <label className="un-field"><span>معرّف المحادثة</span><input dir="ltr" placeholder="@username" maxLength={160} value={draft.chat} onChange={e=>setDraft({...draft,chat:e.target.value})}/></label>
        <label className="un-field"><span>رابط القناة</span><input dir="ltr" placeholder="https://t.me/channel" maxLength={160} value={draft.channel} onChange={e=>setDraft({...draft,channel:e.target.value})}/></label>
      </div></section>
      <div className="un-foot"><button type="submit" disabled={busy||!dirty||touched.length>0&&!confirmed}>حفظ الإعدادات</button></div>
    </fieldset>:busy?<p role="status">جاري تحميل الإعدادات…</p>:<button type="button" onClick={()=>{setBusy(true);setReload(x=>x+1);}}>إعادة المحاولة</button>}
    {notice&&<p role="status" className="un-notice">{notice}</p>}
  </form>;
}
