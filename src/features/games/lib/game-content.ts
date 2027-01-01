import type { ImageSource } from 'expo-image';

import { mathsGameContent } from '@/features/games/lib/maths-games';
import type { MathsScene } from '@/features/games/lib/maths-games';
import { pictureWorldContent } from '@/features/games/lib/picture-world';
import { remainingGameContent } from '@/features/games/lib/remaining-games';
import { ensureThreeLevels } from '@/features/games/lib/expand-levels';
import { levelPoolContent } from '@/features/games/lib/level-pools';
import { isKeptGameSlug } from '@/features/games/lib/visible-catalog';

export { spokenQuestionLine } from '@/features/games/lib/spoken-question';

/**
 * TEMPORARY local game content, used while the Games backend is not built.
 * The server's game detail (GET /api/games/{slug}) sends stops and rules but no
 * question list yet, so the playable questions live here for now. Later games
 * are added here (or by the server) as data, and the shared frame plays them.
 */

export type GameKind = 'pick_one' | 'order' | 'pairs' | 'talk' | 'trace' | 'maze';

export type PickChoice = {
  id: string;
  label: string;
  art?: ImageSource;
  color?: string;
  /** Draw this picture smaller or larger, for size games. */
  artSize?: number;
  /** Picture World numbers: show this many apples. */
  count?: number;
  /** Picture World numbers: show the numeral instead of apples. */
  showNumber?: boolean;
  /** Garden Jigsaw: which quadrant of `art` this piece is. */
  crop?: 0 | 1 | 2 | 3;
};

export type PickQuestion = {
  key: string;
  /** Shown in the task bubble and read aloud by Pip. */
  prompt: string;
  /** What the panda says when helping. */
  hint: string;
  choices: PickChoice[];
  answerId: string;
  /** Spoken line when this is not the same as the prompt (letter sounds). */
  speak?: string;
  /** Shown and spoken after a right answer. */
  success?: string;
  look?: 'letters' | 'pictures' | 'maths';
  scene?: MathsScene;
  /** Painted picture shown above the choices (the apple, the cat, the jigsaw). */
  hero?: ImageSource;
  /** Extra scene pictures, such as a pattern so far or two friends taking turns. */
  heroes?: ImageSource[];
  /** Garden Jigsaw: four slots, null is the gap. */
  jigsawSlots?: (ImageSource | null)[];
  /** Garden Jigsaw: one picture sliced into 4, with one gap. */
  jigsaw?: { art: ImageSource; missing: 0 | 1 | 2 | 3 };
  /** Show the word under each picture. Picture World play hides names. */
  showLabels?: boolean;
  /** Rhyme Time cue word. */
  cue?: string;
  /** Spelling target word. */
  word?: string;
  /** Spelling missing letter index. */
  missingIndex?: number;
  /** Big & Small Letters hero uppercase letter. */
  heroLetter?: string;
  heroColor?: string;
  /** Float or Sink: object hovering over the pond. */
  floatItem?: { id: string; label: string; art: ImageSource; floats: boolean; why: string };
  /** What Comes Next sequence, including the missing slot as null. */
  sequence?: ({ art?: ImageSource; label: string } | null)[];
};

export type ShapeKind = 'circle' | 'square' | 'triangle' | 'flower' | 'sunflower' | 'crate' | 'flag' | 'stone';

export type ShapeTarget = {
  id: string;
  label: string;
  shape: ShapeKind;
  match: boolean;
};

/** Find every matching shape on the board. Catalog kind stays pick_one. */
export type ShapeQuestion = {
  key: string;
  prompt: string;
  hint: string;
  success: string;
  targets: ShapeTarget[];
};

export type OrderQuestion = {
  key: string;
  prompt: string;
  hint: string;
  success: string;
  choices: PickChoice[];
  /** Correct tap order. Each right tap fills the next slot. */
  order: string[];
  /** Build a Word target. */
  word?: string;
  speak?: string;
  hero?: ImageSource;
};

export type PairCard = {
  id: string;
  pairId: string;
  label: string;
  art: ImageSource;
};

export type PairsQuestion = {
  key: string;
  prompt: string;
  hint: string;
  success: string;
  cards: PairCard[];
  /** Memory Garden theme name, shown above the board. */
  theme?: string;
};

