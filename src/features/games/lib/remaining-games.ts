import type { ImageSource } from 'expo-image';

import type {
  GameContent,
  GameQuestion,
  OrderQuestion,
  PickChoice,
  PickQuestion,
  TraceQuestion,
  MazeQuestion,
} from '@/features/games/lib/game-content';
import { STARTER_WORDS } from '@/features/games/lib/lesson-words';

const art = {
  apple: require('../../../../assets/optimized/games/item-apple.webp') as ImageSource,
  cat: require('../../../../assets/optimized/games/item-cat.webp') as ImageSource,
  dog: require('../../../../assets/optimized/games/item-dog.webp') as ImageSource,
  sun: require('../../../../assets/optimized/games/item-sun.webp') as ImageSource,
  hat: require('../../../../assets/optimized/games/item-hat.webp') as ImageSource,
  cup: require('../../../../assets/optimized/games/item-cup.webp') as ImageSource,
  ball: require('../../../../assets/optimized/games/item-ball.webp') as ImageSource,
  fish: require('../../../../assets/optimized/games/item-fish.webp') as ImageSource,
  duck: require('../../../../assets/optimized/games/item-duck.webp') as ImageSource,
  bunny: require('../../../../assets/optimized/games/item-bunny.webp') as ImageSource,
  frog: require('../../../../assets/optimized/games/item-frog.webp') as ImageSource,
  milk: require('../../../../assets/optimized/games/item-milk.webp') as ImageSource,
  book: require('../../../../assets/optimized/games/item-book.webp') as ImageSource,
  car: require('../../../../assets/optimized/games/item-car.webp') as ImageSource,
  cow: require('../../../../assets/optimized/games/item-cow.webp') as ImageSource,
  sail: require('../../../../assets/optimized/games/item-sail.webp') as ImageSource,
  leaf: require('../../../../assets/optimized/games/item-leaf.webp') as ImageSource,
  plantSmall: require('../../../../assets/optimized/games/item-plant-small.webp') as ImageSource,
  plantMid: require('../../../../assets/optimized/games/item-plant-mid.webp') as ImageSource,
  plantBig: require('../../../../assets/optimized/games/item-plant-big.webp') as ImageSource,
  sinkStone: require('../../../../assets/optimized/games/item-sink-stone.webp') as ImageSource,
};

const WORD_ART: Record<string, ImageSource> = {
  cat: art.cat,
  sun: art.sun,
  dog: art.dog,
  hat: art.hat,
  cup: art.cup,
  apple: art.apple,
  ball: art.ball,
  fish: art.fish,
  duck: art.duck,
  bunny: art.bunny,
  frog: art.frog,
  book: art.book,
  car: art.car,
  cow: art.cow,
  milk: art.milk,
};

function rotate<T>(items: T[], n: number): T[] {
  const i = ((n % items.length) + items.length) % items.length;
  return [...items.slice(i), ...items.slice(0, i)];
}

function pick(
  key: string,
  prompt: string,
  hint: string,
  answerId: string,
  choices: PickChoice[],
  success?: string,
  look: PickQuestion['look'] = 'pictures',
  extra: Partial<Pick<PickQuestion, 'hero' | 'heroes' | 'jigsawSlots' | 'jigsaw' | 'showLabels' | 'speak' | 'cue' | 'word' | 'missingIndex' | 'heroLetter'>> = {},
): PickQuestion {
  return { key, prompt, hint, answerId, choices, success, look, showLabels: look === 'pictures', ...extra };
}

function pack(
  slug: string,
  name: string,
  kind: GameContent['kind'],
  questions: GameQuestion[],
  extra: Partial<Pick<GameContent, 'roundSize' | 'earnsStars'>> = {},
): GameContent {
  return {
    slug,
    name,
    kind,
    roundSize: extra.roundSize ?? 8,
    earnsStars: extra.earnsStars,
    stops: [
      { index: 1, title: name, level: 1, questions },
      { index: 1, title: name, level: 2, questions },
      { index: 1, title: name, level: 3, questions },
    ],
  };
}

