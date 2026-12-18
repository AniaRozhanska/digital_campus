// Піксельна графіка без картинок: іконки й маскоти задані сіткою символів.
// Кожен символ — один «піксель», '.' — прозорий. Сусідні однакові пікселі
// в рядку об'єднуються в один View, щоб елементів було менше.
import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { MascotId } from '../../lib/game';
import { C } from './theme';

type Palette = Record<string, string>;

type PixelGridProps = {
  rows: readonly string[];
  palette: Palette;
  pixel: number;
  style?: StyleProp<ViewStyle>;
};

export const PixelGrid = memo(function PixelGrid({ rows, palette, pixel, style }: PixelGridProps) {
  const width = Math.max(...rows.map(r => r.length));
  return (
    <View style={[{ width: width * pixel, height: rows.length * pixel }, style]} accessible={false}>
      {rows.map((row, y) => {
        const runs: { x: number; len: number; color: string }[] = [];
        let x = 0;
        while (x < row.length) {
          const ch = row[x];
          let len = 1;
          while (x + len < row.length && row[x + len] === ch) len++;
          const color = palette[ch];
          if (ch !== '.' && color) runs.push({ x, len, color });
          x += len;
        }
        return runs.map(run => (
          <View
            key={`${y}-${run.x}`}
            style={{
              position: 'absolute',
              left: run.x * pixel,
              top: y * pixel,
              width: run.len * pixel,
              height: pixel,
              backgroundColor: run.color,
            }}
          />
        ));
      })}
    </View>
  );
});

// ---------- Іконки 9×9 ----------
const ICONS = {
  home: [
    '....#....', '...###...', '..#####..', '.#######.', '#########',
    '.##...##.', '.##.#.##.', '.##.#.##.', '.#######.',
  ],
  pin: [
    '..#####..', '.#######.', '###...###', '###...###', '.#######.',
    '..#####..', '...###...', '....#....', '.........',
  ],
  students: [
    '.........', '.##...##.', '.##...##.', '.........', '####.####',
    '####.####', '####.####', '.........', '.........',
  ],
  chat: [
    '#########', '#.......#', '#.#.#.#.#', '#.......#', '#########',
    '.##......', '.#.......', '.........', '.........',
  ],
  person: [
    '...###...', '...###...', '...###...', '.........', '..#####..',
    '.#######.', '#########', '#########', '.........',
  ],
  search: [
    '.####....', '#....#...', '#....#...', '#....#...', '.####....',
    '.....##..', '......##.', '.......##', '.........',
  ],
  plus: [
    '...###...', '...###...', '...###...', '#########', '#########',
    '#########', '...###...', '...###...', '...###...',
  ],
  check: [
    '.........', '........#', '.......##', '#.....##.', '##...##..',
    '.##.##...', '..###....', '...#.....', '.........',
  ],
  close: [
    '##.....##', '###...###', '.###.###.', '..#####..', '...###...',
    '..#####..', '.###.###.', '###...###', '##.....##',
  ],
  star: [
    '....#....', '...###...', '#########', '.#######.', '..#####..',
    '..##.##..', '.##...##.', '.#.....#.', '.........',
  ],
  heart: [
    '.##...##.', '#########', '#########', '#########', '.#######.',
    '..#####..', '...###...', '....#....', '.........',
  ],
  coin: [
    '..#####..', '.#.....#.', '#...#...#', '#...#...#', '#...#...#',
    '#...#...#', '#...#...#', '.#.....#.', '..#####..',
  ],
  camera: [
    '..###....', '#########', '#.......#', '#..###..#', '#..#.#..#',
    '#..###..#', '#.......#', '#########', '.........',
  ],
  mic: [
    '...###...', '..#####..', '..#####..', '..#####..', '#.#####.#',
    '#..###..#', '.#.....#.', '..#####..', '....#....',
  ],
  back: [
    '.........', '...#.....', '..##.....', '.########', '#########',
    '.########', '..##.....', '...#.....', '.........',
  ],
  play: [
    '#........', '###......', '#####....', '#######..', '#########',
    '#######..', '#####....', '###......', '#........',
  ],
  gear: [
    '...###...', '.#.###.#.', '.#######.', '###...###', '###...###',
    '###...###', '.#######.', '.#.###.#.', '...###...',
  ],
  cup: [
    '.#.#.#...', '#.#.#....', '.........', '#######..', '#######.#',
    '#######.#', '#######..', '.#####...', '.........',
  ],
  book: [
    '#########', '#.......#', '#.##.##.#', '#.......#', '#.##.##.#',
    '#.......#', '#.##.##.#', '#.......#', '#########',
  ],
  tree: [
    '...###...', '..#####..', '.#######.', '#########', '.#######.',
    '...###...', '....#....', '....#....', '..#####..',
  ],
  sport: [
    '##.....##', '##.....##', '##.....##', '#########', '#########',
    '##.....##', '##.....##', '##.....##', '.........',
  ],
  logout: [
    '#####....', '#........', '#....#...', '#....##..', '#.#######',
    '#....##..', '#....#...', '#........', '#####....',
  ],
  image: [
    '#########', '#.......#', '#.##....#', '#.##....#', '#.....#.#',
    '#...###.#', '#.#####.#', '#########', '.........',
  ],
  palette: [
    '..#####..', '.#.....#.', '#.#...#.#', '#.......#', '#...##..#',
    '#..#..#.#', '.#.##..#.', '..#####..', '.........',
  ],
  flag: [
    '.#.......', '.#######.', '.#######.', '.#######.', '.#.......',
    '.#.......', '.#.......', '.#.......', '###......',
  ],
  block: [
    '..#####..', '.##...##.', '##...###.', '#...###.#', '#..###..#',
    '#.###...#', '.###...#.', '..#####..', '.........',
  ],
  shield: [
    '#########', '#.......#', '#...#...#', '#..###..#', '#...#...#',
    '.#.....#.', '..#...#..', '...###...', '.........',
  ],
  trash: [
    '...###...', '#########', '.........', '.#######.', '.#.#.#.#.',
    '.#.#.#.#.', '.#.#.#.#.', '.#######.', '.........',
  ],
  reply: [
    '...#.....', '..##.....', '.#######.', '##.....#.', '.#####..#',
    '..##....#', '...#....#', '.........', '.........',
  ],
  pause: [
    '##...##..', '##...##..', '##...##..', '##...##..', '##...##..',
    '##...##..', '##...##..', '##...##..', '.........',
  ],
  stop: [
    '.........', '.#######.', '.#######.', '.#######.', '.#######.',
    '.#######.', '.#######.', '.#######.', '.........',
  ],
  route: [
    '....###..', '....#.#..', '....###..', '.....#...', '..###....',
    '..#......', '.###.....', '.#.#.....', '.###.....',
  ],
  link: [
    '...######', '........#', '.....#..#', '....#...#', '...#.....',
    '..#......', '.#......#', '#.......#', '#########',
  ],
} as const;

