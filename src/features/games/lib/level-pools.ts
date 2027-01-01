import { drawingQuestions } from './drawing';
import type { ImageSource } from 'expo-image';

import type {
  GameContent,
  GameQuestion,
  MazeQuestion,
  OrderQuestion,
  PairsQuestion,
  PickChoice,
  PickQuestion,
  TraceQuestion,
} from '@/features/games/lib/game-content';
import { packGuessRows, packMemoryThemes, packWords } from '@/features/games/lib/game-packs';
import { STARTER_WORDS } from '@/features/games/lib/lesson-words';
import { mazeQuestion } from '@/features/games/lib/maze-generator';
import { liveRhymeFamilies, picturedTraps, rhymeFamilyOf } from '@/features/games/lib/rhyme-families';
import { hasRealPicture, wordImage } from '@/features/games/lib/word-art';
import { letterStrokes, PICTURE_WORDS, PREWRITING, SHAPES } from '@/features/games/lib/stroke-paths';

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
  water: require('../../../../assets/optimized/games/item-water.webp') as ImageSource,
  milk: require('../../../../assets/optimized/games/item-milk.webp') as ImageSource,
  book: require('../../../../assets/optimized/games/item-book.webp') as ImageSource,
  car: require('../../../../assets/optimized/games/item-car.webp') as ImageSource,
  cow: require('../../../../assets/optimized/games/item-cow.webp') as ImageSource,
  flower: require('../../../../assets/optimized/games/item-flower.webp') as ImageSource,
  bird: require('../../../../assets/optimized/games/item-bird.webp') as ImageSource,
  bear: require('../../../../assets/optimized/games/item-bear.webp') as ImageSource,
  umbrella: require('../../../../assets/optimized/games/item-umbrella.webp') as ImageSource,
  berries: require('../../../../assets/optimized/games/item-berries.webp') as ImageSource,
  sail: require('../../../../assets/optimized/games/item-sail.webp') as ImageSource,
  leaf: require('../../../../assets/optimized/games/item-leaf.webp') as ImageSource,
  kite: require('../../../../assets/optimized/games/item-kite.webp') as ImageSource,
  fox: require('../../../../assets/optimized/games/item-fox.webp') as ImageSource,
  plantSmall: require('../../../../assets/optimized/games/item-plant-small.webp') as ImageSource,
  plantMid: require('../../../../assets/optimized/games/item-plant-mid.webp') as ImageSource,
  plantBig: require('../../../../assets/optimized/games/item-plant-big.webp') as ImageSource,
  circle: require('../../../../assets/optimized/games/item-shape-circle.webp') as ImageSource,
  square: require('../../../../assets/optimized/games/item-shape-square.webp') as ImageSource,
  sinkStone: require('../../../../assets/optimized/games/item-sink-stone.webp') as ImageSource,
  rain: require('../../../../assets/optimized/games/item-rain.webp') as ImageSource,
  bed: require('../../../../assets/optimized/games/item-bed.webp') as ImageSource,
  pear: require('../../../../assets/optimized/games/item-pear.webp') as ImageSource,
  banana: require('../../../../assets/optimized/games/item-banana.webp') as ImageSource,
  orange: require('../../../../assets/optimized/games/item-orange.webp') as ImageSource,
  train: require('../../../../assets/optimized/games/item-train.webp') as ImageSource,
  bus: require('../../../../assets/optimized/games/item-bus.webp') as ImageSource,
  boat: require('../../../../assets/optimized/games/item-boat.webp') as ImageSource,
  ice: require('../../../../assets/optimized/games/item-ice.webp') as ImageSource,
  egg: require('../../../../assets/optimized/games/item-egg.webp') as ImageSource,
  grapes: require('../../../../assets/optimized/games/item-grapes.webp') as ImageSource,
  nest: require('../../../../assets/optimized/games/item-nest.webp') as ImageSource,
  queen: require('../../../../assets/optimized/games/item-queen.webp') as ImageSource,
  van: require('../../../../assets/optimized/games/item-van.webp') as ImageSource,
  yoghurt: require('../../../../assets/optimized/games/item-yoghurt.webp') as ImageSource,
  zebra: require('../../../../assets/optimized/games/item-zebra.webp') as ImageSource,
  chair: require('../../../../assets/optimized/games/item-chair.webp') as ImageSource,
  ear: require('../../../../assets/optimized/games/item-ear.webp') as ImageSource,
  tomato: require('../../../../assets/optimized/games/item-tomato.webp') as ImageSource,
  potato: require('../../../../assets/optimized/games/item-potato.webp') as ImageSource,
  bike: require('../../../../assets/optimized/games/item-bike.webp') as ImageSource,
  jam: require('../../../../assets/optimized/games/item-jam.webp') as ImageSource,
  bat: require('../../../../assets/optimized/games/item-bat.webp') as ImageSource,
  mat: require('../../../../assets/optimized/games/item-mat.webp') as ImageSource,
  log: require('../../../../assets/optimized/games/item-log.webp') as ImageSource,
  hen: require('../../../../assets/optimized/games/item-hen.webp') as ImageSource,
  pen: require('../../../../assets/optimized/games/item-pen.webp') as ImageSource,
  ten: require('../../../../assets/optimized/games/item-ten.webp') as ImageSource,
  box: require('../../../../assets/optimized/games/item-box.webp') as ImageSource,
  ox: require('../../../../assets/optimized/games/item-ox.webp') as ImageSource,
  bun: require('../../../../assets/optimized/games/item-bun.webp') as ImageSource,
  run: require('../../../../assets/optimized/games/item-run.webp') as ImageSource,
  bee: require('../../../../assets/optimized/games/item-bee.webp') as ImageSource,
  tree: require('../../../../assets/optimized/games/item-tree.webp') as ImageSource,
  key: require('../../../../assets/optimized/games/item-key.webp') as ImageSource,
  cake: require('../../../../assets/optimized/games/item-cake.webp') as ImageSource,
  snake: require('../../../../assets/optimized/games/item-snake.webp') as ImageSource,
  rake: require('../../../../assets/optimized/games/item-rake.webp') as ImageSource,
  star: require('../../../../assets/optimized/games/item-star.webp') as ImageSource,
  jar: require('../../../../assets/optimized/games/item-jar.webp') as ImageSource,
  cork: require('../../../../assets/optimized/games/item-cork.webp') as ImageSource,
  feather: require('../../../../assets/optimized/games/item-feather.webp') as ImageSource,
  sponge: require('../../../../assets/optimized/games/item-sponge.webp') as ImageSource,
  stick: require('../../../../assets/optimized/games/item-stick.webp') as ImageSource,
  paperBoat: require('../../../../assets/optimized/games/item-paper-boat.webp') as ImageSource,
  rock: require('../../../../assets/optimized/games/item-rock.webp') as ImageSource,
  coin: require('../../../../assets/optimized/games/item-coin.webp') as ImageSource,
  spoon: require('../../../../assets/optimized/games/item-spoon.webp') as ImageSource,
  brick: require('../../../../assets/optimized/games/item-brick.webp') as ImageSource,
  marble: require('../../../../assets/optimized/games/item-marble.webp') as ImageSource,
  hammer: require('../../../../assets/optimized/games/item-hammer.webp') as ImageSource,
  pebble: require('../../../../assets/optimized/games/item-pebble.webp') as ImageSource,
  clock: require('../../../../assets/optimized/games/item-clock.webp') as ImageSource,
  window: require('../../../../assets/optimized/games/item-window.webp') as ImageSource,
  pizza: require('../../../../assets/optimized/games/item-pizza.webp') as ImageSource,
  door: require('../../../../assets/optimized/games/item-door.webp') as ImageSource,
  wheel: require('../../../../assets/optimized/games/item-wheel.webp') as ImageSource,
  truck: require('../../../../assets/optimized/games/item-truck.webp') as ImageSource,
  fillCircle: require('../../../../assets/images/games/item-shape-fill-circle.png') as ImageSource,
  fillSquare: require('../../../../assets/images/games/item-shape-fill-square.png') as ImageSource,
  fillTriangle: require('../../../../assets/images/games/item-shape-fill-triangle.png') as ImageSource,
  fillRectangle: require('../../../../assets/images/games/item-shape-fill-rectangle.png') as ImageSource,
  fillStar: require('../../../../assets/images/games/item-shape-fill-star.png') as ImageSource,
  fillHeart: require('../../../../assets/images/games/item-shape-fill-heart.png') as ImageSource,
  fillOval: require('../../../../assets/images/games/item-shape-fill-oval.png') as ImageSource,
  fillDiamond: require('../../../../assets/images/games/item-shape-fill-diamond.png') as ImageSource,
  fillPentagon: require('../../../../assets/images/games/item-shape-fill-pentagon.png') as ImageSource,
  fillHexagon: require('../../../../assets/images/games/item-shape-fill-hexagon.png') as ImageSource,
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
  bus: art.bus,
  bed: art.bed,
  egg: art.egg,
  grapes: art.grapes,
  jam: art.jam,
  kite: art.kite,
  leaf: art.leaf,
  nest: art.nest,
  orange: art.orange,
  pear: art.pear,
  queen: art.queen,
  rain: art.rain,
  train: art.train,
  umbrella: art.umbrella,
  van: art.van,
  water: art.water,
  fox: art.fox,
  yoghurt: art.yoghurt,
  zebra: art.zebra,
  bear: art.bear,
  bird: art.bird,
  boat: art.boat,
  flower: art.flower,
  banana: art.banana,
  ice: art.ice,
  bike: art.bike,
  chair: art.chair,
  star: art.star,
  tree: art.tree,
  cake: art.cake,
  hen: art.hen,
  box: art.box,
  bee: art.bee,
  snake: art.snake,
};

