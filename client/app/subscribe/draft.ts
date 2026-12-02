const dollars=new Intl.NumberFormat("ar-EG",{style:"currency",currency:"USD",currencyDisplay:"name",minimumFractionDigits:0,maximumFractionDigits:2});
export const formatSubscriptionAmount=(minor:number)=>dollars.format(minor/100);
export const telegramTarget=(url:string)=>/^https:\/\/t\.me\/[a-z][a-z0-9_]{3,32}$/i.test(url);
export function subscriptionLink(base:string,fund:string,amountMinor:number,minimumMinor:number){
  if(!telegramTarget(base)||!fund.trim()||!Number.isSafeInteger(minimumMinor)||minimumMinor<0||!Number.isSafeInteger(amountMinor)||amountMinor<=0||amountMinor<minimumMinor)return "";
  const url=new URL(base);
  url.searchParams.set("text",`أود الاشتراك في ${fund} بمبلغ استثمار قدره ${formatSubscriptionAmount(amountMinor)}.`);
  return url.href;
}

export function parseMinor(input:string){
  const normalized=input.trim().replace(/[٠-٩]/gu,c=>String(c.charCodeAt(0)-0x660)).replace(/[۰-۹]/gu,c=>String(c.charCodeAt(0)-0x6f0)).replace(/٫/gu,".");
  const m=/^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(normalized);
  if(!m)return undefined;
  const value=Number(m[1])*100+Number((m[2]||"").padEnd(2,"0"));
  return Number.isSafeInteger(value)&&value>0&&value<=100_000_000_000?value:undefined;
}
