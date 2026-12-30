import { memo } from "react";

// Deterministic contours keep server rendering and hydration identical.
function noise(n: number) {
  const v = Math.sin(n * 731 + 81) * 43758.5453;
  return v - Math.floor(v);
}

function range(height: number, phase: number, amplitude: number) {
  const points = Array.from({ length: 361 }, (_, i) => {
    const x = i * 2;
    const y = height + amplitude * (Math.sin(x / 67 + phase) +
      .39 * Math.cos(x / 25 + phase) + .1 * Math.sin(x / 6) + .12 * noise(i));
    return `${x},${y.toFixed(1)}`;
  });
  return `M0 211 L${points.join(" ")} L720 211Z`;
}

function Grove({ count, start, width, base, slope, scale }: {
  count: number; start: number; width: number; base: number; slope: number; scale: number;
}) {
  return Array.from({ length: count }, (_, i) => {
    const x = i / count;
    const height = (.25 + noise(i + start) * .8) * scale * (1 + x);
    return <use key={i} href="#cedar" transform={`translate(${start + width * x} ${base + slope * x + noise(i) * 4}) scale(${height})`} />;
  });
}

export const Landscape = memo(function Landscape() {
  return (
    <svg className="landscape" viewBox="0 0 720 260" preserveAspectRatio="xMaxYMax slice" aria-hidden>
      <defs>
        <linearGradient id="wash" x2="0" y2="1">
          <stop stopColor="var(--ridge)" stopOpacity=".55" />
          <stop offset="1" stopColor="var(--sky)" stopOpacity=".65" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="var(--sky)" />
          <stop offset="1" stopColor="var(--ridge)" stopOpacity=".28" />
        </linearGradient>
        <filter id="paper">
          <feTurbulence type="fractalNoise" baseFrequency=".61" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <path id="cedar" d="M0 1L-1 -6 -8 -5 -5 -8 -10 -7 -4 -13 -7 -12 -3 -17 -6 -16 -2 -22 -4 -21 -1 -28 0 -35 2 -25 4 -22 2 -22 6 -16 3 -17 8 -11 4 -12 10 -7 6 -8 8 -5 1 -6 1 1Z" />
        <path id="bird" d="M0 0q6 -1 9 5 3 -7 10 -8 -6 3 -10 11Q5 2 0 0" />
      </defs>
      <g fill="var(--sun)">
        <circle cx="464" cy="84" r="47" />
        <g className="night-sky">
          {Array.from({length: 40}, (_, i) => <circle key={i} cx={noise(i) * 720} cy={noise(i+45)*97} r={noise(i)*1.1} />)}
        </g>
      </g>
      <g fill="var(--sky)" opacity=".55">
        <path d="M235 72 Q391 66 492 71 L372 75Z M406 81 Q544 78 604 81Z M401 104 Q470 101 565 105Z" />
      </g>
      <path d={range(136, 3, 30)} fill="var(--ridge)" opacity=".23" />
      <path d="M80 179L204 129 245 106 275 82 310 48 320 49 330 46 343 48 356 61 365 72 414 108 444 125 548 172Z" fill="url(#wash)" />
      <path d="M244 107L275 82 310 48 320 49 330 46 343 48 356 61 365 72 392 92 356 74 368 91 337 65 343 76 325 61 321 71 311 67 291 89 298 70 272 94 284 76Z" fill="var(--snow)" opacity=".83" />
      <path d={range(150, .8, 27)} fill="url(#wash)" />
      <path d={range(178, 2.8, 19)} fill="var(--ridge)" opacity=".32" />
      <g fill="var(--ridge)" opacity=".65">
        <path d="M720 108L507 174 402 194 380 203H720Z" />
        <Grove start={405} width={315} base={197} slope={-84} scale={.48} count={147} />
        <Grove start={102} width={225} base={140} slope={60} scale={.47} count={97} />
        <path d="M0 116L320 196 370 204H0Z" />
      </g>
      <path fill="url(#lake)" d="M0 201H720V260H0Z" />
      <g fill="var(--ridge)" opacity=".31">
        <path d="M0 197L400 202 0 222Z M420 202L720 196 720 238Z" />
        {Array.from({length: 80}, (_, i) => (
          <rect key={i} x={noise(i)*720} y={202+noise(i+23)*58} width={4+noise(i+2)*72} height=".75" />
        ))}
      </g>
      <g fill="var(--deep)">
        <path d="M488 218L508 213 537 212 549 207 561 207 582 200 589 194 720 161V260H618L640 252 579 248 603 243 561 240 546 233 585 229 567 222Z" />
        <Grove start={582} width={154} base={206} slope={-49} scale={1.55} count={57} />
        <Grove start={665} width={60} base={182} slope={-14} scale={2.1} count={12} />
        <path d="M497 164 Q527 172 558 164 L554 170 Q529 175 501 170Z M508 172H514L512 215H505Z M541 172H547L550 214H543Z M501 181H554V185H501Z M526 171H530V184H526Z" />
        <use href="#bird" transform="translate(370 50) scale(.84)" />
        <use href="#bird" transform="translate(396 39) scale(.55)" />
        <use href="#bird" transform="translate(396 65) scale(.46)" />
        <use href="#bird" transform="translate(252 58) scale(.45)" />
      </g>
      <g className="petals" fill="var(--sun)">
        {Array.from({length: 42}, (_, i) => (
          <ellipse key={i} transform={`translate(${noise(i)*670} ${noise(i+11)*240}) rotate(${i*39})`} rx="3.5" ry="1.5" />
        ))}
      </g>
      <rect width="720" height="260" filter="url(#paper)" opacity=".16" style={{mixBlendMode:"multiply"}} />
    </svg>
  );
});