function choiceN(level: number): number {
  return level === 1 ? 2 : level === 2 ? 3 : 4;
}

function takeChoices(answer: PickChoice, others: PickChoice[], level: number): PickChoice[] {
  const want = choiceN(level);
  const next = [answer];
  for (const choice of others) {
    if (next.length >= want) break;
    if (!next.some((row) => row.id === choice.id)) next.push(choice);
  }
  return next;
}

function pick(
  key: string,
  prompt: string,
  hint: string,
  answerId: string,
  choices: PickChoice[],
  success?: string,
  look: PickQuestion['look'] = 'pictures',
  extra: Partial<Pick<PickQuestion, 'hero' | 'heroes' | 'jigsaw' | 'showLabels' | 'speak' | 'cue' | 'word' | 'missingIndex' | 'heroLetter' | 'floatItem' | 'sequence'>> = {},
): PickQuestion {
  return { key, prompt, hint, answerId, choices, success, look, showLabels: look === 'pictures', ...extra };
}

function pack(
  slug: string,
  name: string,
  kind: GameContent['kind'],
  questionsFor: (level: number) => GameQuestion[],
  extra: Partial<Pick<GameContent, 'roundSize' | 'earnsStars'>> = {},
): GameContent {
  return {
    slug,
    name,
    kind,
    roundSize: extra.roundSize ?? 8,
    earnsStars: extra.earnsStars,
    stops: [1, 2, 3].map((level) => ({ index: 1, title: name, level, questions: questionsFor(level) })),
  };
}

const PHONICS: { id: string; letter: string; sound: string; word: string; end: string }[] = [
  { id: 'a', letter: 'A', sound: 'ah', word: 'apple', end: 'e' },
  { id: 'b', letter: 'B', sound: 'b', word: 'ball', end: 'l' },
  { id: 'c', letter: 'C', sound: 'c', word: 'cat', end: 't' },
  { id: 'd', letter: 'D', sound: 'd', word: 'dog', end: 'g' },
  { id: 'e', letter: 'E', sound: 'eh', word: 'egg', end: 'g' },
  { id: 'f', letter: 'F', sound: 'fff', word: 'fish', end: 'h' },
  { id: 'g', letter: 'G', sound: 'g', word: 'grapes', end: 's' },
  { id: 'h', letter: 'H', sound: 'h', word: 'hat', end: 't' },
  { id: 'i', letter: 'I', sound: 'eye', word: 'ice', end: 'e' },
  { id: 'j', letter: 'J', sound: 'j', word: 'jam', end: 'm' },
  { id: 'k', letter: 'K', sound: 'k', word: 'kite', end: 'e' },
  { id: 'l', letter: 'L', sound: 'lll', word: 'leaf', end: 'f' },
  { id: 'm', letter: 'M', sound: 'mmm', word: 'milk', end: 'k' },
  { id: 'n', letter: 'N', sound: 'nnn', word: 'nest', end: 't' },
  { id: 'o', letter: 'O', sound: 'o', word: 'orange', end: 'e' },
  { id: 'p', letter: 'P', sound: 'p', word: 'pear', end: 'r' },
  { id: 'q', letter: 'Q', sound: 'kw', word: 'queen', end: 'n' },
  { id: 'r', letter: 'R', sound: 'rrr', word: 'rain', end: 'n' },
  { id: 's', letter: 'S', sound: 'sss', word: 'sun', end: 'n' },
  { id: 't', letter: 'T', sound: 't', word: 'train', end: 'n' },
  { id: 'u', letter: 'U', sound: 'uh', word: 'umbrella', end: 'a' },
  { id: 'v', letter: 'V', sound: 'vvv', word: 'van', end: 'n' },
  { id: 'w', letter: 'W', sound: 'w', word: 'water', end: 'r' },
  { id: 'x', letter: 'X', sound: 'ks', word: 'fox', end: 'x' },
  { id: 'y', letter: 'Y', sound: 'y', word: 'yoghurt', end: 't' },
  { id: 'z', letter: 'Z', sound: 'zzz', word: 'zebra', end: 'a' },
];

const CLOSE_PAIRS: Record<string, string> = { b: 'p', p: 'b', d: 't', t: 'd', m: 'n', n: 'm', f: 'v', v: 'f' };

function letterSoundQuestions(level: number): PickQuestion[] {
  const starterIds = ['a', 'b', 'c', 'd', 'm', 's', 'p', 't'];
  const pool = level === 1 ? PHONICS.filter((row) => starterIds.includes(row.id)) : PHONICS;
  const playable = pool.filter((row) => WORD_ART[row.word]);
  const seeded = playable.map((answer) => {
    const want = level === 1 ? 2 : level === 2 ? 3 : 4;
    if (level === 3) {
      const end = answer.word[answer.word.length - 1] ?? answer.end;
      const pair = CLOSE_PAIRS[answer.id];
      const others = [
        ...(pair ? [{ id: pair, label: pair.toUpperCase() }] : []),
        ...PHONICS.filter((row) => row.id !== answer.id && row.id !== pair).map((row) => ({
          id: row.word[row.word.length - 1] ?? row.end,
          label: (row.word[row.word.length - 1] ?? row.end).toUpperCase(),
        })),
      ].filter((row, index, all) => row.id !== end && all.findIndex((item) => item.id === row.id) === index);
      const choices = [{ id: end, label: end.toUpperCase() }, ...others].slice(0, want);
      return pick(
        `sounds-l3-${answer.id}`,
        `Which letter ends the word ${answer.word}?`,
        'Listen for the last letter.',
        end,
        choices,
        `Yes! ${end.toUpperCase()}!`,
        'letters',
        { speak: `Which letter ends the word ${answer.word}?`, hero: WORD_ART[answer.word] },
      );
    }
    const answerChoice = { id: answer.word, label: answer.word, art: WORD_ART[answer.word] };
    const others = playable.filter((row) => row.id !== answer.id && row.word[0] !== answer.id).map((row) => ({ id: row.word, label: row.word, art: WORD_ART[row.word] }));
    return pick(
      `sounds-l${level}-${answer.id}`,
      answer.id === 'x' ? 'Which picture ends with X?' : `Which picture starts with ${answer.letter}?`,
      'Listen, then tap the glowing picture.',
      answer.word,
      takeChoices(answerChoice, others, level).slice(0, want),
      `Yes! ${answer.word}!`,
      'pictures',
      { heroLetter: answer.letter, showLabels: true },
    );
  });
  const extra = packWords()
    .filter((word) => wordImage(word) && !playable.some((row) => row.word === word))
    .flatMap((word) => {
      const letter = word[0];
      const row = pool.find((item) => item.id === letter);
      if (!row || level === 3) return [];
      const artSrc = wordImage(word);
      if (!artSrc) return [];
      const others = playable.filter((item) => item.word[0] !== letter).map((item) => ({ id: item.word, label: item.word, art: WORD_ART[item.word] }));
      return [pick(
        `sounds-l${level}-pack-${word}`,
        `Which picture starts with ${row.letter}?`,
        'Listen, then tap the glowing picture.',
        word,
        takeChoices({ id: word, label: word, art: artSrc }, others, level),
        `Yes! ${word}!`,
        'pictures',
        { heroLetter: row.letter, showLabels: true },
      )];
    });
  return [...seeded, ...extra];
}