function wordChoices(ids: string[]): PickChoice[] {
  return ids.map((id) => ({ id, label: id, art: WORD_ART[id] }));
}

function firstWordQuestions(): PickQuestion[] {
  const words = ['cat', 'sun', 'cup', 'dog', 'hat', 'fish'];
  return words.map((word, n) => {
    const others = words.filter((item) => item !== word).slice(0, 2);
    return pick(`first-words-${word}`, `Tap the word ${word}.`, 'Look at the glowing word.', word, rotate(wordChoices([word, ...others]), n), `Yes! ${word}!`, 'pictures', {
      showLabels: true,
      speak: `Tap the word ${word}.`,
    });
  });
}

function rhymeQuestions(): PickQuestion[] {
  return [
    pick('rhyme-cat', 'Which word rhymes with cat?', 'Listen to the ending sound.', 'hat', wordChoices(['dog', 'sun', 'hat']), 'Yes! hat!', 'pictures', { hero: art.cat, cue: 'cat', speak: 'Which word rhymes with cat?' }),
    pick('rhyme-dog', 'Which word rhymes with dog?', 'Listen to the ending sound.', 'frog', wordChoices(['cat', 'frog', 'sun']), 'Yes! frog!', 'pictures', { hero: art.dog, cue: 'dog', speak: 'Which word rhymes with dog?' }),
    pick('rhyme-hat', 'Which word rhymes with hat?', 'Listen to the ending sound.', 'cat', wordChoices(['sun', 'fish', 'cat']), 'Yes! cat!', 'pictures', { hero: art.hat, cue: 'hat', speak: 'Which word rhymes with hat?' }),
    pick('rhyme-frog', 'Which word rhymes with frog?', 'Listen to the ending sound.', 'dog', wordChoices(['hat', 'sun', 'dog']), 'Yes! dog!', 'pictures', { hero: art.frog, cue: 'frog', speak: 'Which word rhymes with frog?' }),
    pick('rhyme-sun', 'Which word rhymes with sun?', 'Listen to the ending sound.', 'bun', [{ id: 'bun', label: 'bun' }, { id: 'hat', label: 'hat' }, { id: 'dog', label: 'dog' }], 'Yes! bun!', 'pictures', { hero: art.sun, cue: 'sun', speak: 'Which word rhymes with sun?' }),
    pick('rhyme-bed', 'Which word rhymes with bed?', 'Listen to the ending sound.', 'red', [{ id: 'red', label: 'red' }, { id: 'sun', label: 'sun' }, { id: 'cat', label: 'cat' }], 'Yes! red!', 'pictures', { cue: 'bed', speak: 'Which word rhymes with bed?' }),
  ];
}

function bigSmallQuestions(): PickQuestion[] {
  return ['C', 'O', 'S', 'M', 'B', 'G'].map((letter) =>
    pick(
      `big-small-${letter}`,
      `Find the little ${letter.toLowerCase()} for big ${letter}.`,
      'Look at the letter shapes.',
      letter.toLowerCase(),
      [
        { id: letter.toLowerCase(), label: letter.toLowerCase() },
        { id: 'a', label: 'a' },
        { id: 't', label: 't' },
      ].filter((row, index, all) => all.findIndex((item) => item.id === row.id) === index),
      `Big ${letter}, little ${letter.toLowerCase()}!`,
      'letters',
      { speak: `Find the little ${letter.toLowerCase()} for big ${letter}.`, heroLetter: letter },
    ),
  );
}

function orderLetters(word: string, n: number): OrderQuestion {
  const letters = word.split('');
  const extras = ['a', 'o', 'g', 'm'].filter((letter) => !letters.includes(letter)).slice(0, Math.max(0, 4 - letters.length));
  const choices = rotate([...letters, ...extras].map((letter, index) => ({ id: `${letter}-${index}`, label: letter })), n);
  const order = letters.map((letter) => choices.find((choice) => choice.label === letter && !choice.id.startsWith('used'))?.id ?? letter);
  const used = new Set<string>();
  const resolved = letters.map((letter) => {
    const match = choices.find((choice) => choice.label === letter && !used.has(choice.id));
    if (match) used.add(match.id);
    return match?.id ?? letter;
  });
  void order;
  return {
    key: `build-${word}-${n}`,
    prompt: `Build the word ${word}.`,
    hint: 'Tap the glowing letter.',
    success: `Yes! ${word}!`,
    choices,
    order: resolved,
  };
}

