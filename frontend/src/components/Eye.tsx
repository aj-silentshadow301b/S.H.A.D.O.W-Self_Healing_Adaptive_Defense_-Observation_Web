import { useEffect, useId, useRef, useState } from "react";

const centerX = 285;
const centerY = 110;
const fullTurn = 2 * Math.PI;

function polar(radius: number, angle: number) {
  const x = centerX + radius * Math.cos(angle);
  const y = centerY + radius * Math.sin(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

function arc(radius: number, start: number, end: number) {
  return `M${polar(radius, start)} A${radius} ${radius} 0 0 1 ${polar(radius, end)}`;
}

const circuits = [
  {
    path: "M186 43H163L145 25H77",
    pads: [
      [186, 43],
      [77, 25],
    ],
    color: "#bc8cff",
  },
  {
    path: "M159 66H125L110 51H52",
    pads: [
      [159, 66],
      [52, 51],
    ],
    color: "#70dff1",
  },
  {
    path: "M140 89H103L92 78H81",
    pads: [
      [140, 89],
      [81, 78],
    ],
    color: "#9f7cdd",
  },
  {
    path: "M142 131H104L92 143H53",
    pads: [
      [142, 131],
      [53, 143],
    ],
    color: "#bc8cff",
  },
  {
    path: "M165 155H135L116 174H72",
    pads: [
      [165, 155],
      [72, 174],
    ],
    color: "#70dff1",
  },
  {
    path: "M210 170H182L158 194H108",
    pads: [
      [210, 170],
      [108, 194],
    ],
    color: "#9f7cdd",
  },
];

const rimRows = Array.from({ length: 25 }, (_, index) => {
  const offset = (index - 12) * 7.35;
  return `M127 110C186 ${105 + offset} 232 ${106 + offset} 285 ${110 + offset * 0.76}
    S388 ${115 + offset} 443 110`;
});

const meshColumns = Array.from({ length: 77 }, (_, index) => {
  const position = (index + 1) / 78;
  const x = 127 + position * 316;
  const height = 66 * Math.sin(position * Math.PI);
  const bend = 20 * Math.sin(position * Math.PI * 2);
  return `M${x.toFixed(2)} ${(110 - height).toFixed(2)}
    Q${(x + bend).toFixed(2)} 110 ${x.toFixed(2)} ${(110 + height).toFixed(2)}`;
}).join(" ");

function makeIrisFibers() {
  let seed = 1841;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const layers = Array.from({ length: 8 }, () => "");
  for (let index = 0; index < 570; index++) {
    const angle = next() * fullTurn;
    const twist = (next() - 0.5) * 0.19;
    const inner = 21 + next() * 13;
    const outer = 43 + next() * 19;
    const layer = Math.floor(next() * layers.length);
    layers[layer] += `M${polar(inner, angle)} Q${polar(
      (inner + outer) / 2,
      angle + twist,
    )} ${polar(outer, angle + twist * 0.24)} `;
  }
  return layers;
}

const irisFibers = makeIrisFibers();
const ticks = Array.from({ length: 60 }, (_, index) => {
  const angle = (index * fullTurn) / 60;
  return `M${polar(70, angle)} L${polar(index % 5 === 0 ? 76 : 73, angle)}`;
}).join(" ");
const quadrants = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];

function EyeArtwork() {
  const id = useId();
  const glow = `${id}-glow`;
  const lens = `${id}-lens`;
  const pupil = `${id}-pupil`;
  return (
    <div className="hero-eye" aria-hidden="true">
      <div className="hero-eye-art">
        <svg
          viewBox="0 0 520 220"
          focusable="false"
          shapeRendering="geometricPrecision"
          textRendering="geometricPrecision"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id={glow}>
              <stop stopColor="#7930e6" stopOpacity=".32" />
              <stop offset="1" stopColor="#602896" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={lens}>
              <stop stopColor="#080710" />
              <stop offset=".34" stopColor="#1d0b38" />
              <stop offset=".42" stopColor="#8d51cf" />
              <stop offset=".49" stopColor="#321153" />
              <stop offset=".8" stopColor="#542682" />
              <stop offset="1" stopColor="#090713" />
            </radialGradient>
            <linearGradient id={pupil} x2="0" y2="1">
              <stop stopColor="#072334" />
              <stop offset=".5" stopColor="#08091c" />
              <stop offset="1" stopColor="#201137" />
            </linearGradient>
          </defs>
          <ellipse
            cx={centerX}
            cy={centerY}
            rx="215"
            ry="106"
            fill={`url(#${glow})`}
          />
          {["", "translate(543 220) scale(-1 -1)"].map((transform) => (
            <g key={transform} transform={transform || undefined}>
              {circuits.map(({ path, pads, color }) => (
                <g key={path} stroke={color}>
                  <path d={path} fill="none" strokeWidth="3.8" opacity=".18" />
                  <path d={path} fill="none" strokeWidth="1" opacity=".82" />
                  {pads.map(([x, y]) => (
                    <circle
                      key={x}
                      cx={x}
                      cy={y}
                      r="2.7"
                      fill="#160f29"
                      strokeWidth="1.1"
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
          <g fill="none">
            <path
              d="M38 110H505M285 6V213"
              stroke="#b072fd"
              strokeOpacity=".34"
              strokeDasharray="3 7"
            />
            <circle
              cx={centerX}
              cy={centerY}
              r="100"
              stroke="#a86df4"
              strokeOpacity=".25"
            />
            <g stroke="#b567ff">
              {rimRows.map((path, index) => {
                const edge = Math.abs(index - 12) / 12;
                return (
                  <path
                    key={path}
                    d={path}
                    strokeOpacity={0.2 + 0.62 * edge ** 2}
                    strokeWidth={edge === 1 ? 1.5 : 0.65}
                  />
                );
              })}
            </g>
            <path
              d={meshColumns}
              stroke="#c085ff"
              strokeOpacity=".46"
              strokeWidth=".65"
            />
          </g>
          <circle cx={centerX} cy={centerY} r="62" fill={`url(#${lens})`} />
          <g fill="none" stroke="#cb92ff" strokeLinecap="round">
            {irisFibers.map((path, layer) => (
              <path
                key={layer}
                d={path}
                strokeWidth={0.46 + layer * 0.08}
                strokeOpacity={0.22 + layer * 0.08}
              />
            ))}
          </g>
          <g fill="none">
            {[58, 59.3, 60.6, 61.9, 63.2, 64.5].map((radius, index) => (
              <circle
                key={radius}
                cx={centerX}
                cy={centerY}
                r={radius}
                stroke="#c579ff"
                strokeOpacity={0.18 + index * 0.06}
                strokeWidth=".65"
              />
            ))}
            <path
              d={ticks}
              stroke="#c489ff"
              strokeOpacity=".66"
              strokeWidth=".8"
            />
            {quadrants.map((angle) => (
              <g key={angle}>
                <path
                  d={arc(83, angle + 0.18, angle + 0.45)}
                  stroke="#8beaff"
                  strokeWidth="1.5"
                />
                <path
                  d={arc(86, angle + 0.47, angle + 1.19)}
                  stroke="#b888f6"
                  strokeWidth=".8"
                />
                <path
                  d={arc(48, angle + 0.44, angle + 0.76)}
                  stroke="#c6afff"
                  strokeWidth=".8"
                />
              </g>
            ))}
            <path
              d="M115 30H102V42M457 30H470V42M102 177V189H115M457 189H470V177M70 110H76M73 107V113M486 110H492M489 107V113"
              stroke="#b986f0"
              strokeOpacity=".7"
            />
            <path
              d="M258 93V83H268M302 83H312V93M258 127V137H268M302 137H312V127"
              stroke="#e0bcff"
              strokeWidth="1.45"
            />
            <circle
              cx={centerX}
              cy={centerY}
              r="23"
              stroke="#cd8dff"
              strokeWidth="1.25"
            />
          </g>

          <path
            d="M285 90 302.3 100V120L285 130 267.7 120V100Z"
            fill={`url(#${pupil})`}
            stroke="#8de9ff"
            strokeWidth="1.2"
          />
          <g fill="none" strokeWidth=".75">
            <path d="M276 98 272 104V114L276 119" stroke="#60d6ef" />
            <path d="M294 98 298 104V114L294 119" stroke="#b37df3" />
          </g>
          <rect x="275" y="118" width="2" height="2" fill="#a7f2ff" />
          <rect x="293" y="118" width="2" height="2" fill="#d4baff" />
          <g
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            textAnchor="middle"
            dominantBaseline="central"
          >
            <text x={centerX} y="102" fontSize="6" fill="#97e6ff">
              0xA7
            </text>
            <text x={centerX} y="110" fontSize="8" fill="#efffff">
              {"{01}"}
            </text>
            <text x={centerX} y="118" fontSize="6" fill="#d5b6ff">
              101
            </text>
          </g>
        </svg>
        <div className="hero-eye-sweep" />
      </div>
    </div>
  );
}

export function Eye() {
  const [zoomed, setZoomed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!zoomed) return;
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, [zoomed]);

  return (
    <>
      <div className="hero-eye">
        <button
          type="button"
          className="hero-eye-trigger"
          aria-label="Expand the cyber eye illustration"
          title="Expand eye detail"
          onClick={() => setZoomed(true)}
        >
          <span className="hero-eye-art">
            <EyeArtwork />
          </span>
        </button>
      </div>
      {zoomed && (
        <dialog
          ref={dialog}
          className="eye-dialog"
          aria-labelledby="eye-dialog-title"
          onCancel={() => setZoomed(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setZoomed(false);
          }}
        >
          <section className="eye-dialog-panel">
            <header className="eye-dialog-header">
              <div>
                <span className="module-tag">SHADOW OPTIC / VECTOR FEED</span>
                <h2 id="eye-dialog-title">High detail eye view</h2>
              </div>
              <button
                type="button"
                className="eye-dialog-close"
                aria-label="Close high detail eye view"
                onClick={() => setZoomed(false)}
                autoFocus
              >
                ×
              </button>
            </header>
            <div className="eye-dialog-art">
              <div className="hero-eye-art">
                <EyeArtwork />
              </div>
            </div>
            <p className="eye-dialog-note">
              Live vector rendering · detail stays sharp as you zoom
            </p>
          </section>
        </dialog>
      )}
    </>
  );
}
