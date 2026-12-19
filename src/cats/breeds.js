// @ts-nocheck
/** The seven cats: breed, colours and markings. Add a cat by adding a row. */
export const BREEDS=[
 {name:"Furball",breed:"orange tabby",w:112,body:"#f39a54",belly:"#ffe3c8",ear:"#f39a54",paw:"#f39a54",leg2:"#e2833d",tail:"#f39a54",eye:"#c9a227",whisk:"#fff",yarn:"#e8527a",col:"#ff5a8a",
  pat:`<path d="M27 25c1.6 4 1.6 8 0 11.5M35 24c1.6 4 1.6 8 0 11.5M19.5 29.5c1.2 3 1.2 6 0 8.5" stroke="#dd7934" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  face:`<path d="M57 12.5c.8 2 .8 4 0 5.2M61 11.5v6M65 12.5c-.8 2-.8 4 0 5.2" stroke="#dd7934" stroke-width="2" stroke-linecap="round"/>`},
 {name:"Mochi",breed:"Siamese",w:106,body:"#f4e8d6",belly:"#fcf6ee",ear:"#5b3a29",paw:"#5b3a29",leg2:"#6b4836",tail:"#5b3a29",eye:"#4fa3e8",whisk:"#fff",yarn:"#2fa66a",col:"#4fa3e8",
  pat:"",face:`<ellipse cx="61.5" cy="29.5" rx="9.5" ry="7.8" fill="#6b4836" opacity=".88"/>`},
 {name:"Oreo",breed:"tuxedo",w:109,body:"#262626",belly:"#ffffff",ear:"#262626",paw:"#ffffff",leg2:"#262626",tail:"#262626",eye:"#8fd14f",whisk:"#9a9a9a",yarn:"#f5a524",col:"#ef4444",
  pat:"",face:`<path d="M61.6 17.5 L57.5 31 L66 31Z" fill="#fff"/><ellipse cx="61.7" cy="31.5" rx="8.2" ry="6" fill="#fff"/>`},
 {name:"Luna",breed:"British Shorthair",w:123,body:"#8f9bab",belly:"#aab5c3",ear:"#8f9bab",paw:"#8f9bab",leg2:"#7e8a9b",tail:"#8f9bab",eye:"#ef9f2f",whisk:"#e6e9ee",yarn:"#a78bfa",col:"#ffd23f",
  pat:"",face:""},
 {name:"Biscuit",breed:"calico",w:106,body:"#fffaf2",belly:"#ffffff",ear:"#e8893a",paw:"#fffaf2",leg2:"#f1e9dc",tail:"#e8893a",eye:"#d4a017",whisk:"#a8a8a8",yarn:"#4fa3e8",col:"#22c55e",
  pat:`<ellipse cx="25" cy="33" rx="8.5" ry="6.5" fill="#e8893a"/><ellipse cx="42" cy="29.5" rx="7" ry="5" fill="#2e2e2e"/><ellipse cx="18" cy="41" rx="4" ry="3" fill="#2e2e2e"/>`,
  face:`<path d="M61 26 L46 26 A15 15 0 0 1 61 11 Z" fill="#2e2e2e"/><path d="M61 26 L61 11 A15 15 0 0 1 76 26 Z" fill="#e8893a"/>`},
 {name:"Millie",breed:"pure white cat",w:108,body:"#ffffff",belly:"#ffffff",ear:"#ffffff",paw:"#ffffff",leg2:"#f3f3f7",tail:"#ffffff",eye:"#5bb8e8",whisk:"#b9b9c4",yarn:"#ff8fb3",col:"#ff8fb3",cc:"#d6457a",
  pat:"",face:""},
 {name:"Max",breed:"blue-grey Indian tabby",w:116,body:"#8793a3",belly:"#b3bcc8",ear:"#78869a",paw:"#8793a3",leg2:"#6b7788",tail:"#4a5361",eye:"#a8c438",whisk:"#f2f2f2",yarn:"#ffb020",col:"#3b82f6",
  pat:`<path d="M16 30c1.5 3.5 1.5 7 0 10.5M22.5 27c1.8 4.5 1.8 9 0 13M29.5 24.5c1.8 4.5 1.8 9 0 13.5M36.5 24c1.6 4 1.6 8 0 12" stroke="#262b33" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
  face:`<path d="M56.5 12l1.7 5.5M61 10.8v7M65.5 12l-1.7 5.5" stroke="#262b33" stroke-width="2" stroke-linecap="round"/><path d="M45.2 24.5l4 .8M45.2 28.5l4-.2M76.8 24.5l-3 .8M76.8 28.5l-3-.2" stroke="#262b33" stroke-width="1.7" stroke-linecap="round"/>`}
];
export const CAT_DEFAULTS=BREEDS.map(b=>b.name);
export function catSVG(c){
 const eye=x=>`<g class="eye"><circle cx="${x}" cy="25.5" r="4.6" fill="${c.eye}"/><circle cx="${x}" cy="25.9" r="3.1" fill="#1c1c1a"/><circle cx="${x+1.5}" cy="24.2" r="1.5" fill="#fff"/><circle cx="${x-1.3}" cy="27.2" r=".7" fill="#fff"/></g>`;
 return `<svg viewBox="0 0 80 60" aria-hidden="true">
 <path class="tail" d="M15 40 C4 38 1 26 6 16" stroke="${c.tail}" stroke-width="7" fill="none" stroke-linecap="round"/>
 <g class="back"><rect class="leg a" x="17" y="45" width="8.5" height="10" rx="4.2" fill="${c.leg2}"/><rect class="leg b" x="27" y="45" width="8.5" height="10" rx="4.2" fill="${c.paw}"/></g>
 <rect class="leg b" x="44" y="45" width="8.5" height="10" rx="4.2" fill="${c.leg2}"/>
 <rect class="leg a f1" x="54" y="45" width="8.5" height="10" rx="4.2" fill="${c.paw}"/>
 <g class="bod">
  <ellipse cx="36" cy="39" rx="26.5" ry="16" fill="${c.body}"/>${c.pat}
  <ellipse cx="41" cy="45.5" rx="15.5" ry="7.5" fill="${c.belly}"/>
  <g class="head">
   <path d="M47.5 19 L48 2.5 L59 12.5 Z M63 12.5 L74 2.5 L74.5 19 Z" fill="${c.ear}" stroke="${c.ear}" stroke-width="2" stroke-linejoin="round"/>
   <path d="M50.2 13.5 L50.4 7.2 L56 12.4 Z M66 12.2 L71.8 7 L72 13.8 Z" fill="#ffb3b3"/>
   <circle cx="61" cy="26" r="17" fill="${c.body}"/>${c.face}<ellipse cx="54" cy="14.5" rx="5.5" ry="2.4" fill="#fff" opacity=".28" transform="rotate(-24 54 14.5)"/>
   <ellipse cx="50.6" cy="32.6" rx="3.8" ry="2.4" fill="#ff7a96" opacity=".6"/><ellipse cx="72.4" cy="32.6" rx="3.8" ry="2.4" fill="#ff7a96" opacity=".6"/>
   <path d="M49.5 39.5Q61 47.5 72.5 39.5" stroke="${c.col||"#ff5a8a"}" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="61" cy="44" r="2.5" fill="#ffd23f" stroke="#c99a10" stroke-width=".6"/><path d="M61 42.8v2.5" stroke="#c99a10" stroke-width=".6"/>
   <g class="lid">${eye(55.6)}${eye(67.6)}</g>
   <path class="shut" d="M52.5 26q3 2.6 6 0M64.6 26q3 2.6 6 0" stroke="#1c1c1a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
   <path d="M60.5 28.9h2.6l-1.3 1.5z" fill="#ff6b8a"/>
   <ellipse class="mouth" cx="61.8" cy="33" rx="2.6" ry="3" fill="#7a2030"/><ellipse class="mouth" cx="61.8" cy="34.6" rx="1.5" ry="1" fill="#ff8fa3"/>
   <path d="M61.8 30.4q-1.6 2-3.2.8M61.8 30.4q1.6 2 3.2.8" stroke="#1c1c1a" stroke-width="1" fill="none" stroke-linecap="round"/>
   <path d="M70.5 29h8M70.5 31l7 2M52.5 29h-8M52.5 31l-7 2" stroke="${c.whisk}" stroke-opacity=".75" stroke-width=".7"/>
  </g>
 </g>
 <text class="zz" x="72" y="6" font-size="10" font-weight="700" fill="var(--muted)">z</text>
 </svg>`}