function buildQuestions(words: string[]): OrderQuestion[] {
  const playable = words.filter((word) => word.length >= 3 && word.length <= 4);
  const list = playable.length > 0 ? playable : ['dog', 'cat', 'sun', 'hat'];
  return list.slice(0, 6).map((word, n) => orderLetters(word, n));
}

function guessQuestions(words: string[]): PickQuestion[] {
  const pool = ['duck', 'bunny', 'frog', 'cat', 'dog', 'fish', 'apple', 'sun', 'hat', 'cup', 'ball'];
  const playable = words.filter((word) => WORD_ART[word]);
  const use = (playable.length > 0 ? playable : pool).slice(0, 6);
  return use.map((answer, n) => {
    const others = pool.filter((item) => item !== answer && WORD_ART[item]).slice(0, 2);
    return pick(`guess-${answer}-${n}`, 'What does Pip see?', 'Look at the glowing picture.', answer, rotate(wordChoices([answer, ...others]), n), `Yes! ${answer}!`, 'pictures', {
      hero: WORD_ART[answer],
    });
  });
}

function spellingQuestions(words: string[]): PickQuestion[] {
  const withArt = (words.length > 0 ? words : [...STARTER_WORDS]).filter((word) => word.length >= 3 && WORD_ART[word]);
  const list = (withArt.length > 0 ? withArt : [...STARTER_WORDS]).slice(0, 6);
  return list.map((word, n) => {
    const missing = word[1] ?? word[0];
    const others = ['a', 'o', 'u', 'e'].filter((letter) => letter !== missing).slice(0, 2);
    const title = word.charAt(0).toUpperCase() + word.slice(1);
    return pick(
      `spelling-${word}-${n}`,
      `${title}! What letter is missing in ${word}?`,
      'Look at the picture and the gold box.',
      missing,
      rotate([{ id: missing, label: missing }, ...others.map((letter) => ({ id: letter, label: letter }))], n),
      `${word.split('').join(' - ').toUpperCase()}, ${title}!`,
      'letters',
      { hero: WORD_ART[word], speak: `${title}! What letter is missing in ${word}?`, word, missingIndex: 1 },
    );
  });
}

const TRACE_PATHS: Record<string, { x: number; y: number }[]> = {
  S: [
    { x: 0.7, y: 0.18 },
    { x: 0.35, y: 0.22 },
    { x: 0.32, y: 0.42 },
    { x: 0.68, y: 0.55 },
    { x: 0.66, y: 0.78 },
    { x: 0.3, y: 0.82 },
  ],
  A: [
    { x: 0.28, y: 0.82 },
    { x: 0.5, y: 0.18 },
    { x: 0.72, y: 0.82 },
    { x: 0.38, y: 0.52 },
    { x: 0.62, y: 0.52 },
  ],
  C: [
    { x: 0.7, y: 0.28 },
    { x: 0.38, y: 0.22 },
    { x: 0.28, y: 0.5 },
    { x: 0.38, y: 0.78 },
    { x: 0.7, y: 0.72 },
  ],
  O: [
    { x: 0.5, y: 0.18 },
    { x: 0.28, y: 0.5 },
    { x: 0.5, y: 0.82 },
    { x: 0.72, y: 0.5 },
    { x: 0.5, y: 0.18 },
  ],
  M: [
    { x: 0.22, y: 0.8 },
    { x: 0.22, y: 0.22 },
    { x: 0.5, y: 0.55 },
    { x: 0.78, y: 0.22 },
    { x: 0.78, y: 0.8 },
  ],
  T: [
    { x: 0.22, y: 0.22 },
    { x: 0.78, y: 0.22 },
    { x: 0.5, y: 0.22 },
    { x: 0.5, y: 0.82 },
  ],
};