/** Talk with Pip: tap a card to hear the word. No right or wrong. */
export type TalkQuestion = {
  key: string;
  prompt: string;
  hint: string;
  cards: PickChoice[];
  talk: true;
  /** How many cards to tap to build a phrase. */
  need?: number;
};

/** Trace a letter along a dotted path. Points are 0-1 of the board. */
export type TraceQuestion = {
  decorate?: boolean;
  key: string;
  prompt: string;
  hint: string;
  success: string;
  letter: string;
  path: { x: number; y: number }[];
  strokes?: { x: number; y: number }[][];
  guide?: 'full' | 'light' | 'minimal';
  word?: string;
  picture?: ImageSource;
  /** Trace a short word letter by letter. */
  letters?: string[];
  trace: true;
};

export type MazeCell = { x: number; y: number };

/** Pip's Maze: walk from start to the panda. Forks and dead ends are walls away. */
export type MazeQuestion = {
  key: string;
  prompt: string;
  hint: string;
  success: string;
  maze: true;
  cols: number;
  rows: number;
  start: MazeCell;
  goal: MazeCell;
  /** Open cells. Missing cells are hedges. */
  open: MazeCell[];
  /** One correct route, used only to glow the next step on a hint. */
  path: MazeCell[];
  /** Walls around each cell. True means blocked. */
  walls?: { x: number; y: number; n: boolean; e: boolean; s: boolean; w: boolean }[];
};

export type GameQuestion =
  | PickQuestion
  | ShapeQuestion
  | OrderQuestion
  | PairsQuestion
  | TalkQuestion
  | TraceQuestion
  | MazeQuestion;

export type GameStopContent = {
  index: number;
  title: string;
  level: number;
  questions: GameQuestion[];
};

export type GameContent = {
  slug: string;
  name: string;
  kind: GameKind;
  /** Answered questions (right or wrong) that make one round. */
  roundSize: number;
  stops: GameStopContent[];
  /** Talk with Pip earns no stars. */
  earnsStars?: boolean;
};

export function isPickQuestion(question: GameQuestion): question is PickQuestion {
  return 'choices' in question && 'answerId' in question && !('order' in question);
}

export function isShapeQuestion(question: GameQuestion): question is ShapeQuestion {
  return 'targets' in question;
}

export function isOrderQuestion(question: GameQuestion): question is OrderQuestion {
  return 'order' in question;
}

export function isPairsQuestion(question: GameQuestion): question is PairsQuestion {
  return !isTalkQuestion(question) && 'cards' in question && 'pairId' in (question.cards[0] ?? {});
}

export function isTalkQuestion(question: GameQuestion): question is TalkQuestion {
  return 'talk' in question;
}

export function isTraceQuestion(question: GameQuestion): question is TraceQuestion {
  return 'trace' in question;
}

export function isMazeQuestion(question: GameQuestion): question is MazeQuestion {
  return 'maze' in question;
}

const LETTERS: { id: string; letter: string; sound: string; ipa: string }[] = [
  { id: 'm', letter: 'M', sound: 'mmm', ipa: '/m/' },
  { id: 's', letter: 'S', sound: 'sss', ipa: '/s/' },
  { id: 't', letter: 'T', sound: 't', ipa: '/t/' },
  { id: 'a', letter: 'A', sound: 'ah', ipa: '/a/' },
  { id: 'p', letter: 'P', sound: 'p', ipa: '/p/' },
  { id: 'b', letter: 'B', sound: 'b', ipa: '/b/' },
  { id: 'n', letter: 'N', sound: 'nnn', ipa: '/n/' },
  { id: 'f', letter: 'F', sound: 'fff', ipa: '/f/' },
  { id: 'd', letter: 'D', sound: 'd', ipa: '/d/' },
  { id: 'o', letter: 'O', sound: 'o', ipa: '/o/' },
];

function rotate<T>(items: T[], n: number): T[] {
  const i = ((n % items.length) + items.length) % items.length;
  return [...items.slice(i), ...items.slice(0, i)];
}