const SHAPE_ART: Record<string, ImageSource> = {
  circle: art.fillCircle,
  square: art.fillSquare,
  triangle: art.fillTriangle,
  rectangle: art.fillRectangle,
  star: art.fillStar,
  heart: art.fillHeart,
  oval: art.fillOval,
  diamond: art.fillDiamond,
  pentagon: art.fillPentagon,
  hexagon: art.fillHexagon,
};

function shapeChoice(id: string): PickChoice {
  return { id, label: id[0]!.toUpperCase() + id.slice(1), art: SHAPE_ART[id] };
}

function shapeMatchQuestions(level: number): PickQuestion[] {
  if (level === 1) {
    const shapes = ['circle', 'square', 'triangle', 'rectangle', 'star', 'heart'];
    const rows: PickQuestion[] = [];
    for (let i = 0; i < shapes.length; i += 1) {
      const answer = shapes[i]!;
      const others = shapes.filter((id) => id !== answer);
      rows.push(
        pick(
          `shape-l1-${answer}`,
          `Tap the ${answer}.`,
          'Look at the sides and corners.',
          answer,
          takeChoices(shapeChoice(answer), others.map(shapeChoice), 1),
          `Yes! A ${answer}!`,
          'pictures',
          { speak: `Tap the ${answer}.`, showLabels: true },
        ),
      );
      const other = others[i % others.length]!;
      rows.push(
        pick(
          `shape-l1-${answer}-alt`,
          `Find the ${answer}.`,
          'Look at the shape, not the colour.',
          answer,
          takeChoices(shapeChoice(answer), [other, ...others.filter((id) => id !== other)].map(shapeChoice), 1),
          `Yes! A ${answer}!`,
          'pictures',
          { speak: `Find the ${answer}.`, showLabels: true },
        ),
      );
    }
    return rows;
  }
  if (level === 2) {
    const objects = [
      { id: 'clock', label: 'Clock', shape: 'circle', art: art.clock },
      { id: 'window', label: 'Window', shape: 'square', art: art.window },
      { id: 'pizza', label: 'Pizza', shape: 'triangle', art: art.pizza },
      { id: 'door', label: 'Door', shape: 'rectangle', art: art.door },
      { id: 'wheel', label: 'Wheel', shape: 'circle', art: art.wheel },
      { id: 'kite', label: 'Kite', shape: 'diamond', art: art.kite },
      { id: 'sun', label: 'Sun', shape: 'circle', art: art.sun },
      { id: 'ball', label: 'Ball', shape: 'circle', art: art.ball },
      { id: 'book', label: 'Book', shape: 'rectangle', art: art.book },
      { id: 'box', label: 'front of the box', shape: 'square', art: art.box },
      { id: 'egg', label: 'Egg', shape: 'oval', art: art.egg },
      { id: 'star', label: 'Star', shape: 'star', art: art.star },
    ];
    const shapeIds = ['circle', 'square', 'triangle', 'rectangle', 'diamond', 'oval', 'star', 'heart'];
    return objects.map((row) => {
      const others = shapeIds.filter((id) => id !== row.shape).map(shapeChoice);
      return pick(
        `shape-l2-${row.id}`,
        `What shape is the ${row.label.toLowerCase()}?`,
        'Look at the outline of the picture.',
        row.shape,
        takeChoices(shapeChoice(row.shape), others, 2),
        `Yes! A ${row.label.toLowerCase()} is a ${row.shape}!`,
        'pictures',
        { speak: `What shape is the ${row.label.toLowerCase()}?`, hero: row.art, showLabels: true },
      );
    });
  }
  const tricky = [
    { prompt: 'Tap the oval.', answer: 'oval', others: ['circle', 'rectangle', 'square'] },
    { prompt: 'Tap the circle.', answer: 'circle', others: ['oval', 'hexagon', 'square'] },
    { prompt: 'Tap the rectangle.', answer: 'rectangle', others: ['square', 'oval', 'diamond'] },
    { prompt: 'Tap the square.', answer: 'square', others: ['rectangle', 'diamond', 'pentagon'] },
    { prompt: 'Tap the diamond.', answer: 'diamond', others: ['square', 'rectangle', 'triangle'] },
    { prompt: 'Tap the pentagon.', answer: 'pentagon', others: ['hexagon', 'diamond', 'square'] },
    { prompt: 'Tap the hexagon.', answer: 'hexagon', others: ['pentagon', 'circle', 'square'] },
    { prompt: 'Tap the triangle.', answer: 'triangle', others: ['diamond', 'pentagon', 'star'] },
    { prompt: 'Which shape has two long sides and two short sides?', answer: 'rectangle', others: ['square', 'circle', 'oval'] },
    { prompt: 'Which shape looks like a stretched circle?', answer: 'oval', others: ['circle', 'square', 'hexagon'] },
    { prompt: 'Which shape has five sides?', answer: 'pentagon', others: ['hexagon', 'square', 'triangle'] },
    { prompt: 'Which shape has six sides?', answer: 'hexagon', others: ['pentagon', 'circle', 'rectangle'] },
  ];
  return tricky.map((row, n) =>
    pick(
      `shape-l3-${n}-${row.answer}`,
      row.prompt,
      'Count the sides, or look at the roundness.',
      row.answer,
      takeChoices(shapeChoice(row.answer), row.others.map(shapeChoice), 3),
      `Yes! A ${row.answer}!`,
      'pictures',
      { speak: row.prompt, showLabels: true },
    ),
  );
}

const MEMORY_THEMES: { name: string; faces: { pairId: string; label: string; art: ImageSource }[] }[] = [
  {
    name: 'Fruits',
    faces: [
      { pairId: 'apple', label: 'Apple', art: art.apple },
      { pairId: 'pear', label: 'Pear', art: art.pear },
      { pairId: 'banana', label: 'Banana', art: art.banana },
      { pairId: 'orange', label: 'Orange', art: art.orange },
      { pairId: 'grapes', label: 'Grapes', art: art.grapes },
      { pairId: 'berries', label: 'Berries', art: art.berries },
      { pairId: 'jam', label: 'Jam', art: art.jam },
      { pairId: 'tomato', label: 'Tomato', art: art.tomato },
    ],
  },
  {
    name: 'Animals',
    faces: [
      { pairId: 'cat', label: 'Cat', art: art.cat },
      { pairId: 'dog', label: 'Dog', art: art.dog },
      { pairId: 'fox', label: 'Fox', art: art.fox },
      { pairId: 'frog', label: 'Frog', art: art.frog },
      { pairId: 'duck', label: 'Duck', art: art.duck },
      { pairId: 'cow', label: 'Cow', art: art.cow },
      { pairId: 'bear', label: 'Bear', art: art.bear },
      { pairId: 'bird', label: 'Bird', art: art.bird },
      { pairId: 'hen', label: 'Hen', art: art.hen },
      { pairId: 'bunny', label: 'Bunny', art: art.bunny },
    ],
  },
  {
    name: 'Vehicles',
    faces: [
      { pairId: 'car', label: 'Car', art: art.car },
      { pairId: 'bus', label: 'Bus', art: art.bus },
      { pairId: 'train', label: 'Train', art: art.train },
      { pairId: 'bike', label: 'Bike', art: art.bike },
      { pairId: 'van', label: 'Van', art: art.van },
      { pairId: 'boat', label: 'Boat', art: art.boat },
      { pairId: 'truck', label: 'Truck', art: art.truck },
      { pairId: 'wheel', label: 'Wheel', art: art.wheel },
    ],
  },
  {
    name: 'Garden',
    faces: [
      { pairId: 'flower', label: 'Flower', art: art.flower },
      { pairId: 'leaf', label: 'Leaf', art: art.leaf },
      { pairId: 'sun', label: 'Sun', art: art.sun },
      { pairId: 'tree', label: 'Tree', art: art.tree },
      { pairId: 'nest', label: 'Nest', art: art.nest },
      { pairId: 'rain', label: 'Rain', art: art.rain },
      { pairId: 'bee', label: 'Bee', art: art.bee },
      { pairId: 'log', label: 'Log', art: art.log },
    ],
  },
  {
    name: 'Shapes',
    faces: [
      { pairId: 'circle', label: 'Circle', art: art.fillCircle },
      { pairId: 'square', label: 'Square', art: art.fillSquare },
      { pairId: 'triangle', label: 'Triangle', art: art.fillTriangle },
      { pairId: 'rectangle', label: 'Rectangle', art: art.fillRectangle },
      { pairId: 'star', label: 'Star', art: art.fillStar },
      { pairId: 'heart', label: 'Heart', art: art.fillHeart },
      { pairId: 'oval', label: 'Oval', art: art.fillOval },
      { pairId: 'diamond', label: 'Diamond', art: art.fillDiamond },
      { pairId: 'pentagon', label: 'Pentagon', art: art.fillPentagon },
      { pairId: 'hexagon', label: 'Hexagon', art: art.fillHexagon },
    ],
  },
];