export type IconName = keyof typeof ICONS;

export function PixelIcon({ name, color = C.yellow, size = 18, style }: {
  name: IconName; color?: string; size?: number; style?: StyleProp<ViewStyle>;
}) {
  const pixel = Math.max(1, Math.round(size / 9));
  return <PixelGrid rows={ICONS[name]} palette={{ '#': color }} pixel={pixel} style={style} />;
}

// ---------- Маскоти 16×16 ----------
type MascotArt = { rows: readonly string[]; palette: Palette };

const MASCOT_ART: Record<MascotId, MascotArt> = {
  byte: {
    palette: { O: C.orange, C: C.cyan, W: '#FFFFFF', K: C.black, Y: C.yellow },
    rows: [
      '...O........O...', '...OO......OO...', '...OOOOOOOOOO...', 'CCCCCCCOOCCCCCCC',
      'CCWWWWCOOCWWWWCC', 'CCWKKWCOOCWKKWCC', 'CCWKKWCYYCWKKWCC', 'CCCCCCCYYCCCCCCC',
      '.OOOOOOYYOOOOOO.', '.OOOWWWWWWWWOOO.', '.OOWWWWWWWWWWOO.', '.OOWWWWWWWWWWOO.',
      '.OOOWWWWWWWWOOO.', '..OOOOOOOOOOOO..', '...YY......YY...', '..YYY......YYY..',
    ],
  },
  floppy: {
    palette: { B: C.blueSoft, G: '#8A8FC8', K: C.black, W: '#FFFFFF', P: C.pink },
    rows: [
      'BBBBBBBBBBBBBB..', 'BBBGGGGGGGGBBBB.', 'BBBGGKKGGGGBBBBB', 'BBBGGKKGGGGBBBBB',
      'BBBGGGGGGGGBBBBB', 'BBBBBBBBBBBBBBBB', 'BWWWWWWWWWWWWWWB', 'BWWWWWWWWWWWWWWB',
      'BWWKWWWWWWWWKWWB', 'BWPKWWWWWWWWKPWB', 'BWWWWWKKKKWWWWWB', 'BWWWWWWKKWWWWWWB',
      'BWWWWWWWWWWWWWWB', 'BBBBBBBBBBBBBBBB', '................', '................',
    ],
  },
  pix: {
    palette: { Y: C.yellow, G: '#8A8FC8', K: C.black, C: C.cyan, P: C.pink },
    rows: [
      '.......Y........', '.......G........', '...GGGGGGGGGG...', '...GKKKKKKKKG...',
      '...GKCCKKCCKG...', '...GKKKKKKKKG...', '...GKKKCCKKKG...', '...GGGGGGGGGG...',
      '.....GGGGGG.....', '...PPPPPPPPPP...', 'G..PPPPPPPPPP..G', '...PPYYYYYYPP...',
      '...PPPPPPPPPP...', '....GG....GG....', '....GG....GG....', '................',
    ],
  },
  cappy: {
    palette: { W: '#FFFFFF', O: C.orange, K: C.black, Y: C.yellow, P: C.pink, G: '#8A8FC8' },
    rows: [
      '...W.W.W.W......', '....W.W.W.W.....', '...W.W.W.W......', '................',
      '..WWWWWWWWWW....', '..OOOOOOOOOO....', '..OOOOOOOOOOYY..', '..OKKOOOOKKO.Y..',
      '..OOOOOOOOOO.Y..', '..PPOOKKOOPP.Y..', '..OOOOKKOOOOYY..', '..OOOOOOOOOO....',
      '...OOOOOOOO.....', '................', '..GGGGGGGGGG....', '................',
    ],
  },
};

export function MascotSprite({ mascot, size = 112 }: { mascot: MascotId; size?: number }) {
  const art = MASCOT_ART[mascot];
  return <PixelGrid rows={art.rows} palette={art.palette} pixel={Math.max(2, Math.floor(size / 16))} />;
}

// Велика шапка випускника для стартового екрана.
const CAP = [
  '.......####.......',
  '....##########....',
  '.################.',
  '##################',
  '.################.',
  '...############.#.',
  '...############.#.',
  '....##########..#.',
  '...............##.',
];

export function GradCap({ pixel = 6, color = C.yellow }: { pixel?: number; color?: string }) {
  return <PixelGrid rows={CAP} palette={{ '#': color }} pixel={pixel} />;
}
