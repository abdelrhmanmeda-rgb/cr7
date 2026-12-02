"use client";

import {useId,useState,type FormEvent} from "react";
import {parseMinor} from "./draft";
import {formatSubscriptionAmount,subscriptionLink} from "./draft";

export default function AmountForm({minimum,chat,fund}:{minimum:number;chat:string;fund:string}){
  const [value,setValue]=useState(""),[touched,setTouched]=useState(false);
  const id=useId(),minId=id+"-minimum",errorId=id+"-error";
  const minor=parseMinor(value);
  const href=minor!==undefined?subscriptionLink(chat,fund,minor,minimum):"";
  const error=touched&&!href?(minor!==undefined&&minor<minimum
    ?`المبلغ لازم يكون ${formatSubscriptionAmount(minimum)} أو أكثر.`
    :"أدخل مبلغ استثمار صحيح بالدولار، بمنزلتين عشريتين كحد أقصى."):"";
  function submit(e:FormEvent){e.preventDefault();if(href)window.location.assign(href);else setTouched(true);}
  return <form className="sgf-subscribe-form" onSubmit={submit} noValidate>
    <div className="sgf-minimum" id={minId}><span>الحد الأدنى للاشتراك</span><strong><bdi>{formatSubscriptionAmount(minimum)}</bdi></strong></div>
    <label htmlFor={id}>مبلغ الاستثمار بالدولار</label>
    <input id={id} inputMode="decimal" dir="ltr" value={value} onChange={e=>setValue(e.target.value)} onBlur={()=>{if(value.trim())setTouched(true);}} maxLength={16} placeholder={(minimum/100).toString()} aria-invalid={Boolean(error)} aria-describedby={error?minId+" "+errorId:minId}/>
    {error&&<p className="sgf-form-error" id={errorId} role="status">{error}</p>}
    {href?<a className="u-btn gold" href={href} rel="noreferrer">اشترك</a>:<button className="u-btn gold" type="submit">اشترك</button>}
  </form>;
}

