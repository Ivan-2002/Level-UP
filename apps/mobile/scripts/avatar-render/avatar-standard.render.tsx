import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { Resvg } from "@resvg/resvg-js";
import { BODY_PARTS, type BodyPart } from "@levelup/shared";
import { developmentPlayers, simulate, weeklyDevelopment } from "@levelup/shared/simulation";
import { Avatar, type AvatarLook } from "@/components/Avatar";
import { DEFAULT_FACE } from "@/components/avatar-face";
import { ZERO_DEVELOPMENT, type Development } from "@/components/avatar-shape";
import { heroAvatarHeight } from "@/features/avatar/avatar-sizes";
import { previewExtras } from "@/features/dev/preview-stages";
import { palettes, space, type ColorScheme } from "@/theme/tokens";

// `pnpm avatar:render`: the avatar's standard set, drawn by the REAL Avatar component
// (react-native-svg's web renderer gives SVG markup), at Home's hero size and the 40 px
// crop, in both themes, into docs/images/avatar-standard.png. Every PR that changes the
// avatar's drawing re-runs it and commits the image (CLAUDE.md), so a reviewer compares
// the same figures every time. Development comes from the balancing simulation, through
// the real development rule, so the figures follow the rule when it's retuned.

const OUT = path.resolve(__dirname, "../../../../docs/images/avatar-standard.png");
/** Home's hero on an iPhone 17 (402 pt wide, content padded by space[4]): 278 px. */
const HERO = heroAvatarHeight(402 - 2 * space[4]);
/** A leaderboard row's avatar: the head-and-shoulders crop. */
const SMALL = 40;
/** The PNG is drawn at this multiple of the layout, for a sharp image on a Retina screen. */
const PNG_SCALE = 1.5;

// --- The players' development, from the simulation ---------------------------------------

const players = developmentPlayers();
const byName = (start: string) => players.find((p) => p.name.startsWith(start))!;
const WEEKS = 52;
const intermediate = simulate(byName("Intermediate"), WEEKS);
const skipsLegs = simulate(byName("Skips legs"), WEEKS);

/** Development at the end of week `week` (1-based) for a simulated player. */
function at(result: ReturnType<typeof simulate>, week: number): Development {
  return Object.fromEntries(
    BODY_PARTS.map((part: BodyPart) => [part, weeklyDevelopment(result, part, WEEKS)[week - 1]!]),
  ) as Development;
}

// --- The standard set ---------------------------------------------------------------------

type Case = { label: string; look: AvatarLook };
const look = (development: Development, stage: string, extra: Partial<AvatarLook> = {}): AvatarLook => ({
  development,
  extras: previewExtras(stage),
  face: DEFAULT_FACE,
  stamina: 0,
  ...extra,
});

const STANDARD_SET: Case[] = [
  { label: "Rookie (all 0)", look: look(ZERO_DEVELOPMENT, "Rookie") },
  { label: "Week 1 (intermediate)", look: look(at(intermediate, 1), "Rookie") },
  { label: "Week 12 · Regular", look: look(at(intermediate, 12), "Regular") },
  { label: "Skips legs, 1 yr · Athlete", look: look(at(skipsLegs, 52), "Athlete") },
  {
    label: "1 year · tone3, proud",
    look: look(at(intermediate, 52), "Regular", {
      face: { ...DEFAULT_FACE, skinTone: "tone3" },
      expression: "proud",
    }),
  },
  { label: "Level 20, untrained · Legend", look: look(ZERO_DEVELOPMENT, "Legend") },
  { label: "Legs 0.19, rest 0", look: look({ ...ZERO_DEVELOPMENT, legs: 0.19 }, "Rookie") },
  { label: "Legs 0.56, rest 0", look: look({ ...ZERO_DEVELOPMENT, legs: 0.56 }, "Rookie") },
];

// --- Layout -------------------------------------------------------------------------------

const COLUMN = 200;
const MARGIN = 24;
const TITLE = 40;
const GAP = 16;
const LABEL = 28;
const BAND = TITLE + HERO + GAP + SMALL + GAP + LABEL + MARGIN;
const WIDTH = 2 * MARGIN + STANDARD_SET.length * COLUMN;
const SCHEMES: ColorScheme[] = ["dark", "light"];

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The Avatar component's SVG, placed with its top centred at (cx, y). */
function avatarAt(avatar: AvatarLook, height: number, scheme: ColorScheme, cx: number, y: number): string {
  const svg = renderToStaticMarkup(<Avatar look={avatar} height={height} scheme={scheme} />);
  const width = Number(/width="([\d.]+)"/.exec(svg)![1]);
  return `<g transform="translate(${cx - width / 2} ${y})">${svg}</g>`;
}

function band(scheme: ColorScheme, top: number): string {
  const c = palettes[scheme];
  const text = (x: number, y: number, body: string, anchor = "middle") =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Inter" font-size="14" fill="${c.inkMuted}">${escape(body)}</text>`;
  const parts = [
    `<rect x="0" y="${top}" width="${WIDTH}" height="${BAND}" fill="${c.bg}"/>`,
    text(MARGIN, top + 26, `${scheme} theme · ${HERO} px hero (Home, iPhone 17) and ${SMALL} px crop`, "start"),
  ];
  STANDARD_SET.forEach((item, i) => {
    const cx = MARGIN + COLUMN * i + COLUMN / 2;
    parts.push(avatarAt(item.look, HERO, scheme, cx, top + TITLE));
    parts.push(avatarAt(item.look, SMALL, scheme, cx, top + TITLE + HERO + GAP));
    parts.push(text(cx, top + TITLE + HERO + GAP + SMALL + GAP + 14, item.label));
  });
  return parts.join("");
}

it(`renders the avatar's standard set to ${path.relative(process.cwd(), OUT)}`, () => {
  const height = SCHEMES.length * BAND;
  const sheet = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">`,
    ...SCHEMES.map((scheme, i) => band(scheme, i * BAND)),
    "</svg>",
  ].join("");

  const inter = require.resolve("@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf");
  const png = new Resvg(sheet, {
    fitTo: { mode: "zoom", value: PNG_SCALE },
    font: { fontFiles: [inter], defaultFontFamily: "Inter", loadSystemFonts: false },
  })
    .render()
    .asPng();
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, png);
});