function letterQuestion(answerIndex: number, n: number): PickQuestion {
  const answer = LETTERS[answerIndex % LETTERS.length];
  const others = [LETTERS[(answerIndex + 3) % LETTERS.length], LETTERS[(answerIndex + 6) % LETTERS.length]];
  const choices = rotate(
    [answer, others[0], others[1]].map((row) => ({ id: row.id, label: row.letter })),
    n,
  );
  return {
    key: `letter-sounds-${answer.id}-${n}`,
    prompt: 'Tap the letter that makes this sound.',
    speak: `Tap the letter that makes this sound. ${answer.sound}`,
    hint: 'Listen, then tap the glowing letter.',
    success: `You found ${answer.ipa}!`,
    choices,
    answerId: answer.id,
    look: 'letters',
  };
}

const LETTER_SOUNDS: GameContent = {
  slug: 'letter-sounds',
  name: 'Letter Sounds',
  kind: 'pick_one',
  roundSize: 8,
  stops: [
    {
      index: 1,
      title: 'Letter sounds',
      level: 1,
      questions: LETTERS.map((_, i) => letterQuestion(i, i + 1)).concat(LETTERS.slice(0, 4).map((_, i) => letterQuestion(i + 2, i + 11))),
    },
  ],
};

function shapeBoard(
  n: number,
  prompt: string,
  hint: string,
  success: string,
  targets: ShapeTarget[],
): ShapeQuestion {
  return { key: `shape-match-${n}`, prompt, hint, success, targets };
}

const SHAPE_MATCH: GameContent = {
  slug: 'shape-match',
  name: 'Shape Match',
  kind: 'pick_one',
  roundSize: 8,
  stops: [
    {
      index: 1,
      title: 'Find the shapes',
      level: 1,
      questions: [
        shapeBoard(1, 'Find all the circles.', 'Tap the glowing circle.', 'All circles!', [
          { id: 'crate', label: 'Crate', shape: 'crate', match: false },
          { id: 'stone', label: 'Stone', shape: 'stone', match: true },
          { id: 'daisy', label: 'Daisy', shape: 'flower', match: true },
          { id: 'sun', label: 'Sunflower', shape: 'sunflower', match: true },
          { id: 'flag', label: 'Flag', shape: 'flag', match: false },
        ]),
        shapeBoard(2, 'Find all the squares.', 'Tap the glowing square.', 'All squares!', [
          { id: 'stone', label: 'Stone', shape: 'stone', match: false },
          { id: 'crate', label: 'Crate', shape: 'crate', match: true },
          { id: 'block', label: 'Block', shape: 'square', match: true },
          { id: 'daisy', label: 'Daisy', shape: 'flower', match: false },
          { id: 'flag', label: 'Flag', shape: 'flag', match: false },
        ]),
        shapeBoard(3, 'Find all the triangles.', 'Tap the glowing triangle.', 'All triangles!', [
          { id: 'flag', label: 'Flag', shape: 'flag', match: true },
          { id: 'tri', label: 'Triangle', shape: 'triangle', match: true },
          { id: 'stone', label: 'Stone', shape: 'stone', match: false },
          { id: 'crate', label: 'Crate', shape: 'crate', match: false },
          { id: 'sun', label: 'Sunflower', shape: 'sunflower', match: false },
        ]),
        shapeBoard(4, 'Find all the circles.', 'Tap the glowing circle.', 'All circles!', [
          { id: 'sun', label: 'Sunflower', shape: 'sunflower', match: true },
          { id: 'crate', label: 'Crate', shape: 'crate', match: false },
          { id: 'stone', label: 'Stone', shape: 'stone', match: true },
          { id: 'flag', label: 'Flag', shape: 'flag', match: false },
          { id: 'daisy', label: 'Daisy', shape: 'flower', match: true },
        ]),
        shapeBoard(5, 'Find all the squares.', 'Tap the glowing square.', 'All squares!', [
          { id: 'block', label: 'Block', shape: 'square', match: true },
          { id: 'flag', label: 'Flag', shape: 'flag', match: false },
          { id: 'crate', label: 'Crate', shape: 'crate', match: true },
          { id: 'stone', label: 'Stone', shape: 'stone', match: false },
        ]),
        shapeBoard(6, 'Find all the triangles.', 'Tap the glowing triangle.', 'All triangles!', [
          { id: 'crate', label: 'Crate', shape: 'crate', match: false },
          { id: 'tri', label: 'Triangle', shape: 'triangle', match: true },
          { id: 'daisy', label: 'Daisy', shape: 'flower', match: false },
          { id: 'flag', label: 'Flag', shape: 'flag', match: true },
        ]),
        shapeBoard(7, 'Find all the circles.', 'Tap the glowing circle.', 'All circles!', [
          { id: 'daisy', label: 'Daisy', shape: 'flower', match: true },
          { id: 'block', label: 'Block', shape: 'square', match: false },
          { id: 'sun', label: 'Sunflower', shape: 'sunflower', match: true },
          { id: 'tri', label: 'Triangle', shape: 'triangle', match: false },
        ]),
        shapeBoard(8, 'Find all the squares.', 'Tap the glowing square.', 'All squares!', [
          { id: 'sun', label: 'Sunflower', shape: 'sunflower', match: false },
          { id: 'crate', label: 'Crate', shape: 'crate', match: true },
          { id: 'flag', label: 'Flag', shape: 'flag', match: false },
          { id: 'block', label: 'Block', shape: 'square', match: true },
          { id: 'stone', label: 'Stone', shape: 'stone', match: false },
        ]),
      ],
    },
  ],
};

