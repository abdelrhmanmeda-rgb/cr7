import type { FieldId } from "./four-sectors";
import { telegramUrl } from "./universe-copy";
import { telegramTarget } from "./subscribe/draft";

export function TelegramSubscription({id,name,chat,hidden=false}:{id:FieldId;name:string;chat?:string;hidden?:boolean}){
  if(hidden||!telegramTarget(chat||telegramUrl))return null;
  return <a className="u-btn gold sgf-telegram-subscribe" href={`/subscribe/${id}/`} aria-label={`اشتراك — ${name}`}>اشتراك</a>;
}