function memoryThemes() {
  const extra = packMemoryThemes().map((theme) => ({
    name: theme.name,
    faces: theme.words.flatMap((word) => {
      const artSrc = wordImage(word);
      return artSrc ? [{ pairId: word, label: word, art: artSrc }] : [];
    }),
  })).filter((theme) => theme.faces.length >= 8);
  return [...MEMORY_THEMES, ...extra];
}

function memoryQuestions(level: number): PairsQuestion[] {
  const pairs = level === 1 ? 2 : level === 2 ? 6 : 8;
  const boards: PairsQuestion[] = [];
  for (const [themeIndex, theme] of memoryThemes().entries()) {
    const maxStart = Math.max(1, theme.faces.length - pairs + 1);
    const starts = level === 1 ? [0, 2, 4].filter((start) => start + pairs <= theme.faces.length) : [0, Math.min(2, maxStart - 1)];
    for (const start of starts) {
      const use = theme.faces.slice(start, start + pairs);
      if (use.length < pairs) continue;
      const cards = use.flatMap((face) => [
        { id: `${theme.name}-${face.pairId}-a`, pairId: face.pairId, label: face.label, art: face.art },
        { id: `${theme.name}-${face.pairId}-b`, pairId: face.pairId, label: face.label, art: face.art },
      ]);
      boards.push({
        key: `memory-l${level}-${themeIndex}-${start}`,
        prompt: 'Find the matching pictures.',
        hint: 'Turn one card, then look for its twin.',
        success: 'A match!',
        theme: theme.name,
        cards,
      });
    }
  }
  return boards;
}
function rhymeQuestions(level: number): PickQuestion[] {
  const rows: PickQuestion[] = [];
  for (const words of Object.values(liveRhymeFamilies())) {
    for (const cue of words) {
      for (const answer of words) {
        if (answer === cue) continue;
        const family = rhymeFamilyOf(cue);
        const distractors: string[] = [];
        if (level === 3) {
          for (const trap of picturedTraps(cue)) {
            if (trap !== answer && !distractors.includes(trap)) distractors.push(trap);
          }
        }
        for (const otherFamily of Object.values(liveRhymeFamilies())) {
          for (const word of otherFamily) {
            if (distractors.length >= 6) break;
            if (word === cue || word === answer) continue;
            if (!hasRealPicture(word)) continue;
            if (rhymeFamilyOf(word) === family) continue;
            if (level === 1 && word[0] === cue[0]) continue;
            if (!distractors.includes(word)) distractors.push(word);
          }
        }
        const want = choiceN(level);
        const choices = [{ id: answer, label: answer, art: wordImage(answer) }, ...distractors.slice(0, want - 1).map((id) => ({ id, label: id, art: wordImage(id) }))];
        if (choices.length < want) continue;
        rows.push(
          pick(
            `rhyme-l${level}-${cue}-${answer}`,
            `Which word rhymes with ${cue}?`,
            'Listen for the last letter.',
            answer,
            choices,
            `Yes! ${answer}!`,
            'pictures',
            { cue, speak: `Which word rhymes with ${cue}?`, showLabels: true, hero: wordImage(cue) },
          ),
        );
      }
    }
  }
  return rows;
}

const L1_LETTERS = ['C', 'O', 'S', 'V', 'W', 'X', 'Z', 'P', 'K', 'U'];
const L2_LETTERS = ['A', 'B', 'D', 'E', 'F', 'H', 'I', 'J', 'L', 'M', 'N', 'T', 'Y'];
const L3_LETTERS = ['G', 'Q', 'R', 'B', 'D', 'P', 'M', 'N'];
const DISTINCT_DISTRACTORS = ['a', 'e', 'h', 't', 'j', 'y', 'f', 'r', 'n', 'm'];
const CONFUSABLE: Record<string, string[]> = {
  g: ['q', 'p', 'b', 'd'],
  q: ['g', 'p', 'b', 'd'],
  r: ['n', 'b', 'p'],
  b: ['d', 'p', 'q', 'g'],
  d: ['b', 'p', 'q', 'g'],
  p: ['q', 'b', 'd', 'g'],
  m: ['n', 'w', 'h'],
  n: ['m', 'h', 'u'],
};

function bigSmallQuestions(level: number): PickQuestion[] {
  const letters = level === 1 ? L1_LETTERS : level === 2 ? L2_LETTERS : L3_LETTERS;
  const want = level === 1 ? 3 : level === 2 ? 3 : 4;
  return letters.map((letter) => {
    const little = letter.toLowerCase();
    const pool = level === 3 ? (CONFUSABLE[little] ?? DISTINCT_DISTRACTORS) : DISTINCT_DISTRACTORS;
    const others = pool.filter((id) => id !== little).map((id) => ({ id, label: id }));
    const choices = [{ id: little, label: little }, ...others].slice(0, want);
    return pick(
      `big-small-l${level}-${letter}`,
      `Find the little ${little} for big ${letter}.`,
      'Look at the letter shapes.',
      little,
      choices,
      `Big ${letter}, little ${little}!`,
      'letters',
      { speak: `Find the little ${little} for big ${letter}.`, heroLetter: letter },
    );
  });
}

const SPELL_WORDS = [
  'cat', 'dog', 'sun', 'hat', 'cup', 'bus', 'bed', 'pig', 'fox', 'cow', 'bug', 'hen', 'pot', 'pan', 'fan', 'van', 'box', 'jam', 'rug', 'mug', 'bat', 'rat',
  'frog', 'duck', 'fish', 'milk', 'ball', 'book', 'star', 'tree',
];
const CVC3 = SPELL_WORDS.filter((word) => word.length === 3);
const VOWELS = ['a', 'e', 'i', 'o', 'u'];

function vowelIndex(word: string): number {
  const index = word.split('').findIndex((letter) => VOWELS.includes(letter));
  return index >= 0 ? index : 1;
}

function titleWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function spellingQuestions(words: string[], level: number): PickQuestion[] {
  const extra = [...new Set([...packWords(), ...words.filter(hasRealPicture)])].filter((word) => word.length >= 3 && word.length <= 4 && /^[a-z]+$/.test(word));
  const seeded = level === 1 ? CVC3 : SPELL_WORDS;
  const list = [...seeded, ...extra.filter((word) => !seeded.includes(word) && (level !== 1 || word.length === 3))];
  return list.map((word) => {
    const missingIndex = level === 1 ? 0 : level === 2 ? word.length - 1 : vowelIndex(word);
    const missing = word[missingIndex] ?? word[0];
    const want = level === 1 ? 3 : level === 2 ? 3 : 4;
    const others =
      level === 3
        ? VOWELS.filter((letter) => letter !== missing)
        : ['b', 'd', 'm', 's', 't', 'p', 'n', 'g', 'k', 'r'].filter((letter) => letter !== missing);
    const choices = [{ id: missing, label: missing }, ...others.slice(0, want - 1).map((letter) => ({ id: letter, label: letter }))];
    const spelled = word.split('').join(' - ').toUpperCase();
    return pick(
      `spell-l${level}-${word}`,
      `${titleWord(word)}! What letter is missing in ${word}?`,
      'Look at the picture and the gold box.',
      missing,
      choices,
      `${spelled}, ${titleWord(word)}!`,
      'letters',
      { word, missingIndex, speak: `${titleWord(word)}! What letter is missing in ${word}?` },
    );
  });
}

const GUESS_ROWS: { answer: string; category: 'animal' | 'fruit' | 'vehicle' | 'home'; clues: [string, string, string] }[] = [
  { answer: 'cat', category: 'animal', clues: ['I say meow', 'I like milk', 'I have whiskers'] },
  { answer: 'dog', category: 'animal', clues: ['I bark and wag my tail', 'I say woof', 'I like bones'] },
  { answer: 'fish', category: 'animal', clues: ['I swim with fins', 'I breathe through gills', 'I live in a pond'] },
  { answer: 'duck', category: 'animal', clues: ['I say quack', 'I have a bill', 'I paddle in water'] },
  { answer: 'cow', category: 'animal', clues: ['I say moo', 'I give milk', 'I live on a farm'] },
  { answer: 'frog', category: 'animal', clues: ['I hop and say ribbit', 'I am green', 'I live near water'] },
  { answer: 'fox', category: 'animal', clues: ['I have a bushy tail', 'I am orange', 'I live in the woods'] },
  { answer: 'bear', category: 'animal', clues: ['I am furry and love honey', 'I have round ears', 'I sleep in winter'] },
  { answer: 'bird', category: 'animal', clues: ['I sing in trees', 'I can fly', 'I have a beak'] },
  { answer: 'apple', category: 'fruit', clues: ['I am a red fruit', 'I grow on trees', 'I crunch when you bite'] },
  { answer: 'pear', category: 'fruit', clues: ['I am a green fruit with a narrow top', 'I am sweet', 'I grow on trees'] },
  { answer: 'banana', category: 'fruit', clues: ['I am a yellow fruit', 'You peel me', 'I am long'] },
  { answer: 'orange', category: 'fruit', clues: ['I am an orange fruit', 'I come in juicy segments', 'You peel me'] },
  { answer: 'grapes', category: 'fruit', clues: ['I grow in bunches', 'I am small and round', 'I can be green or purple'] },
  { answer: 'car', category: 'vehicle', clues: ['I am red with four wheels', 'I drive on roads', 'I beep my horn'] },
  { answer: 'bus', category: 'vehicle', clues: ['I pick up children at bus stops', 'I have many seats', 'I am big'] },
  { answer: 'train', category: 'vehicle', clues: ['I ride on tracks', 'I have many cars', 'I say choo choo'] },
  { answer: 'boat', category: 'vehicle', clues: ['I float on water', 'I have a sail or motor', 'I carry people'] },
  { answer: 'bike', category: 'vehicle', clues: ['I have two wheels', 'You pedal me', 'You wear a helmet'] },
  { answer: 'van', category: 'vehicle', clues: ['I carry boxes', 'I have four wheels', 'I am blue'] },
  { answer: 'hat', category: 'home', clues: ['You wear me on your head', 'I keep off the sun', 'I sit on a hook'] },
  { answer: 'book', category: 'home', clues: ['You read my pages', 'I have a cover', 'I sit on a shelf'] },
  { answer: 'cup', category: 'home', clues: ['You drink from me', 'I have a handle', 'I sit on a table'] },
  { answer: 'bed', category: 'home', clues: ['You sleep on me', 'I have a pillow', 'I am in a bedroom'] },
  { answer: 'chair', category: 'home', clues: ['You sit on me', 'I have legs', 'I sit by a table'] },
  { answer: 'ball', category: 'home', clues: ['You can bounce me', 'I am round', 'You can throw me'] },
];

function guessQuestions(level: number): PickQuestion[] {
  const extra = packGuessRows().filter((row) => WORD_ART[row.answer] || wordImage(row.answer));
  const pool = [...GUESS_ROWS.filter((row) => WORD_ART[row.answer]), ...extra.filter((row) => !GUESS_ROWS.some((seed) => seed.answer === row.answer))];
  return pool.map((row) => {
    const clueCount = level === 1 ? 3 : level === 2 ? 2 : 1;
    const prompt = `${row.clues.slice(0, clueCount).join('. ')}. Who am I?`;
    const answer = { id: row.answer, label: row.answer, art: WORD_ART[row.answer] ?? wordImage(row.answer) };
    const same = pool.filter((item) => item.answer !== row.answer && item.category === row.category);
    const other = pool.filter((item) => item.answer !== row.answer && item.category !== row.category);
    const ordered = level === 3 ? [...same, ...other] : [...other, ...same];
    const others = ordered.map((item) => ({ id: item.answer, label: item.answer, art: WORD_ART[item.answer] ?? wordImage(item.answer) }));
    return pick(`guess-l${level}-${row.answer}`, prompt, 'Look at the glowing picture.', row.answer, takeChoices(answer, others, level), `Yes! ${row.answer}!`, 'pictures', {
      speak: prompt,
    });
  });
}

const FLOAT_ITEMS = [
  { id: 'duck', label: 'Rubber duck', art: art.duck, floats: true, why: 'Yes! Air inside helps the duck float!' },
  { id: 'leaf', label: 'Leaf', art: art.leaf, floats: true, why: 'Yes! A leaf is light so it floats!' },
  { id: 'boat', label: 'Wooden boat', art: art.boat, floats: true, why: 'Yes! Wood is light so it floats!' },
  { id: 'cork', label: 'Cork', art: art.cork, floats: true, why: 'Yes! Cork is light so it floats!' },
  { id: 'feather', label: 'Feather', art: art.feather, floats: true, why: 'Yes! A feather is light so it floats!' },
  { id: 'apple', label: 'Apple', art: art.apple, floats: true, why: 'Yes! An apple can float in water!' },
  { id: 'ball', label: 'Plastic ball', art: art.ball, floats: true, why: 'Yes! A ball has air inside so it floats!' },
  { id: 'sponge', label: 'Sponge', art: art.sponge, floats: true, why: 'Yes! This dry sponge holds air!' },
  { id: 'stick', label: 'Stick', art: art.stick, floats: true, why: 'Yes! Wood is light so it floats!' },
  { id: 'paper-boat', label: 'Paper boat', art: art.paperBoat, floats: true, why: 'Yes! A paper boat sits on the water!' },
  { id: 'rock', label: 'Rock', art: art.rock, floats: false, why: 'Yes! This rock is denser than water!' },
  { id: 'coin', label: 'Coin', art: art.coin, floats: false, why: 'Yes! This coin is denser than water!' },
  { id: 'key', label: 'Key', art: art.key, floats: false, why: 'Yes! A metal key sinks!' },
  { id: 'spoon', label: 'Metal spoon', art: art.spoon, floats: false, why: 'Yes! A metal spoon sinks!' },
  { id: 'brick', label: 'Brick', art: art.brick, floats: false, why: 'Yes! This brick is denser than water!' },
  { id: 'marble', label: 'Marble', art: art.marble, floats: false, why: 'Yes! Glass is denser than water!' },
  { id: 'hammer', label: 'Hammer', art: art.hammer, floats: false, why: 'Yes! The metal head pulls it down!' },
  { id: 'pebble', label: 'Pebble', art: art.pebble, floats: false, why: 'Yes! A pebble sinks in water!' },
];

