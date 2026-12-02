import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {fields,fieldOf} from "../../four-sectors";
import {publishedFundSettings} from "../../published-content";
import {getPublication} from "../../universe-data";
import {telegramUrl} from "../../universe-copy";
import {UHeader,UFooter} from "../../universe-shell";
import {LuxuryPhoto} from "../../luxury-photo";
import {telegramTarget} from "../draft";
import AmountForm from "../amount-form";
import "../subscribe.css";

type Props={params:Promise<{fund:string}>};
export const revalidate=60;
export const dynamicParams=false;
export const generateStaticParams=()=>fields.map(f=>({fund:f.id}));

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const item=fieldOf((await params).fund);
  return {title:item?`اشتراك · ${item.name}`:"اشتراك",robots:{index:false,follow:false}};
}
export default async function Page({params}:Props){
  const item=fieldOf((await params).fund);if(!item)notFound();
  const {content,opportunities}=await getPublication();
  const settings=publishedFundSettings(content,opportunities)[item.id];
  const name=content.funds[item.id]?.name||item.name;
  const minimum=settings?.minimum;
  const chat=content.contact.telegramChat||telegramUrl;
  const active=minimum!==undefined&&minimum>0&&!content.contact.hideChat&&telegramTarget(chat);
  return <div className="uv sgf-universe"><UHeader/><main className="u-container sgf-subscribe">
    <nav className="u-crumb" aria-label="مسار الصفحة"><a href="/">الرئيسية</a><span aria-hidden="true">/</span><a href="/plans/">الصناديق</a><span aria-hidden="true">/</span><span aria-current="page">اشتراك</span></nav>
    <div className="sgf-subscribe-grid">
      <section className="sgf-subscribe-card"><span className="u-kicker">طلب اشتراك</span><h1>{name}</h1><p>{active?"اكتب المبلغ اللي تبي تستفسر عن الاشتراك فيه.":"ما فيه حد أدنى أو قناة اشتراك منشورة لهالصندوق الحين."}</p>
      {active&&<AmountForm fund={name} chat={chat} minimum={Math.round(minimum*100)}/>}
      {!active&&<a className="u-btn" href="/plans/">ارجع للصناديق</a>}
      </section>
      <div className="sgf-subscribe-art" aria-hidden="true"><LuxuryPhoto asset={content.funds[item.id]?.photo||item.id}/></div>
    </div>
  </main><UFooter/></div>;
}