const pairArt = {
  apple: require('../../../../assets/optimized/games/item-apple.webp') as ImageSource,
  carrot: require('../../../../assets/optimized/games/item-carrot.webp') as ImageSource,
  cow: require('../../../../assets/optimized/games/item-cow.webp') as ImageSource,
  car: require('../../../../assets/optimized/games/item-car.webp') as ImageSource,
  chair: require('../../../../assets/optimized/games/item-chair.webp') as ImageSource,
  sprout: require('../../../../assets/optimized/games/sprout.webp') as ImageSource,
};

const PAIR_FACES: { pairId: string; label: string; art: ImageSource }[] = [
  { pairId: 'apple', label: 'Apple', art: pairArt.apple },
  { pairId: 'carrot', label: 'Carrot', art: pairArt.carrot },
  { pairId: 'cow', label: 'Cow', art: pairArt.cow },
  { pairId: 'car', label: 'Car', art: pairArt.car },
  { pairId: 'chair', label: 'Chair', art: pairArt.chair },
  { pairId: 'sprout', label: 'Sprout', art: pairArt.sprout },
];

function pairsBoard(n: number, faceIndexes: number[]): PairsQuestion {
  const faces = faceIndexes.map((i) => PAIR_FACES[i % PAIR_FACES.length]);
  const cards: PairCard[] = faces.flatMap((face) => [
    { id: `${face.pairId}-a`, pairId: face.pairId, label: face.label, art: face.art },
    { id: `${face.pairId}-b`, pairId: face.pairId, label: face.label, art: face.art },
  ]);
  return {
    key: `memory-garden-${n}`,
    prompt: 'Find the matching cards.',
    hint: 'Tap the glowing card.',
    success: 'A match!',
    cards: rotate(cards, n),
  };
}

const MEMORY_GARDEN: GameContent = {
  slug: 'memory-garden',
  name: 'Memory Garden',
  kind: 'pairs',
  /** One round is one board. */
  roundSize: 1,
  stops: [
    {
      index: 1,
      title: 'Leaf pairs',
      level: 1,
      questions: [
        pairsBoard(1, [0, 1, 5]),
        pairsBoard(2, [2, 3, 4]),
        pairsBoard(3, [0, 2, 5]),
        pairsBoard(4, [1, 3, 4]),
        pairsBoard(5, [0, 3, 5]),
        pairsBoard(6, [1, 2, 4]),
      ],
    },
  ],
};

const CONTENT: Record<string, GameContent> = {
  'letter-sounds': LETTER_SOUNDS,
  'shape-match': SHAPE_MATCH,
  'memory-garden': MEMORY_GARDEN,
};

export function localGameContent(slug: string, lessonWords?: string[]): GameContent | null {
  if (!isKeptGameSlug(slug)) return null;
  const content = levelPoolContent(slug, lessonWords) ?? CONTENT[slug] ?? pictureWorldContent(slug) ?? mathsGameContent(slug) ?? remainingGameContent(slug, lessonWords);
  return content ? ensureThreeLevels(content) : null;
}

/** Letter Sounds is the first playable test game among the kept catalog. */
export const TEST_GAME_SLUG = 'letter-sounds';
