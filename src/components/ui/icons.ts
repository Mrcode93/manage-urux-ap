/**
 * Line icon geometry on a 24×24 grid, drawn to the design spec: 1.5px strokes,
 * square terminals, mitred joints. Glyphs marked `directional` point toward the
 * inline *end* in LTR and are mirrored automatically in RTL.
 */
export interface IconGlyph {
  strokes: string[];
  fills?: string[];
  directional?: boolean;
}

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;

export const ICONS = {
  search: { strokes: [circle(10.5, 10.5, 6), 'M15.5 15.5L20 20'] },
  tune: { strokes: ['M3 6h11M18 6h3M14 3.5v5', 'M3 12h4M11 12h10M7 9.5v5', 'M3 18h13M20 18h1M16 15.5v5'] },
  calendar: { strokes: [rect(4, 5, 16, 15), 'M4 10h16M8 3v4M16 3v4'] },
  inbox: { strokes: [rect(4, 4, 16, 16), 'M4 14h4l1.5 2.5h5L16 14h4'] },
  upcoming: {
    strokes: ['M20 12V5H4v15h8', 'M4 10h16M8 3v4M16 3v4', 'M14 17.5h7M18.5 15l2.5 2.5-2.5 2.5'],
    directional: true,
  },
  more: { strokes: [], fills: [circle(5.5, 12, 1.5), circle(12, 12, 1.5), circle(18.5, 12, 1.5)] },
  plus: { strokes: ['M12 5v14M5 12h14'] },
  // Media transport glyphs are never mirrored in RTL.
  play: { strokes: [], fills: ['M8 5.5v13l10.5-6.5z'] },
  pause: { strokes: [rect(7, 5.5, 3, 13), rect(14, 5.5, 3, 13)] },
  close: { strokes: ['M6 6l12 12M18 6L6 18'] },
  arrowBack: { strokes: ['M20 12H5M11 6l-6 6 6 6'], directional: true },
  arrowForward: { strokes: ['M4 12h15M13 6l6 6-6 6'], directional: true },
  chevronForward: { strokes: ['M9.5 6l6 6-6 6'], directional: true },
  chevronBack: { strokes: ['M14.5 6l-6 6 6 6'], directional: true },
  chevronDown: { strokes: ['M6 9.5l6 6 6-6'] },
  chevronUp: { strokes: ['M6 14.5l6-6 6 6'] },
  check: { strokes: ['M5 12.5l4.5 4.5L19 7'] },
  checkSquare: { strokes: [rect(4, 4, 16, 16), 'M8 12.5l3 3 5-6'] },
  addTask: { strokes: ['M3.5 12.5l4 4L15 9', 'M18.5 13v7M15 16.5h7'] },
  folder: { strokes: ['M3 6h7l2 2h9v11H3z'] },
  clock: { strokes: [circle(12, 12, 8.5), 'M12 7.5V12l3 2'] },
  flag: { strokes: ['M5.5 21V4', 'M5.5 4.5h12.5l-3 4.5 3 4.5H5.5'] },
  flagFilled: { strokes: ['M5.5 21V4'], fills: ['M5.5 4.5h12.5l-3 4.5 3 4.5H5.5z'] },
  bell: { strokes: ['M6 17v-6a6 6 0 0 1 12 0v6', 'M4 17h16', 'M10 20.5h4'] },
  focus: { strokes: ['M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5', circle(12, 12, 3)] },
  globe: {
    strokes: [
      circle(12, 12, 8.5),
      'M3.5 12h17',
      'M12 3.5c2.4 2.4 3.4 5.3 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.3-3.4-8.5s1-6.1 3.4-8.5z',
    ],
  },
  contrast: { strokes: [circle(12, 12, 8.5)], fills: ['M12 3.5a8.5 8.5 0 0 1 0 17z'] },
  info: { strokes: [circle(12, 12, 8.5), 'M12 11v5.5', 'M12 7.75v.5'] },
  trash: { strokes: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'] },
  repeat: { strokes: ['M4 11V8h14', 'M15 5l3 3-3 3', 'M20 13v3H6', 'M9 19l-3-3 3-3'] },
  notes: { strokes: ['M5 6h14M5 10.5h14M5 15h9'] },
  book: { strokes: ['M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z', 'M12 6.5V20'] },
  copy: { strokes: [rect(8.5, 8.5, 11.5, 11.5), 'M15.5 8.5V4H4v11.5h4.5'] },
  edit: { strokes: ['M4 20h4L19 9l-4-4L4 16z', 'M13 7l4 4'] },
  person: { strokes: [circle(12, 8, 4), 'M4.5 20.5c1.3-3.8 4.2-5.5 7.5-5.5s6.2 1.7 7.5 5.5'] },
  stop: { strokes: [rect(6.5, 6.5, 11, 11)] },
  sound: { strokes: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4z', 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11'] },
  lock: { strokes: [rect(5.5, 11, 13, 9.5), 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'] },
  // Assistant: a robot head — antennae, two eyes, a smile. Used for every AI action.
  assistant: {
    strokes: ['M8.5 8V4.5M15.5 8V4.5', 'M5 8h14v12H5z', 'M2.5 12.5v4M21.5 12.5v4', 'M10 16.5h4'],
    fills: [circle(9.5, 12.5, 1.4), circle(14.5, 12.5, 1.4), circle(8.5, 4, 1.2), circle(15.5, 4, 1.2)],
  },
  undo: { strokes: ['M9 14.5l-5-5 5-5', 'M4 9.5h10a5.5 5.5 0 0 1 0 11h-3.5'], directional: true },
  eye: { strokes: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', circle(12, 12, 3)] },
  eyeOff: { strokes: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', circle(12, 12, 3), 'M4 20L20 4'] },
  link: {
    strokes: ['M10 14l4-4', 'M8.5 11.5L6 14a3 3 0 0 0 4.2 4.2l2.3-2.5', 'M15.5 12.5L18 10a3 3 0 0 0-4.2-4.2L11.5 8.3'],
  },
  paperclip: { strokes: ['M16.5 7.5l-7 7a2 2 0 0 0 2.8 2.8l7.2-7.2a4 4 0 0 0-5.7-5.7L6.6 11.6a6 6 0 0 0 8.5 8.5L20 15.2'] },
  image: { strokes: [rect(4, 5, 16, 14), 'M4 16l4.5-4.5 4 4 2.5-2.5L20 18'], fills: [circle(15.5, 9.5, 1.5)] },
  camera: { strokes: ['M3.5 8h4l1.5-2.5h6L16.5 8h4v11h-17z', circle(12, 13, 3.5)] },
  file: { strokes: ['M6 3.5h8l4 4V20.5H6z', 'M14 3.5v4h4', 'M9 12.5h6M9 16h6'] },
  tag: { strokes: ['M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5z'], fills: [circle(8.5, 8.5, 1.4)] },
  external: { strokes: ['M13.5 4.5H19.5V10.5', 'M19.5 4.5L11 13', 'M17 13.5V19.5H4.5V7H10.5'], directional: true },
  upload: { strokes: ['M12 15.5V4', 'M7.5 8.5L12 4l4.5 4.5', 'M4.5 14v6h15v-6'] },
  download: { strokes: ['M12 4v11.5', 'M7.5 11L12 15.5l4.5-4.5', 'M4.5 14v6h15v-6'] },
  phone: { strokes: ['M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z'] },
  chat: { strokes: ['M4 5h16v11H9l-5 4z', 'M8 9.5h8M8 12.5h5'] },
  home: { strokes: ['M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z'] },
  grid: { strokes: [rect(4, 4, 6.5, 6.5), rect(13.5, 4, 6.5, 6.5), rect(4, 13.5, 6.5, 6.5), rect(13.5, 13.5, 6.5, 6.5)] },
  users: { strokes: [circle(9, 8.5, 3.5), 'M3 19.5c1-3.2 3.3-4.8 6-4.8s5 1.6 6 4.8', 'M15.5 5.2a3.5 3.5 0 0 1 0 6.6', 'M17.5 14.9c1.6.6 2.8 2.1 3.5 4.6'] },
  cart: { strokes: ['M3 4h2.5l2.2 11h10.8L20.5 7.5H6.5'], fills: [circle(9.5, 19, 1.5), circle(17, 19, 1.5)] },
  key: { strokes: [circle(8, 15.5, 4), 'M10.8 12.7L20 3.5', 'M16.5 7l2.5 2.5', 'M14 9.5l2 2'] },
  device: { strokes: [rect(7, 3, 10, 18), 'M11 18h2'] },
  send: { strokes: ['M4 12L20 4l-5 16-3.5-6.5z', 'M11.5 13.5L20 4'], directional: true },
  logout: { strokes: ['M10 4H4.5v16H10', 'M15 8l4 4-4 4', 'M19 12H9'], directional: true },
  refresh: { strokes: ['M19.5 8.5A8 8 0 1 0 20 13', 'M20 4v4.5h-4.5'] },
  activity: { strokes: ['M3 12h4l3-7 4 14 3-7h4'] },
  chart: { strokes: ['M4 4v16h16', 'M8 16v-4M12 16V8M16 16v-6'] },
  money: { strokes: [rect(3, 6.5, 18, 11), circle(12, 12, 2.5), 'M6.5 9.5v5M17.5 9.5v5'] },
  star: { strokes: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z'] },
  shield: { strokes: ['M12 3.5l7.5 3v5.5c0 4.5-3.2 7.6-7.5 9-4.3-1.4-7.5-4.5-7.5-9V6.5z', 'M9 12l2.2 2.2L15.5 10'] },
} satisfies Record<string, IconGlyph>;

export type IconName = keyof typeof ICONS;