function floatQuestions(level: number): PickQuestion[] {
  if (level === 1) {
    return FLOAT_ITEMS.map((item) =>
      pick(
        `float-l1-${item.id}`,
        `Will the ${item.label.toLowerCase()} float or sink?`,
        'Will it stay on top of the water?',
        item.floats ? 'float' : 'sink',
        [
          { id: 'float', label: 'Float' },
          { id: 'sink', label: 'Sink' },
        ],
        item.why,
        'pictures',
        { speak: `Will the ${item.label.toLowerCase()} float or sink?`, hero: item.art, floatItem: item, showLabels: true },
      ),
    );
  }
  const floaters = FLOAT_ITEMS.filter((item) => item.floats);
  const sinkers = FLOAT_ITEMS.filter((item) => !item.floats);
  if (level === 2) {
    return floaters.map((item, n) => {
      const others = [sinkers[n % sinkers.length]!, sinkers[(n + 3) % sinkers.length]!, sinkers[(n + 5) % sinkers.length]!];
      return pick(
        `float-l2-${item.id}`,
        'Which picture floats?',
        'Which will stay on top of the water?',
        item.id,
        takeChoices({ id: item.id, label: item.label, art: item.art }, others.map((row) => ({ id: row.id, label: row.label, art: row.art })), 2),
        item.why,
        'pictures',
        { speak: 'Which picture floats?', floatItem: item, showLabels: true },
      );
    });
  }
  const surprising = FLOAT_ITEMS.filter((item) => item.id === 'apple' || item.id === 'coin' || item.id === 'ball' || item.id === 'marble' || item.id === 'stick' || item.id === 'key' || item.id === 'sponge' || item.id === 'hammer' || item.id === 'leaf' || item.id === 'rock');
  return surprising.map((item, n) => {
    const pool = item.floats ? sinkers : floaters;
    const others = [pool[n % pool.length]!, pool[(n + 2) % pool.length]!, pool[(n + 4) % pool.length]!];
    const prompt = item.floats ? 'Which picture floats?' : 'Which picture sinks?';
    return pick(
      `float-l3-${item.id}`,
      prompt,
      'Some things surprise us. Look carefully.',
      item.id,
      takeChoices({ id: item.id, label: item.label, art: item.art }, others.map((row) => ({ id: row.id, label: row.label, art: row.art })), 3),
      item.why,
      'pictures',
      { speak: prompt, floatItem: item, showLabels: true },
    );
  });
}

const PATTERN_ITEMS = [
  { id: 'apple', label: 'Apple', art: art.apple },
  { id: 'banana', label: 'Banana', art: art.banana },
  { id: 'cat', label: 'Cat', art: art.cat },
  { id: 'dog', label: 'Dog', art: art.dog },
  { id: 'sun', label: 'Sun', art: art.sun },
  { id: 'hat', label: 'Hat', art: art.hat },
  { id: 'ball', label: 'Ball', art: art.ball },
  { id: 'cup', label: 'Cup', art: art.cup },
  { id: 'fish', label: 'Fish', art: art.fish },
  { id: 'duck', label: 'Duck', art: art.duck },
  { id: 'car', label: 'Car', art: art.car },
  { id: 'flower', label: 'Flower', art: art.flower },
  { id: 'leaf', label: 'Leaf', art: art.leaf },
  { id: 'book', label: 'Book', art: art.book },
  { id: 'pear', label: 'Pear', art: art.pear },
  { id: 'fox', label: 'Fox', art: art.fox },
  { id: 'bee', label: 'Bee', art: art.bee },
  { id: 'tree', label: 'Tree', art: art.tree },
];

function patternQuestion(
  key: string,
  shown: { id: string; label: string; art: ImageSource }[],
  answer: { id: string; label: string; art: ImageSource },
  extras: { id: string; label: string; art: ImageSource }[],
  level: number,
): PickQuestion {
  const names = shown.map((item) => item.label).join(', ');
  const prompt = `${names}... what comes next?`;
  return pick(
    key,
    prompt,
    'Look at the pattern, then the glowing question mark.',
    answer.id,
    takeChoices({ id: answer.id, label: answer.label, art: answer.art }, extras.filter((item) => item.id !== answer.id), level),
    `Yes! ${answer.label} comes next!`,
    'pictures',
    {
      speak: prompt,
      showLabels: true,
      heroes: shown.map((item) => item.art),
      sequence: [...shown.map((item) => ({ art: item.art, label: item.label })), null],
    },
  );
}

function nextQuestions(level: number): PickQuestion[] {
  const rows: PickQuestion[] = [];
  if (level === 1) {
    for (let i = 0; i < 12; i += 1) {
      const a = PATTERN_ITEMS[i]!;
      const b = PATTERN_ITEMS[(i + 5) % PATTERN_ITEMS.length]!;
      rows.push(patternQuestion(`next-l1-${a.id}-${b.id}`, [a, b, a, b], a, PATTERN_ITEMS, 1));
    }
    return rows;
  }
  if (level === 2) {
    for (let i = 0; i < 8; i += 1) {
      const a = PATTERN_ITEMS[i]!;
      const b = PATTERN_ITEMS[(i + 4) % PATTERN_ITEMS.length]!;
      rows.push(patternQuestion(`next-l2-aabb-${a.id}-${b.id}`, [a, a, b, b], a, PATTERN_ITEMS, 2));
    }
    for (let i = 0; i < 8; i += 1) {
      const a = PATTERN_ITEMS[i + 2]!;
      const b = PATTERN_ITEMS[(i + 7) % PATTERN_ITEMS.length]!;
      const c = PATTERN_ITEMS[(i + 11) % PATTERN_ITEMS.length]!;
      rows.push(patternQuestion(`next-l2-abc-${a.id}-${b.id}-${c.id}`, [a, b, c, a, b], c, PATTERN_ITEMS, 2));
    }
    return rows;
  }
  for (let i = 0; i < 6; i += 1) {
    const a = PATTERN_ITEMS[i]!;
    const b = PATTERN_ITEMS[(i + 3) % PATTERN_ITEMS.length]!;
    const c = PATTERN_ITEMS[(i + 8) % PATTERN_ITEMS.length]!;
    rows.push(patternQuestion(`next-l3-abbc-${a.id}-${b.id}-${c.id}`, [a, b, b, c, a, b], b, PATTERN_ITEMS, 3));
  }
  for (let i = 0; i < 6; i += 1) {
    const a = PATTERN_ITEMS[i + 6]!;
    const b = PATTERN_ITEMS[(i + 10) % PATTERN_ITEMS.length]!;
    rows.push(patternQuestion(`next-l3-aab-${a.id}-${b.id}`, [a, a, b, a, a], b, PATTERN_ITEMS, 3));
  }
  for (let n = 1; n <= 6; n += 1) {
    const prompt = `${n}, ${n + 1}, ${n + 2}... what comes next?`;
    const answer = String(n + 3);
    const others = [String(n + 4), String(n + 1), String(n + 5), String(n)].filter((id) => id !== answer).map((id) => ({ id, label: id }));
    rows.push(
      pick(`next-l3-grow-${n}`, prompt, 'The numbers grow by one.', answer, takeChoices({ id: answer, label: answer }, others, 3), `Yes! ${answer} comes next!`, 'maths', {
        speak: prompt,
        sequence: [
          { label: String(n) },
          { label: String(n + 1) },
          { label: String(n + 2) },
          null,
        ],
      }),
    );
  }
  return rows;
}

function scrambleChoices<T>(items: T[], salt: number): T[] {
  if (items.length < 2) return items;
  const k = (salt % (items.length - 1)) + 1;
  return [...items.slice(k), ...items.slice(0, k)];
}

