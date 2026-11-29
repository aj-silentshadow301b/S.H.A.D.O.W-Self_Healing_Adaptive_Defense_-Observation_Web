import { useEffect, useRef } from "react";

// Draw the fixed illustration once. CSS animates the scanner overlay.
function drawEye(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const c = ctx;
  const w = 520,
    h = 220;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  c.scale(ratio, ratio);
  const cx = 285,
    cy = 110,
    rx = 158,
    ry = 66;
  let seed = 1841;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const glow = c.createRadialGradient(cx, cy, 5, cx, cy, 210);
  glow.addColorStop(0, "rgba(121,48,230,.29)");
  glow.addColorStop(1, "rgba(96,40,150,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  const stroke = (points: number[][], color: string, width = 1) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  const ellipse = (
    x: number,
    y: number,
    a: number,
    b: number,
    color: string,
    width = 1,
    start = 0,
    end = 2 * Math.PI,
  ) => {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, start, end);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };

  const pad = (x: number, y: number, color: string) => {
    c.beginPath();
    c.arc(x, y, 2.7, 0, 2 * Math.PI);
    c.fillStyle = "#160f29";
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.15;
    c.stroke();
  };
  const circuitTraces = [
    [
      [186, 43],
      [163, 43],
      [145, 25],
      [77, 25],
    ],
    [
      [159, 66],
      [125, 66],
      [110, 51],
      [52, 51],
    ],
    [
      [140, 89],
      [103, 89],
      [92, 78],
      [81, 78],
    ],
    [
      [142, 131],
      [104, 131],
      [92, 143],
      [53, 143],
    ],
    [
      [165, 155],
      [135, 155],
      [116, 174],
      [72, 174],
    ],
    [
      [210, 170],
      [182, 170],
      [158, 194],
      [108, 194],
    ],
  ];
  const circuitColors = ["#bc8cff", "#70dff1", "#9f7cdd"];
  for (const direction of [-1, 1]) {
    circuitTraces.forEach((trace, index) => {
      const points = trace.map(([x, y]) => [
        direction < 0 ? x : 2 * cx - x - 27,
        direction < 0 ? y : h - y,
      ]);
      const color = circuitColors[index % circuitColors.length];
      c.globalAlpha = 0.2;
      stroke(points, color, 4);
      c.globalAlpha = 0.77;
      stroke(points, color, 0.9);
      const [start, , , terminal] = points;
      pad(start[0], start[1], color);
      pad(terminal[0], terminal[1], color);
    });
  }
  c.globalAlpha = 1;
  c.setLineDash([3, 7]);
  stroke(
    [
      [38, cy],
      [505, cy],
    ],
    "rgba(176,114,253,.4)",
  );
  stroke(
    [
      [cx, 6],
      [cx, h - 7],
    ],
    "rgba(176,114,253,.28)",
  );
  ellipse(cx, cy, 100, 100, "rgba(168,109,244,.22)");
  c.setLineDash([]);
  // Project intersecting latitude and longitude curves onto an almond-shaped shell.
  const project = (u: number, v: number) => {
    const s = Math.sin(Math.PI * u);
    return [
      cx + (u - 0.5) * 2 * rx,
      cy +
        (v * 2 - 1) * ry * Math.pow(s, 1.16) +
        9 * Math.sin(2 * Math.PI * u) * s,
    ];
  };
  for (let j = 0; j <= 24; j++) {
    const points = Array.from({ length: 105 }, (_, i) =>
      project(i / 104, j / 24),
    );
    const edge = Math.pow(Math.abs(j / 12 - 1), 2);
    stroke(
      points,
      "rgba(181,103,255," + (0.14 + 0.59 * edge) + ")",
      j === 0 || j === 24 ? 1.5 : 0.65,
    );
  }
  for (let k = 1; k < 80; k++) {
    const u = k / 80;
    const points = Array.from({ length: 39 }, (_, i) => {
      const v = i / 38;
      return project(
        u + 0.042 * Math.sin(Math.PI * v) * Math.sin(2 * Math.PI * u),
        v,
      );
    });
    stroke(points, "rgba(192,133,255,.34)", 0.65);
  }
  const iris = c.createRadialGradient(cx, cy, 0, cx, cy, 64);
  iris.addColorStop(0, "#080710");
  iris.addColorStop(0.34, "#1d0b38");
  iris.addColorStop(0.4, "#8d51cf");
  iris.addColorStop(0.48, "#321153");
  iris.addColorStop(0.78, "#542682");
  iris.addColorStop(0.92, "#271237");
  iris.addColorStop(1, "#090713");
  c.beginPath();
  c.arc(cx, cy, 62, 0, Math.PI * 2);
  c.fillStyle = iris;
  c.fill();
  for (let i = 0; i < 570; i++) {
    const angle = random() * Math.PI * 2,
      twist = (random() - 0.5) * 0.17;
    const inner = 21 + random() * 11,
      outer = 45 + random() * 16;
    const pts = Array.from({ length: 12 }, (_, j) => {
      const t = j / 11,
        r = inner + (outer - inner) * t;
      const a =
        angle + twist * Math.sin(t * Math.PI) + (random() - 0.5) * 0.019;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });
    stroke(
      pts,
      "rgba(203,146,255," + (0.1 + random() * 0.63) + ")",
      0.35 + random() * 0.55,
    );
  }
  for (let j = 0; j < 6; j++)
    ellipse(
      cx,
      cy,
      58 + j * 1.3,
      58 + j * 1.3,
      "rgba(197,121,255," + (0.18 + j * 0.06) + ")",
      0.65,
    );
  ellipse(cx, cy, 22, 22, "#cd8dff", 1.25);
  for (let j = 0; j < 60; j++) {
    const a = (j * Math.PI) / 30,
      r = 71 + (j % 5 === 0 ? 5 : 2);
    stroke(
      [
        [cx + 70 * Math.cos(a), cy + 70 * Math.sin(a)],
        [cx + r * Math.cos(a), cy + r * Math.sin(a)],
      ],
      "rgba(196,137,255,.58)",
      0.8,
    );
  }
  for (let quadrant = 0; quadrant < 4; quadrant++) {
    const angle = (quadrant * Math.PI) / 2;
    ellipse(cx, cy, 83, 83, "#8beaff", 1.5, angle + 0.18, angle + 0.45);
    ellipse(cx, cy, 86, 86, "#b888f6", 0.8, angle + 0.47, angle + 1.19);
    ellipse(cx, cy, 48, 48, "#c6afff", 0.8, angle + 0.44, angle + 0.76);
    const tick = angle + Math.PI / 4;
    const x = cx + 94 * Math.cos(tick);
    const y = cy + 94 * Math.sin(tick);
    pad(x, y, "#89d7f6");
  }

  // Inset a small code display in the hexagonal pupil.
  const aperture = Array.from({ length: 6 }, (_, index) => {
    const angle = (index * Math.PI) / 3 - Math.PI / 2;
    return [cx + 19 * Math.cos(angle), cy + 19 * Math.sin(angle)];
  });
  c.save();
  c.beginPath();
  c.moveTo(aperture[0][0], aperture[0][1]);
  for (const [x, y] of aperture.slice(1)) c.lineTo(x, y);
  c.closePath();
  const pupil = c.createLinearGradient(cx, cy - 19, cx, cy + 19);
  pupil.addColorStop(0, "#072334");
  pupil.addColorStop(0.5, "#08091c");
  pupil.addColorStop(1, "#201137");
  c.fillStyle = pupil;
  c.fill();
  c.strokeStyle = "#8de9ff";
  c.lineWidth = 1.2;
  c.stroke();
  c.clip();

  const codeRows = [
    { text: "0xA7", offset: -7, size: 5.2, color: "#83d9fb" },
    { text: "{01}", offset: 0, size: 7, color: "#ddfbff" },
    { text: "101", offset: 7, size: 5.2, color: "#c6a1ff" },
  ];
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const { text, offset, size, color } of codeRows) {
    c.font = `600 ${size}px "IBM Plex Mono", monospace`;
    c.fillStyle = color;
    c.fillText(text, cx, cy + offset);
  }
  for (const side of [-1, 1]) {
    stroke(
      [
        [cx + side * 8, cy - 11],
        [cx + side * 13, cy - 6],
        [cx + side * 13, cy + 5],
        [cx + side * 9, cy + 9],
      ],
      side < 0 ? "#60d6ef" : "#b37df3",
      0.65,
    );
    c.fillStyle = side < 0 ? "#a7f2ff" : "#d4baff";
    c.fillRect(cx + side * 9 - 0.8, cy + 8.2, 1.6, 1.6);
  }
  c.restore();

  // Corner brackets frame the pupil at small sizes.
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      stroke(
        [
          [cx + x * 17, cy + y * 27],
          [cx + x * 27, cy + y * 27],
          [cx + x * 27, cy + y * 17],
        ],
        "#e0bcff",
        1.45,
      );
    }
  }
  for (const [x, y, sx, sy] of [
    [102, 30, 1, 1],
    [470, 30, -1, 1],
    [102, 189, 1, -1],
    [470, 189, -1, -1],
  ]) {
    stroke(
      [
        [x + sx * 13, y],
        [x, y],
        [x, y + sy * 12],
      ],
      "rgba(185,134,240,.65)",
      1,
    );
  }
  for (const x of [73, 489]) {
    stroke(
      [
        [x - 3, cy],
        [x + 3, cy],
      ],
      "#a576cc",
    );
    stroke(
      [
        [x, cy - 3],
        [x, cy + 3],
      ],
      "#a576cc",
    );
  }
}
export function Eye() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawEye(ref.current);
  }, []);
  return (
    <div className="hero-eye" aria-hidden="true">
      <div className="hero-eye-art">
        <canvas ref={ref} width={520} height={220} />
        <div className="hero-eye-sweep" />
      </div>
    </div>
  );
}
