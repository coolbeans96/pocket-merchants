'use strict';
/* Category drawings, made for this site. Each fits a 24 by 24 square. A category without one gets the plain dot, like "Unclear".
   short: the label on the category buttons. k: the name of its colour in style.css. */
const DOT='<circle cx="12" cy="12" r="4" fill="currentColor"/>';
const ICONS={
  'Cafes, coffee and desserts':{short:'Cafes',k:'cafe',d:'<path d="M4.5 9.5h11.5v5a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-5-5ZM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12.5 3v3"/>'},
  'Restaurants':{short:'Restaurants',k:'food',d:'<path d="M7.5 3v18M4 3v5a3.5 3.5 0 0 0 7 0V3M17.5 21V3c-2.6 1.8-3.5 5.5-3.5 10h3.5"/>'},
  'Services (printing, education, etc.)':{short:'Services',k:'serv',d:'<path d="M3 8h18v11.5H3ZM8.5 8V4.5h7V8M3 13.5h18"/>'},
  'Sports, leisure and travel':{short:'Sports and travel',k:'sport',d:'<path d="M2.5 9.5v5M6.5 6v12M17.5 6v12M21.5 9.5v5M6.5 12h11"/>'},
  'Beauty, health and pharmacy':{short:'Beauty and health',k:'care',d:'<path d="M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9Z"/>'},
  'Fashion and accessories':{short:'Fashion',k:'wear',d:'<path d="M8.5 3.5 2.5 7l2 4.5L7 10.5v10h10v-10l2.5 1 2-4.5-6-3.5a3.5 3.5 0 0 1-7 0Z"/>'},
  'Electronics and IT':{short:'Electronics',k:'tech',d:'<path d="M5 5h14v10.5H5ZM2 19.5h20"/>'},
  'Car parts, workshops and detailing':{short:'Cars',k:'cars',d:'<path d="M3 17v-5l2.5-6.5h13L21 12v5ZM3 12h18M6 17v3M18 17v3"/>'},
  'Home, furniture and hardware':{short:'Home and hardware',k:'home',d:'<path d="M5.5 11V7.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2V11M2.5 11h4v3.5h11V11h4v7.5h-19Z"/>'},
  'Groceries and convenience':{short:'Groceries',k:'shop',d:'<path d="M2.5 9.5h19l-2.5 11H5ZM7 9.5l3.5-6M17 9.5l-3.5-6M9.5 13.5v3M14.5 13.5v3"/>'},
  'Unclear':{short:'Unclear',k:'none',d:DOT}
};
const pic=c=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${(ICONS[c]||{d:DOT}).d}</svg>`;
const shortName=c=>ICONS[c]?ICONS[c].short:c;
const tone=c=>'k-'+(ICONS[c]?ICONS[c].k:'none');