function sizeQuestions(level: number): OrderQuestion[] {
  if (level === 1) {
    const themes = [
      { id: 'apple', label: 'apple', art: art.apple },
      { id: 'bear', label: 'bear', art: art.bear },
      { id: 'tree', label: 'tree', art: art.tree },
      { id: 'car', label: 'car', art: art.car },
      { id: 'ball', label: 'ball', art: art.ball },
      { id: 'duck', label: 'duck', art: art.duck },
      { id: 'flower', label: 'flower', art: art.flower },
      { id: 'star', label: 'star', art: art.star },
    ];
    const sizes = [
      [36, 56, 80],
      [32, 52, 76],
      [40, 60, 84],
    ];
    const rows: OrderQuestion[] = [];
    themes.forEach((theme, t) => {
      sizes.forEach((set, s) => {
        const choices = [
          { id: 's', label: `Small ${theme.label}`, art: theme.art, artSize: set[0] },
          { id: 'm', label: `Middle ${theme.label}`, art: theme.art, artSize: set[1] },
          { id: 'b', label: `Big ${theme.label}`, art: theme.art, artSize: set[2] },
        ];
        rows.push({
          key: `size-l1-${theme.id}-${s}`,
          prompt: `Line up the ${theme.label}s from smallest to biggest.`,
          hint: 'Start with the smallest picture.',
          success: 'Smallest to biggest!',
          speak: `Line up the ${theme.label}s from smallest to biggest.`,
          choices: scrambleChoices(choices, t + s + 1),
          order: ['s', 'm', 'b'],
        });
      });
    });
    return rows;
  }
  const triples: number[][] = [];
  for (let a = 1; a <= 8 && triples.length < 18; a += 1) {
    for (let b = a + 1; b <= 9 && triples.length < 18; b += 1) {
      for (let c = b + 1; c <= 10 && triples.length < 18; c += 1) {
        if ((a + b + c) % 2 === 0) triples.push([a, b, c]);
      }
    }
  }
  if (level === 2) {
    return triples.map((nums, n) => ({
      key: `size-l2-${nums.join('-')}`,
      prompt: 'Put the numbers from smallest to biggest.',
      hint: 'Start with the smallest number.',
      success: 'Smallest to biggest!',
      speak: 'Put the numbers from smallest to biggest.',
      choices: scrambleChoices(nums.map((value) => ({ id: String(value), label: String(value) })), n + 2),
      order: nums.map(String),
    }));
  }
  const quads: number[][] = [];
  for (let a = 1; a <= 14 && quads.length < 18; a += 2) {
    for (let b = a + 2; b <= 17 && quads.length < 18; b += 2) {
      for (let c = b + 2; c <= 19 && quads.length < 18; c += 2) {
        for (let d = c + 2; d <= 20 && quads.length < 18; d += 2) {
          quads.push([a, b, c, d]);
        }
      }
    }
  }
  return quads.map((nums, n) => {
    const reverse = n % 2 === 1;
    const ordered = reverse ? [...nums].reverse() : nums;
    const prompt = reverse ? 'Put the numbers from biggest to smallest.' : 'Put the numbers from smallest to biggest.';
    return {
      key: `size-l3-${nums.join('-')}-${reverse ? 'down' : 'up'}`,
      prompt,
      hint: reverse ? 'Start with the biggest number.' : 'Start with the smallest number.',
      success: reverse ? 'Biggest to smallest!' : 'Smallest to biggest!',
      speak: prompt,
      choices: scrambleChoices(nums.map((value) => ({ id: String(value), label: String(value) })), n + 3),
      order: ordered.map(String),
    };
  });
}

function mazeQuestions(level: number): MazeQuestion[] {
  return Array.from({ length: 16 }, (_, n) => mazeQuestion(level, n));
}

const WORD_PICTURE: Record<string, ImageSource> = {
  Apple: art.apple,
  Ball: art.ball,
  Cat: art.cat,
  Dog: art.dog,
  Egg: art.egg,
  Fish: art.fish,
  Grapes: art.grapes,
  Hat: art.hat,
  Ice: art.ice,
  Jam: art.jam,
  Kite: art.kite,
  Leaf: art.leaf,
  Milk: art.milk,
  Nest: art.nest,
  Orange: art.orange,
  Pear: art.pear,
  Queen: art.queen,
  Rain: art.rain,
  Sun: art.sun,
  Train: art.train,
  Umbrella: art.umbrella,
  Van: art.van,
  Water: art.water,
  Fox: art.fox,
  Yoghurt: art.yoghurt,
  Zebra: art.zebra,
};

function traceQuestions(level: number): TraceQuestion[] {
  const guide: TraceQuestion['guide'] = level === 1 ? 'full' : level === 2 ? 'light' : 'minimal';
  if (level === 1) {
    const warm = ['straight', 'curved'] as const;
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return [
      ...warm.map((id) => ({
        key: `trace-l1-${id}`,
        prompt: `Trace the ${id} line.`,
        hint: 'Start at the green dot and follow the path.',
        success: 'You traced it!',
        letter: id,
        path: PREWRITING[id][0],
        strokes: PREWRITING[id],
        guide,
        trace: true as const,
      })),
      ...letters.map((letter) => ({
        key: `trace-l1-${letter}`,
        prompt: letter === 'X' ? 'Trace the X in fox.' : `Trace the letter ${letter}. ${letter} is for ${PICTURE_WORDS[letter]}.`,
        hint: 'Start at the green dot and follow the path.',
        success: letter === 'X' ? 'Fox ends with X!' : `${letter} is for ${PICTURE_WORDS[letter]}!`,
        letter,
        path: letterStrokes(letter)[0],
        strokes: letterStrokes(letter),
        guide,
        word: PICTURE_WORDS[letter],
        picture: WORD_PICTURE[PICTURE_WORDS[letter]],
        trace: true as const,
      })),
    ];
  }
  if (level === 2) {
    return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => ({
      key: `trace-l2-${letter}`,
      prompt: `Trace the letter ${letter}.`,
      hint: 'Start at the green dot and follow the path.',
      success: letter === 'X' ? 'Fox ends with X!' : `${letter} is for ${PICTURE_WORDS[letter]}!`,
      letter,
      path: letterStrokes(letter)[0],
      strokes: letterStrokes(letter),
      guide,
      word: PICTURE_WORDS[letter],
      picture: WORD_PICTURE[PICTURE_WORDS[letter]],
      trace: true as const,
    }));
  }
  const lower = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const words = ['cat', 'dog', 'sun', 'hat', 'bus', 'cup'];
  return [
    ...lower.map((letter) => ({
      key: `trace-l3-${letter}`,
      prompt: `Trace the letter ${letter}.`,
      hint: 'Start at the green dot and follow the path.',
      success: `You traced ${letter}!`,
      letter,
      path: letterStrokes(letter)[0],
      strokes: letterStrokes(letter),
      guide,
      word: PICTURE_WORDS[letter.toUpperCase()],
      picture: WORD_PICTURE[PICTURE_WORDS[letter.toUpperCase()]],
      trace: true as const,
    })),
    ...words.map((word) => ({
      key: `trace-l3-${word}`,
      prompt: `Trace the word ${word}.`,
      hint: 'Trace each letter.',
      success: `Yes! ${word}!`,
      letter: word[0]!,
      letters: word.split(''),
      path: letterStrokes(word[0]!)[0],
      strokes: letterStrokes(word[0]!),
      guide,
      word,
      picture: WORD_ART[word],
      trace: true as const,
    })),
  ];
}

function placeStrokes(strokes: { x: number; y: number }[][], ox: number, oy: number, scale: number) {
  return strokes.map((stroke) =>
    stroke.map((point) => ({
      x: Math.min(0.95, Math.max(0.05, ox + (point.x - 0.5) * scale)),
      y: Math.min(0.95, Math.max(0.05, oy + (point.y - 0.5) * scale)),
    })),
  );
}

