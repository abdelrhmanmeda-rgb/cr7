import { getPublication } from "./universe-data";
import { OpportunityBrowser } from "./opportunities/widgets";
import { HomeMetrics } from "./home-metrics";
import { SectorCatalog,SectorTerms } from "./sector-catalog";
import { publishedFundSettings } from "./published-content";
import {TelegramSubscription} from "./telegram-subscription";
import { fieldOf,type FieldId } from "./four-sectors";

export async function TrustNumbers(_props?:{cinematic?:boolean}){
  const {metrics,available}=await getPublication();
  return <HomeMetrics metrics={metrics} available={available}/>;
}

export async function FundCatalog({search,heading,compact,compare}:{search?:boolean;heading?:string;compact?:boolean;compare?:boolean}){
  const {opportunities,content}=await getPublication();
  return <SectorCatalog search={search} heading={heading} compact={compact} compare={compare} settings={publishedFundSettings(content,opportunities)} content={content}/>;
}

export async function FundTerms({id}:{id:FieldId}){
  const {opportunities,content}=await getPublication();
  return <SectorTerms id={id} settings={publishedFundSettings(content,opportunities)}/>;
}

export async function FundSubscribe({id,name}:{id:FieldId;name:string}){
  const {content,opportunities}=await getPublication();
  const minimum=publishedFundSettings(content,opportunities)[id]?.minimum;
  return minimum!==undefined&&minimum>0?<TelegramSubscription id={id} name={name} chat={content.contact.telegramChat} hidden={content.contact.hideChat}/>:null;
}

export async function OpportunityList({featured=false,sector}:{featured?:boolean;sector?:string}={}){
  const {opportunities,available}=await getPublication();
  const records=opportunities.filter(o=>!!fieldOf(o.sector) && (!featured || o.featured) && (!sector || o.sector===sector));
  return <OpportunityBrowser records={records} featured={featured} sector={sector} available={available}/>;
}
