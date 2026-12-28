import { useId } from "react";

/** A lombada une as duas encostas. A gravura usa as mesmas tintas do texto. */
export function Almanac() {
  const id = useId();
  return (
    <svg className="almanac" viewBox="0 0 460 235" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0V4" stroke="currentColor" strokeWidth="1.6" />
        </pattern>
      </defs>
      <circle cx="282" cy="84" r="49" fill="var(--sol)" />
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M77 92 Q121 73 147 83 T226 85 T321 84 T386 86" />
        <path d="M49 105 Q99 90 158 112 Q225 92 261 106 Q331 69 411 103 L419 149 H41Z" fill="var(--papel)" />
        <path d="M49 105 Q99 90 158 112 Q225 92 261 106 Q331 69 411 103 L419 149 H41Z" fill={`url(#${id})`} />
        <path d="M34 119 Q120 103 188 127 T303 121 Q358 104 425 115 L444 162H16Z" fill="var(--papel)" />
        <g strokeWidth="1.8">
          <path d="M150 42q11 0 14 6 5-9 16-10M185 61q8 0 11 5 3-6 10-7M119 64q7-1 11 4 2-6 11-7" />
        </g>
        <g fill="currentColor">
          {[[72,75,11,62],[97,51,12,83],[116,94,8,42],[352,95,9,38],[370,77,10,62]].map(([x,y,w,h]) =>
            <g key={x}>
              <path d={`M${x} ${y} q${-2*w} ${h} 0 ${h} q${2*w} 0 0 ${-h}Z`} />
              <path d={`M${x} ${y+h-6}v24`} strokeWidth="2"/>
            </g>)}
        </g>
        {[false,true].map(mirror =>
          <g key={String(mirror)} transform={mirror ? "translate(460 0) scale(-1 1)" : undefined}>
            <path d="M7 179Q129 153 230 213V163Q140 97 27 131Z" fill="var(--papel)" strokeWidth="2"/>
            {Array.from({length:9},(_,i) =>
              <path key={i} d={`M${25-i*1.9} ${136+4.7*i} Q${140-i} ${103+i*5.5} 230 ${168+5*i}`} strokeWidth={i>5?1.7:1}/>)}
            <path d="M6 187Q125 161 230 221" strokeWidth="5" />
          </g>)}
      </g>
    </svg>
  );
}