function shapeTraceQuestions(level: number): TraceQuestion[] {
  const guide: TraceQuestion['guide'] = level === 1 ? 'full' : level === 2 ? 'light' : 'minimal';
  if (level < 3) {
    const ids =
      level === 1
        ? ['straight', 'wavy', 'curvy', 'diagonal', 'zigzag', 'circle', 'square', 'triangle']
        : ['circle', 'square', 'triangle', 'rectangle', 'star', 'heart', 'diagonal', 'zigzag'];
    return ids.map((id) => {
      const strokes = SHAPES[id] ?? PREWRITING[id] ?? PREWRITING.straight;
      return {
        key: `trace-shape-l${level}-${id}`,
        prompt: SHAPES[id] ? `Trace the ${id}.` : `Follow the ${id} line.`,
        hint: 'Start at the green dot and follow the path.',
        success: 'You traced it!',
        letter: id,
        path: strokes[0],
        strokes,
        guide,
        trace: true as const,
      };
    });
  }
  const singles = ['star', 'heart', 'rectangle'];
  const combined: { id: string; prompt: string; strokes: { x: number; y: number }[][] }[] = [
    {
      id: 'circle-square',
      prompt: 'Trace the circle, then the square!',
      strokes: [...placeStrokes(SHAPES.circle, 0.3, 0.5, 0.55), ...placeStrokes(SHAPES.square, 0.7, 0.5, 0.55)],
    },
    {
      id: 'triangle-star',
      prompt: 'Trace the triangle, then the star!',
      strokes: [...placeStrokes(SHAPES.triangle, 0.3, 0.5, 0.55), ...placeStrokes(SHAPES.star, 0.7, 0.5, 0.55)],
    },
    {
      id: 'heart-circle',
      prompt: 'Trace the heart, then the circle!',
      strokes: [...placeStrokes(SHAPES.heart, 0.3, 0.5, 0.55), ...placeStrokes(SHAPES.circle, 0.7, 0.5, 0.55)],
    },
    {
      id: 'wavy-zigzag',
      prompt: 'Follow the wavy line, then the zigzag!',
      strokes: [...placeStrokes(PREWRITING.wavy, 0.5, 0.32, 0.7), ...placeStrokes(PREWRITING.zigzag, 0.5, 0.68, 0.7)],
    },
    {
      id: 'line-curve',
      prompt: 'Follow the straight line, then the curve!',
      strokes: [...placeStrokes(PREWRITING.straight, 0.5, 0.32, 0.7), ...placeStrokes(PREWRITING.curved, 0.5, 0.68, 0.7)],
    },
  ];
  return [
    ...singles.map((id) => {
      const strokes = SHAPES[id]!;
      return {
        key: `trace-shape-l3-${id}`,
        prompt: `Trace the ${id}.`,
        hint: 'Start at the green dot and follow the path.',
        success: 'You traced it!',
        letter: id,
        path: strokes[0],
        strokes,
        guide,
        trace: true as const,
      };
    }),
    ...combined.map((row) => ({
      key: `trace-shape-l3-${row.id}`,
      prompt: row.prompt,
      hint: 'Start at the green dot and follow the path.',
      success: 'You traced it!',
      letter: row.id,
      path: row.strokes[0]!,
      strokes: row.strokes,
      guide,
      trace: true as const,
    })),
  ];
}

function firstWordQuestions(level: number): PickQuestion[] {
  const words = [
    'cat', 'sun', 'cup', 'dog', 'hat', 'fish', 'apple', 'ball', 'duck', 'frog', 'book', 'car',
    'cow', 'fox', 'bear', 'bird', 'boat', 'bike', 'bus', 'bed', 'milk', 'pear', 'rain', 'train',
    ...packWords(),
  ].filter((word, index, all) => (WORD_ART[word] || wordImage(word)) && all.indexOf(word) === index);
  const pool = level === 1 ? words.filter(word => word.length === 3) : words;
  return pool.map((word) => {
    const answer = { id: word, label: word, art: WORD_ART[word] ?? wordImage(word) };
    const sameStart = words.filter((item) => item !== word && item[0] === word[0]);
    const rest = words.filter((item) => item !== word && item[0] !== word[0]);
    const others = (level === 3 ? [...sameStart, ...rest] : [...rest, ...sameStart]).map((item) => ({ id: item, label: item, art: WORD_ART[item] ?? wordImage(item) }));
    return pick(`first-words-l${level}-${word}`, `Tap the word ${word}.`, 'Look at the glowing picture.', word, takeChoices(answer, others, level), `Yes! ${word}!`, 'pictures', {
      showLabels: true,
      speak: `Tap the word ${word}.`,
    });
  });
}

function buildQuestions(words: string[], level: number): OrderQuestion[] {
  const packed = [...new Set([...packWords(), ...words.filter(hasRealPicture)])].filter((word) => /^[a-z]+$/.test(word));
  const cvc = ['cat', 'dog', 'sun', 'hat', 'cup', 'bus', 'bed', 'pig', 'fox', 'cow', 'bug', 'hen', ...packed.filter((word) => word.length === 3)];
  const four = ['frog', 'duck', 'fish', 'milk', 'ball', 'book', 'star', 'tree', 'bear', 'bird', 'boat', 'cake', ...packed.filter((word) => word.length === 4)];
  const list = [...new Set(level === 3 ? four : cvc)];
  const extra = ['a', 'e', 'm', 's', 't', 'p'];
  return list.map((word) => {
    const letters = word.split('');
    const tiles = letters.map((letter, index) => ({ id: `${letter}-${index}`, label: letter }));
    if (level >= 2) {
      const distractor = extra.find((letter) => !letters.includes(letter)) ?? 'z';
      tiles.push({ id: `${distractor}-x`, label: distractor });
    }
    const spelled = word.split('').join(' - ').toUpperCase();
    return {
      key: `build-l${level}-${word}`,
      prompt: `Build the word ${word.toUpperCase()}!`,
      hint: 'Tap the letters in order.',
      success: `${spelled}, ${word.charAt(0).toUpperCase()}${word.slice(1)}!`,
      choices: tiles,
      order: letters.map((letter, index) => `${letter}-${index}`),
      word,
      speak: `Build the word ${word.toUpperCase()}!`,
      hero: WORD_ART[word] ?? wordImage(word),
    };
  });
}

export function levelPoolContent(slug: string, lessonWords: string[] = [...STARTER_WORDS]): GameContent | null {
  switch (slug) {
    case 'letter-sounds':
      return pack(slug, 'Letter Sounds', 'pick_one', letterSoundQuestions);
    case 'shape-match':
      return pack(slug, 'Shape Match', 'pick_one', shapeMatchQuestions);
    case 'memory-garden':
      return pack(slug, 'Memory Garden', 'pairs', memoryQuestions, { roundSize: 1 });
    case 'first-words':
      return pack(slug, 'First Words', 'pick_one', firstWordQuestions);
    case 'rhyme-time':
      return pack(slug, 'Rhyme Time', 'pick_one', rhymeQuestions);
    case 'big-small-letters':
      return pack(slug, 'Big & Small Letters', 'pick_one', bigSmallQuestions);
    case 'build-a-word':
      return pack(slug, 'Build a Word', 'order', (level) => buildQuestions(lessonWords, level));
    case 'guess':
      return pack(slug, 'Guess', 'pick_one', guessQuestions);
    case 'spelling':
      return pack(slug, 'Spelling', 'pick_one', (level) => spellingQuestions(lessonWords ?? [], level));
    case 'smallest-to-biggest':
      return pack(slug, 'Smallest to Biggest', 'order', sizeQuestions);
    case 'pips-maze':
      return pack(slug, "Pip's Maze", 'maze', mazeQuestions);
    case 'float-or-sink':
      return pack(slug, 'Float or Sink', 'pick_one', floatQuestions);
    case 'what-comes-next':
      return pack(slug, 'What Comes Next', 'pick_one', nextQuestions);
    case 'trace':
      return pack(slug, 'Trace', 'trace', traceQuestions);
    case 'draw-with-pip':
      return pack(slug, 'Draw with Pip', 'trace', drawingQuestions, { roundSize: 3 });
    case 'trace-shapes':
      return pack(slug, 'Trace Shapes', 'trace', shapeTraceQuestions);
    case 'trace-numbers':
      return pack(slug, 'Trace Numbers', 'pick_one', (level) =>
        (level === 1 ? [1, 2, 3, 4] : level === 2 ? [4, 5, 6, 7] : [7, 8, 9, 10]).map((value) => ({
          key: `trace-num-l${level}-${value}`,
          prompt: `Trace the number ${value}.`,
          hint: 'Start at the green dot and follow the path.',
          choices: [{ id: String(value), label: String(value) }],
          answerId: String(value),
        })),
      );
    default:
      return null;
  }
}
