/** Páginas do livro em perspectiva. A lombada mantém as duas metades alinhadas. */
export function Almanac() {
  return (
    <svg className="almanac" viewBox="0 0 540 320" fill="none" aria-hidden="true" focusable="false">
      {[-1,1].map(side => (
        <g key={side} transform={`translate(270 0) scale(${side} 1)`}>
          {Array.from({length:22}, (_, n) => (
            <path key={n} d={`M0 274 C49 ${231 - n*3.6} ${143-n*2.7} ${225 - n*8.7} ${251-n*4.6} ${240-n*9.6}
              L${251-n*4.6} ${255-n*7.1} Q${85-n} ${233-n*6.4} 0 276`}
              stroke={n===21 ? "#cdffce" : "#adffbe"} strokeWidth={n===21 ? 2.6 : 1.3}
              strokeOpacity={0.25+n*.035} fill="#111612" />
          ))}
        </g>
      ))}
    </svg>
  );
}