function traceQuestions(words: string[]): TraceQuestion[] {
  const letters = [...new Set((words.join('') + 'sacomt').toUpperCase().split(''))].filter((letter) => TRACE_PATHS[letter]).slice(0, 6);
  const use = letters.length > 0 ? letters : ['S', 'A', 'C', 'O', 'M', 'T'];
  return use.map((letter, n) => ({
    key: `trace-${letter}-${n}`,
    prompt: `Trace the letter ${letter}.`,
    hint: 'Follow the glowing dots with your finger.',
    success: `You traced ${letter}!`,
    letter,
    path: TRACE_PATHS[letter],
    trace: true as const,
  }));
}

function cell(x: number, y: number) {
  return { x, y };
}

function mazeQuestions(): MazeQuestion[] {
  const boards: { open: { x: number; y: number }[]; path: { x: number; y: number }[]; start: { x: number; y: number }; goal: { x: number; y: number } }[] = [
    {
      start: cell(0, 2),
      goal: cell(3, 0),
      path: [cell(0, 2), cell(1, 2), cell(1, 1), cell(2, 1), cell(3, 1), cell(3, 0)],
      open: [cell(0, 2), cell(1, 2), cell(1, 1), cell(2, 1), cell(3, 1), cell(3, 0), cell(0, 1), cell(2, 2), cell(2, 0)],
    },
    {
      start: cell(0, 0),
      goal: cell(3, 2),
      path: [cell(0, 0), cell(0, 1), cell(1, 1), cell(2, 1), cell(2, 2), cell(3, 2)],
      open: [cell(0, 0), cell(0, 1), cell(1, 1), cell(2, 1), cell(2, 2), cell(3, 2), cell(1, 0), cell(3, 1), cell(1, 2)],
    },
    {
      start: cell(3, 2),
      goal: cell(0, 0),
      path: [cell(3, 2), cell(2, 2), cell(2, 1), cell(1, 1), cell(0, 1), cell(0, 0)],
      open: [cell(3, 2), cell(2, 2), cell(2, 1), cell(1, 1), cell(0, 1), cell(0, 0), cell(3, 1), cell(1, 2), cell(1, 0)],
    },
  ];
  return boards.concat(boards).slice(0, 5).map((board, n) => ({
    key: `maze-${n}`,
    prompt: 'Help Pip find the panda.',
    hint: 'Follow the glowing path. Dead ends turn back.',
    success: 'You found Panda!',
    maze: true as const,
    cols: 4,
    rows: 3,
    start: board.start,
    goal: board.goal,
    open: board.open,
    path: board.path,
  }));
}

function sizeQuestions(): OrderQuestion[] {
  return [0, 1, 2, 3, 4].map((n) => ({
    key: `size-${n}`,
    prompt: 'Tap the plants from smallest to biggest.',
    hint: 'Start with the glowing plant.',
    success: 'Smallest to biggest!',
    choices: rotate(
      [
        { id: 's', label: 'Small', art: art.plantSmall, artSize: 40 },
        { id: 'm', label: 'Middle', art: art.plantMid, artSize: 56 },
        { id: 'b', label: 'Big', art: art.plantBig, artSize: 72 },
      ],
      n,
    ),
    order: ['s', 'm', 'b'],
  }));
}

function floatQuestions(): PickQuestion[] {
  return [
    pick('float-leaf', 'Which picture will float?', 'Look at the glowing picture.', 'leaf', [
      { id: 'leaf', label: 'Leaf', art: art.leaf },
      { id: 'stone', label: 'Stone', art: art.sinkStone },
    ], 'The leaf floats!'),
    pick('float-boat', 'Which picture will float?', 'Look at the glowing picture.', 'sail', [
      { id: 'stone', label: 'Stone', art: art.sinkStone },
      { id: 'sail', label: 'Boat', art: art.sail },
    ], 'The boat floats!'),
    pick('float-leaf-2', 'Which picture will float?', 'Look at the glowing picture.', 'leaf', [
      { id: 'stone', label: 'Stone', art: art.sinkStone },
      { id: 'leaf', label: 'Leaf', art: art.leaf },
    ], 'The leaf floats!'),
    pick('float-boat-2', 'Which picture will float?', 'Look at the glowing picture.', 'sail', [
      { id: 'sail', label: 'Boat', art: art.sail },
      { id: 'stone', label: 'Stone', art: art.sinkStone },
    ], 'The boat floats!'),
    pick('float-leaf-3', 'Which picture will float?', 'Look at the glowing picture.', 'leaf', [
      { id: 'leaf', label: 'Leaf', art: art.leaf },
      { id: 'stone', label: 'Stone', art: art.sinkStone },
    ], 'The leaf floats!'),
  ];
}

