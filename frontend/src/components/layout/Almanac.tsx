import { useId } from "react";

/** Cena decorativa. O mesmo desenho acompanha a agenda e a entrada no Virtual2. */
export function Almanac() {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  const stars = [
    [46,113,6],[110,41,4],[151,74,9],[303,37,7],[443,88,5],[474,151,9],
    [128,181,6],[391,144,8],[67,187,3],[348,73,3],[220,24,3],[26,56,3]
  ];
  return (
    <svg className="almanac" viewBox="0 0 500 330" aria-hidden="true" focusable="false">
      <defs>
        {[
          ["fur","#ffd28b","#ec884c"],["ear","#b95e46","#8c4139"],
          ["phones","#ffaf90","#fe5b78"],["hood","#94fff1","#35b6b6"],
          ["book","#b3acff","#7062db"],["paper","#fff6da","#ffdaaa"],
          ["wood","#9361b1","#563583"]
        ].map(([name,from,to])=>
          <linearGradient key={name} id={id+"-"+name} x2="0.25" y2="1">
            <stop stopColor={from}/><stop offset="1" stopColor={to}/>
          </linearGradient>)}
        <radialGradient id={id+"-glow"}><stop stopColor="#fff0a9" stopOpacity=".36"/><stop offset="1" stopColor="#fff0a9" stopOpacity="0"/></radialGradient>
      </defs>
      <circle cx="402" cy="62" r="85" fill={paint("glow")}/>
      <path d="M415 27a35 35 0 1 1-42 54c34 7 50-25 42-54" fill="#ffe29a"/>
      <g fill="#ffeaac">{stars.map(([x,y,r])=>
        <path key={x} transform={`translate(${x} ${y}) scale(${r/10})`} d="M0-12Q2-2 10 0Q2 2 0 12Q-2 2-10 0Q-2-2 0-12"/>)}</g>
      <path d="M0 238q53-86 134-18T337 206Q437 128 507 203V330H0Z" fill="#b69cff" opacity=".22"/>
      <path d="M0 275Q73 215 196 249T391 235Q438 195 510 216V330H0Z" fill="#362d77" opacity=".72"/>
      <g stroke="#372349" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        {/* Mesa e cadernos */}
        <path d="M22 285Q130 272 500 279V337H-10Z" fill={paint("wood")} stroke="none"/>
        <ellipse cx="263" cy="295" rx="195" ry="14" fill="#391f61" opacity=".54" stroke="none"/>
        <g transform="rotate(-5 76 258)">
          <rect x="35" y="260" width="104" height="26" rx="7" fill="#75e6e7"/>
          <path d="M45 267h84v12H45Q39 273 45 267" fill="#ffebc8" stroke="none"/>
          <rect x="50" y="234" width="96" height="25" rx="6" fill="#fc8b76"/>
          <path d="M57 241h74v10H57" stroke="#ffedcb" fill="#ffedcb"/>
          <path d="M47 233l56-26 13 3-6 10-56 23Z" fill="#ffcf68"/>
        </g>
        {/* Moletom, orelhas e arco dos fones */}
        <path d="M158 280Q143 226 187 201Q321 172 344 228Q365 258 352 284Z" fill={paint("hood")}/>
        <path d="M174 152C161 20 355 8 346 148" fill="none" strokeWidth="23"/>
        <path d="M174 152C161 20 355 8 346 148" fill="none" stroke="#ff827f" strokeWidth="13"/>
        <path d="M187 90Q222 33 286 58" stroke="#ffd2ad" strokeWidth="4" fill="none"/>
        <rect x="144" y="130" width="44" height="64" rx="22" fill={paint("phones")}/>
        <path d="M190 109C144 80 196 38 214 87M292 91C316 44 355 90 318 114" fill={paint("fur")}/>
        <path d="M190 96q-12-14 6-10M308 95q0-12 10-6" fill="none" stroke="#ab5a45" strokeWidth="8"/>
        {/* Capivara */}
        <path d="M176 135C178 91 218 72 257 75C303 78 327 105 336 152C359 225 313 237 239 234C178 234 134 223 150 179Q156 161 176 135Z" fill={paint("fur")}/>
        <path d="M200 112Q223 86 266 91" fill="none" stroke="#ffe2a8" strokeWidth="8"/>
        <path d="M166 213Q225 233 317 205Q305 238 210 229Z" stroke="none" fill="#cb6949"/>
        <ellipse cx="219" cy="185" rx="63" ry="38" fill={paint("ear")} stroke="none"/>
        <ellipse cx="218" cy="175" rx="58" ry="27" fill="#b96449" stroke="none"/>
        <path d="M193 169q-3-7 3-8M221 168q4-7-2-9M201 193q12 10 25 0" fill="none" stroke="#492a3a" strokeWidth="6"/>
        <g fill="#382338" stroke="none">
          <ellipse cx="188" cy="138" rx="6.5" ry="9"/><ellipse cx="268" cy="140" rx="7" ry="10"/>
          <circle cx="186" cy="135" r="2.4" fill="white"/><circle cx="266" cy="136" r="2.5" fill="white"/>
          <ellipse cx="285" cy="164" rx="13" ry="7" fill="#ff826f"/>
          <path d="M279 161l-3 5m11-5-3 5m11-5-3 5" stroke="#ffb497" strokeWidth="3"/>
        </g>
        <path d="M312 88Q343 112 331 150" fill="none" strokeWidth="16"/>
        <path d="M312 88Q343 112 331 150" fill="none" stroke="#ff827f" strokeWidth="8"/>
        <g transform="rotate(-10 333 165)">
          <rect x="304" y="127" width="58" height="78" rx="26" fill="#c8466a"/>
          <rect x="317" y="133" width="49" height="66" rx="23" fill={paint("phones")}/>
          <path d="M327 154q4-14 20-11" fill="none" stroke="#ffcbab" strokeWidth="5"/>
          <path d="M343 153l4 9 10 1-8 7 2 10-9-5-9 4 2-10-6-7 10-1Z" fill="#ffedb7" stroke="none"/>
        </g>
        <path d="M303 219Q319 207 341 207Q359 212 347 235L321 255" fill={paint("hood")}/>
        {/* Livro aberto, marca-página, patas e caneca */}
        <path d="M134 208Q175 207 218 232Q263 209 301 216L286 269L214 285L144 265Z" fill={paint("paper")}/>
        <path d="M123 218Q169 216 218 240Q260 220 310 224L293 282Q252 284 218 301Q185 284 143 280Z" fill={paint("book")}/>
        <path d="M218 241v56M231 246q27-12 67-14M139 227q32 1 66 16" fill="none" stroke="#d9ceff" strokeWidth="4"/>
        <path d="M249 210l-1 31 9-7 7 4 1-30" fill="#ffcc6d" strokeWidth="3"/>
        <path d="M164 244l5 10 12 3-10 6-2 11-7-11-12-4 9-4Z" fill="#ffe696" stroke="none"/>
        <path d="M147 251c-11-16-33-9-31 9q0 20 26 19c17 0 20-14 5-28ZM307 251c12-14 36-3 31 15q-5 18-33 14c-13-2-14-14 2-29Z" fill={paint("fur")}/>
        <path d="M132 267l-4 7m14-4-3 6m179-7 4 7m-14-8 4 8" strokeWidth="3"/>
        <path d="M433 250q43-13 31 16-4 11-28 11" fill="none" strokeWidth="14"/>
        <path d="M433 250q43-13 31 16-4 11-28 11" fill="none" stroke="#ffba79" strokeWidth="6"/>
        <path d="M384 239h60l-4 43q-1 11-25 11t-27-10Z" fill="#ffb56b"/>
        <ellipse cx="414" cy="239" rx="30" ry="7" fill="#9b523f"/>
        <path d="M413 276c-32-17-6-27 0-16 8-11 28 0 0 16" fill="#fff2c4" stroke="none"/>
        <path d="M408 221q6-7 0-15t2-17m15 30q8-6 0-16" fill="none" stroke="#fff5e5" opacity=".65" strokeWidth="4"/>
      </g>
    </svg>
  );
}
