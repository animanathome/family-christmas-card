// ../tmp/vc-bundle-structured-FdDpPB/EmptyBlock/title-script-glyphs.ts
var SCRIPT_GLYPHS = {
  M: {
    advance: 150,
    strokes: [
      [
        -18,
        -8,
        -10,
        10,
        2,
        6,
        8,
        -8,
        18,
        -70,
        32,
        -185,
        50,
        -210,
        56,
        -150,
        60,
        -60,
        62,
        0,
        70,
        -70,
        95,
        -180,
        115,
        -210,
        118,
        -140,
        118,
        -60,
        116,
        -6,
        118,
        8,
        135,
        2,
        150,
        -15
      ]
    ]
  },
  C: {
    advance: 110,
    strokes: [
      [
        102,
        -176,
        112,
        -196,
        96,
        -212,
        80,
        -212,
        45,
        -212,
        15,
        -180,
        8,
        -130,
        0,
        -70,
        15,
        -10,
        45,
        -4,
        70,
        2,
        95,
        -5,
        110,
        -15
      ]
    ]
  },
  e: {
    advance: 68,
    strokes: [[0, -15, 15, -25, 50, -45, 52, -72, 54, -95, 35, -104, 24, -92, 8, -75, 4, -30, 18, -10, 30, 5, 52, 0, 68, -15]]
  },
  r: {
    advance: 62,
    strokes: [[0, -15, 12, -45, 20, -80, 24, -100, 30, -92, 40, -90, 46, -96, 44, -70, 40, -35, 40, 0, 44, -8, 56, -12, 62, -15]]
  },
  y: {
    advance: 75,
    strokes: [
      [
        0,
        -15,
        8,
        -40,
        14,
        -80,
        20,
        -100,
        10,
        -70,
        6,
        -30,
        16,
        -5,
        24,
        5,
        42,
        -5,
        50,
        -40,
        55,
        -60,
        58,
        -85,
        60,
        -100,
        58,
        -60,
        54,
        0,
        48,
        60,
        44,
        95,
        20,
        110,
        15,
        90,
        10,
        70,
        40,
        30,
        75,
        -15
      ]
    ]
  },
  h: {
    advance: 80,
    strokes: [
      [
        0,
        -15,
        20,
        -60,
        50,
        -170,
        45,
        -205,
        40,
        -225,
        20,
        -215,
        22,
        -185,
        24,
        -120,
        22,
        -60,
        20,
        0,
        25,
        -50,
        40,
        -100,
        55,
        -95,
        70,
        -90,
        62,
        -40,
        62,
        -20,
        62,
        -5,
        70,
        -10,
        80,
        -15
      ]
    ]
  },
  i: {
    advance: 42,
    strokes: [
      [0, -15, 10, -40, 18, -80, 22, -100, 18, -60, 14, -20, 20, -6, 26, 2, 34, -5, 42, -15],
      [27, -142, 27.5, -139, 28, -136, 28.5, -132]
    ]
  },
  s: {
    advance: 52,
    strokes: [[0, -15, 10, -40, 18, -80, 26, -102, 36, -80, 50, -55, 44, -30, 40, -5, 18, 0, 8, -10, 20, -4, 38, -6, 52, -15]]
  },
  t: {
    advance: 48,
    strokes: [
      [0, -15, 10, -60, 20, -120, 26, -160, 20, -100, 16, -40, 20, -8, 26, 2, 38, -5, 48, -15],
      [6, -100, 20, -102, 36, -104, 50, -106]
    ]
  },
  m: {
    advance: 108,
    strokes: [
      [
        0,
        -15,
        8,
        -50,
        14,
        -85,
        20,
        -100,
        22,
        -70,
        20,
        -30,
        18,
        0,
        24,
        -60,
        34,
        -100,
        48,
        -100,
        58,
        -100,
        56,
        -60,
        54,
        0,
        60,
        -60,
        70,
        -100,
        84,
        -100,
        94,
        -100,
        92,
        -50,
        90,
        -18,
        92,
        -5,
        100,
        -8,
        108,
        -15
      ]
    ]
  },
  a: {
    advance: 72,
    strokes: [
      [
        0,
        -15,
        15,
        -45,
        35,
        -95,
        52,
        -92,
        30,
        -108,
        2,
        -70,
        6,
        -35,
        10,
        -2,
        38,
        -5,
        50,
        -45,
        53,
        -60,
        55,
        -85,
        58,
        -100,
        55,
        -70,
        50,
        -30,
        52,
        -10,
        55,
        0,
        64,
        -6,
        72,
        -15
      ]
    ]
  }
};
var SCRIPT_WORD_SPACE = 45;
function layoutScript(text, slant) {
  const strokes = [];
  let pen = 0;
  for (const ch of text) {
    if (ch === " ") {
      pen += SCRIPT_WORD_SPACE;
      continue;
    }
    const g = SCRIPT_GLYPHS[ch];
    if (!g) continue;
    for (const s of g.strokes) {
      const out = [];
      for (let i = 0; i < s.length; i += 2) out.push(pen + s[i] - slant * s[i + 1], s[i + 1]);
      strokes.push(out);
    }
    pen += g.advance;
  }
  return { strokes, bounds: strokeBounds(strokes) };
}
function strokeBounds(strokes) {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = (x, y) => {
    b.minX = Math.min(b.minX, x);
    b.maxX = Math.max(b.maxX, x);
    b.minY = Math.min(b.minY, y);
    b.maxY = Math.max(b.maxY, y);
  };
  for (const s of strokes) {
    add(s[0], s[1]);
    for (let i = 2; i + 5 < s.length + 0; i += 6) {
      const x0 = s[i - 2];
      const y0 = s[i - 1];
      for (let k = 1; k <= 12; k++) {
        const t = k / 12;
        const u = 1 - t;
        const a = u * u * u;
        const bb = 3 * u * u * t;
        const c = 3 * u * t * t;
        const d = t * t * t;
        add(a * x0 + bb * s[i] + c * s[i + 2] + d * s[i + 4], a * y0 + bb * s[i + 1] + c * s[i + 3] + d * s[i + 5]);
      }
    }
  }
  return b;
}

export {
  SCRIPT_GLYPHS,
  SCRIPT_WORD_SPACE,
  layoutScript,
  strokeBounds
};
