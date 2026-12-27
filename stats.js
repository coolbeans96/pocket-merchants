'use strict';
/* Anonymous counting with GoatCounter. The account's address is in index.html, twice: on the GoatCounter script tag and in
   connect-src at the top. Without it nothing is sent.
   Never count what people type or where they are: the Privacy text in the footer promises that.
   To leave out your own visits, open the site once with #toggle-goatcounter at the end of the address. */
window.goatcounter={path:()=>location.pathname};
/* The counter may be blocked or missing, and the site must work the same without it */
function tally(name){
  if(!document.querySelector('script[data-goatcounter]')?.dataset.goatcounter)return;
  try{window.goatcounter.count?.({path:()=>name,title:name,referrer:'',event:true})}catch{}
}