function nextQuestions(): PickQuestion[] {
  return [
    pick('next-apple', 'What comes next?', 'Look at the glowing picture.', 'apple', [
      { id: 'apple', label: 'Apple', art: art.apple },
      { id: 'cat', label: 'Cat', art: art.cat },
    ], 'Apple comes next!', 'pictures', { heroes: [art.apple, art.apple, art.apple] }),
    pick('next-sun', 'What comes next?', 'Look at the glowing picture.', 'sun', [
      { id: 'dog', label: 'Dog', art: art.dog },
      { id: 'sun', label: 'Sun', art: art.sun },
    ], 'Sun comes next!', 'pictures', { heroes: [art.sun, art.hat, art.sun, art.hat] }),
    pick('next-apple-2', 'What comes next?', 'Look at the glowing picture.', 'apple', [
      { id: 'fish', label: 'Fish', art: art.fish },
      { id: 'apple', label: 'Apple', art: art.apple },
    ], 'Apple comes next!', 'pictures', { heroes: [art.apple, art.fish, art.apple, art.fish] }),
    pick('next-sun-2', 'What comes next?', 'Look at the glowing picture.', 'sun', [
      { id: 'sun', label: 'Sun', art: art.sun },
      { id: 'hat', label: 'Hat', art: art.hat },
    ], 'Sun comes next!', 'pictures', { heroes: [art.sun, art.sun, art.hat] }),
    pick('next-apple-3', 'What comes next?', 'Look at the glowing picture.', 'cup', [
      { id: 'apple', label: 'Apple', art: art.apple },
      { id: 'cup', label: 'Cup', art: art.cup },
    ], 'Cup comes next!', 'pictures', { heroes: [art.apple, art.cup, art.apple] }),
  ];
}

export const REMAINING_GAME_SLUGS = [
  'first-words',
  'rhyme-time',
  'big-small-letters',
  'build-a-word',
  'guess',
  'spelling',
  'trace',
  'smallest-to-biggest',
  'pips-maze',
  'float-or-sink',
  'what-comes-next',
] as const;

export function remainingGameContent(slug: string, lessonWords: string[] = [...STARTER_WORDS]): GameContent | null {
  switch (slug) {
    case 'first-words':
      return pack(slug, 'First Words', 'pick_one', firstWordQuestions());
    case 'rhyme-time':
      return pack(slug, 'Rhyme Time', 'pick_one', rhymeQuestions());
    case 'big-small-letters':
      return pack(slug, 'Big & Small Letters', 'pick_one', bigSmallQuestions());
    case 'build-a-word':
      return pack(slug, 'Build a Word', 'order', buildQuestions(lessonWords));
    case 'guess':
      return pack(slug, 'Guess', 'pick_one', guessQuestions(lessonWords));
    case 'spelling':
      return pack(slug, 'Spelling', 'pick_one', spellingQuestions(lessonWords));
    case 'trace':
      return pack(slug, 'Trace', 'trace', traceQuestions(lessonWords));
    case 'smallest-to-biggest':
      return pack(slug, 'Smallest to Biggest', 'order', sizeQuestions());
    case 'pips-maze':
      return pack(slug, "Pip's Maze", 'maze', mazeQuestions());
    case 'float-or-sink':
      return pack(slug, 'Float or Sink', 'pick_one', floatQuestions());
    case 'what-comes-next':
      return pack(slug, 'What Comes Next', 'pick_one', nextQuestions());
    default:
      return null;
  }
}
