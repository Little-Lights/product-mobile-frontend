import type { ImageSource } from 'expo-image';

import type { GameContent, PickChoice, PickQuestion } from '@/features/games/lib/game-content';

/**
 * Picture World: 9 look-and-learn topics.
 * Learn mode only shows and names pictures. Play mode asks find / starts-with
 * questions inside the shared game frame.
 * Items without painted art stay hidden until a picture exists.
 */

export const PICTURE_WORLD_TOPIC = 'picture-world';

export const PICTURE_WORLD_SLUGS = [
  'fruits',
  'vegetables',
  'animals',
  'vehicles',
  'colours',
  'body-parts',
  'at-home',
  'letters-a-z',
  'numbers',
] as const;

export type PictureWorldSlug = (typeof PICTURE_WORLD_SLUGS)[number];

export type PictureItem = {
  id: string;
  name: string;
  speak: string;
  art?: ImageSource;
  color?: string;
  letter?: string;
  count?: number;
  examples?: { name: string; art?: ImageSource }[];
};

export type PictureTopic = {
  slug: PictureWorldSlug;
  name: string;
  items: PictureItem[];
};

const art = {
  apple: require('../../../../assets/images/games/item-apple.png') as ImageSource,
  banana: require('../../../../assets/images/games/item-banana.png') as ImageSource,
  orange: require('../../../../assets/images/games/item-orange.png') as ImageSource,
  pear: require('../../../../assets/images/games/item-pear.png') as ImageSource,
  grapes: require('../../../../assets/images/games/item-grapes.png') as ImageSource,
  carrot: require('../../../../assets/images/games/item-carrot.png') as ImageSource,
  tomato: require('../../../../assets/images/games/item-tomato.png') as ImageSource,
  potato: require('../../../../assets/images/games/item-potato.png') as ImageSource,
  peas: require('../../../../assets/images/games/item-peas.png') as ImageSource,
  corn: require('../../../../assets/images/games/item-corn.png') as ImageSource,
  cow: require('../../../../assets/images/games/item-cow.png') as ImageSource,
  cat: require('../../../../assets/images/games/item-cat.png') as ImageSource,
  dog: require('../../../../assets/images/games/item-dog.png') as ImageSource,
  bird: require('../../../../assets/images/games/item-bird.png') as ImageSource,
  fish: require('../../../../assets/images/games/item-fish.png') as ImageSource,
  bear: require('../../../../assets/images/games/item-bear.png') as ImageSource,
  car: require('../../../../assets/images/games/item-car.png') as ImageSource,
  bus: require('../../../../assets/images/games/item-bus.png') as ImageSource,
  bike: require('../../../../assets/images/games/item-bike.png') as ImageSource,
  train: require('../../../../assets/images/games/item-train.png') as ImageSource,
  boat: require('../../../../assets/images/games/item-boat.png') as ImageSource,
  colours: require('../../../../assets/images/games/item-colours.png') as ImageSource,
  hand: require('../../../../assets/images/games/item-hand.png') as ImageSource,
  eye: require('../../../../assets/images/games/item-eye.png') as ImageSource,
  nose: require('../../../../assets/images/games/item-nose.png') as ImageSource,
  ear: require('../../../../assets/images/games/item-ear.png') as ImageSource,
  mouth: require('../../../../assets/images/games/item-mouth.png') as ImageSource,
  foot: require('../../../../assets/images/games/item-foot.png') as ImageSource,
  chair: require('../../../../assets/images/games/item-chair.png') as ImageSource,
  bath: require('../../../../assets/images/games/item-bath.png') as ImageSource,
  soap: require('../../../../assets/images/games/item-soap.png') as ImageSource,
  book: require('../../../../assets/images/games/item-book.png') as ImageSource,
  shirt: require('../../../../assets/images/games/item-shirt.png') as ImageSource,
  bag: require('../../../../assets/images/games/item-bag.png') as ImageSource,
  shoes: require('../../../../assets/images/games/item-shoes.png') as ImageSource,
  letters: require('../../../../assets/images/games/item-letters.png') as ImageSource,
  numbers: require('../../../../assets/images/games/item-numbers.png') as ImageSource,
  flower: require('../../../../assets/images/games/item-flower.png') as ImageSource,
  brush: require('../../../../assets/images/games/item-brush.png') as ImageSource,
  egg: require('../../../../assets/images/games/item-egg.png') as ImageSource,
  kite: require('../../../../assets/images/games/item-kite.png') as ImageSource,
  leaf: require('../../../../assets/images/games/item-leaf.png') as ImageSource,
  milk: require('../../../../assets/images/games/item-milk.png') as ImageSource,
  nest: require('../../../../assets/images/games/item-nest.png') as ImageSource,
  umbrella: require('../../../../assets/images/games/item-umbrella.png') as ImageSource,
  van: require('../../../../assets/images/games/item-van.png') as ImageSource,
  water: require('../../../../assets/images/games/item-water.png') as ImageSource,
  fox: require('../../../../assets/images/games/item-fox.png') as ImageSource,
  yoghurt: require('../../../../assets/images/games/item-yoghurt.png') as ImageSource,
  zebra: require('../../../../assets/images/games/item-zebra.png') as ImageSource,
  jam: require('../../../../assets/images/games/item-jam.png') as ImageSource,
  ice: require('../../../../assets/images/games/item-ice.png') as ImageSource,
  queen: require('../../../../assets/images/games/item-queen.png') as ImageSource,
  rain: require('../../../../assets/images/games/item-rain.png') as ImageSource,
};

function item(id: string, name: string, extra: Partial<PictureItem> = {}): PictureItem {
  return { id, name, speak: extra.speak ?? name, ...extra };
}

function hasPicture(row: PictureItem): boolean {
  if (row.color) return true;
  if (row.count != null) return true;
  if (row.examples) return row.examples.some((example) => example.art != null);
  return row.art != null;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const LETTER_EXAMPLES: Record<string, { name: string; art?: ImageSource }[]> = {
  A: [{ name: 'Apple', art: art.apple }],
  B: [
    { name: 'Banana', art: art.banana },
    { name: 'Book', art: art.book },
    { name: 'Bag', art: art.bag },
  ],
  C: [
    { name: 'Car', art: art.car },
    { name: 'Cow', art: art.cow },
    { name: 'Chair', art: art.chair },
  ],
  D: [{ name: 'Dog', art: art.dog }],
  E: [{ name: 'Egg', art: art.egg }],
  F: [{ name: 'Flower', art: art.flower }],
  G: [{ name: 'Grapes', art: art.grapes }],
  H: [{ name: 'Hand', art: art.hand }],
  I: [{ name: 'Ice', art: art.ice }],
  J: [{ name: 'Jam', art: art.jam }],
  K: [{ name: 'Kite', art: art.kite }],
  L: [{ name: 'Leaf', art: art.leaf }],
  M: [{ name: 'Milk', art: art.milk }],
  N: [{ name: 'Nest', art: art.nest }],
  O: [{ name: 'Orange', art: art.orange }],
  P: [{ name: 'Pear', art: art.pear }],
  Q: [{ name: 'Queen', art: art.queen }],
  R: [{ name: 'Rain', art: art.rain }],
  S: [
    { name: 'Soap', art: art.soap },
    { name: 'Shoes', art: art.shoes },
    { name: 'Shirt', art: art.shirt },
  ],
  T: [{ name: 'Toothbrush', art: art.brush }],
  U: [{ name: 'Umbrella', art: art.umbrella }],
  V: [{ name: 'Van', art: art.van }],
  W: [{ name: 'Water', art: art.water }],
  X: [{ name: 'Fox', art: art.fox }],
  Y: [{ name: 'Yoghurt', art: art.yoghurt }],
  Z: [{ name: 'Zebra', art: art.zebra }],
};

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const RAW_TOPICS: PictureTopic[] = [
  {
    slug: 'fruits',
    name: 'Fruits',
    items: [
      item('apple', 'Apple', { art: art.apple, letter: 'A', speak: 'Apple. A is for apple.' }),
      item('banana', 'Banana', { art: art.banana, letter: 'B', speak: 'Banana. B is for banana.' }),
      item('orange', 'Orange', { art: art.orange, letter: 'O', speak: 'Orange. O is for orange.' }),
      item('pear', 'Pear', { art: art.pear, letter: 'P', speak: 'Pear. P is for pear.' }),
      item('grapes', 'Grapes', { art: art.grapes, letter: 'G', speak: 'Grapes. G is for grapes.' }),
    ],
  },
  {
    slug: 'vegetables',
    name: 'Vegetables',
    items: [
      item('carrot', 'Carrot', { art: art.carrot, letter: 'C', speak: 'Carrot. C is for carrot.' }),
      item('tomato', 'Tomato', { art: art.tomato, letter: 'T', speak: 'Tomato.' }),
      item('potato', 'Potato', { art: art.potato, letter: 'P', speak: 'Potato.' }),
      item('peas', 'Peas', { art: art.peas, letter: 'P', speak: 'Peas.' }),
      item('corn', 'Corn', { art: art.corn, letter: 'C', speak: 'Corn.' }),
    ],
  },
  {
    slug: 'animals',
    name: 'Animals',
    items: [
      item('cow', 'Cow', { art: art.cow, letter: 'C', speak: 'Cow. C is for cow.' }),
      item('cat', 'Cat', { art: art.cat, letter: 'C', speak: 'Cat.' }),
      item('dog', 'Dog', { art: art.dog, letter: 'D', speak: 'Dog.' }),
      item('bird', 'Bird', { art: art.bird, letter: 'B', speak: 'Bird.' }),
      item('fish', 'Fish', { art: art.fish, letter: 'F', speak: 'Fish.' }),
      item('bear', 'Bear', { art: art.bear, letter: 'B', speak: 'Bear.' }),
    ],
  },
  {
    slug: 'vehicles',
    name: 'Vehicles',
    items: [
      item('car', 'Car', { art: art.car, letter: 'C', speak: 'Car. C is for car.' }),
      item('bus', 'Bus', { art: art.bus, letter: 'B', speak: 'Bus.' }),
      item('bike', 'Bike', { art: art.bike, letter: 'B', speak: 'Bike.' }),
      item('train', 'Train', { art: art.train, letter: 'T', speak: 'Train.' }),
      item('boat', 'Boat', { art: art.boat, letter: 'B', speak: 'Boat.' }),
    ],
  },
  {
    slug: 'colours',
    name: 'Colours',
    items: [
      item('red', 'Red', { color: '#E24B3B', speak: 'Red.' }),
      item('yellow', 'Yellow', { color: '#F0C43A', speak: 'Yellow.' }),
      item('blue', 'Blue', { color: '#3B7DD8', speak: 'Blue.' }),
      item('green', 'Green', { color: '#3E8E5A', speak: 'Green.' }),
      item('orange-colour', 'Orange', { color: '#E9854A', speak: 'Orange.' }),
      item('purple', 'Purple', { color: '#7B5EA7', speak: 'Purple.' }),
    ],
  },
  {
    slug: 'body-parts',
    name: 'Body parts',
    items: [
      item('hand', 'Hand', { art: art.hand, letter: 'H', speak: 'Hand. H is for hand.' }),
      item('eye', 'Eye', { art: art.eye, speak: 'Eye.' }),
      item('nose', 'Nose', { art: art.nose, speak: 'Nose.' }),
      item('ear', 'Ear', { art: art.ear, speak: 'Ear.' }),
      item('mouth', 'Mouth', { art: art.mouth, speak: 'Mouth.' }),
      item('foot', 'Foot', { art: art.foot, speak: 'Foot.' }),
    ],
  },
  {
    slug: 'at-home',
    name: 'At home',
    items: [
      item('chair', 'Chair', { art: art.chair, letter: 'C', speak: 'Chair. C is for chair.' }),
      item('bath', 'Bath', { art: art.bath, letter: 'B', speak: 'Bath.' }),
      item('soap', 'Soap', { art: art.soap, letter: 'S', speak: 'Soap.' }),
      item('book', 'Book', { art: art.book, letter: 'B', speak: 'Book.' }),
      item('shirt', 'Shirt', { art: art.shirt, letter: 'S', speak: 'Shirt.' }),
      item('bag', 'Bag', { art: art.bag, letter: 'B', speak: 'Bag.' }),
    ],
  },
  {
    slug: 'letters-a-z',
    name: 'Letters A–Z',
    items: LETTERS.map((letter) => {
      const examples = (LETTER_EXAMPLES[letter] ?? []).filter((row) => row.art != null);
      const names = examples.map((row) => row.name).join(', ');
      return item(letter.toLowerCase(), letter, {
        letter,
        speak: names ? `${letter}. ${letter} is for ${names}.` : letter,
        examples,
        art: examples[0]?.art,
      });
    }),
  },
  {
    slug: 'numbers',
    name: 'Numbers',
    items: NUMBER_WORDS.map((word, index) => {
      const n = index + 1;
      return item(String(n), word, {
        count: n,
        art: art.apple,
        speak: `${word}. ${n}.`,
      });
    }),
  },
];

export const PICTURE_TOPICS: PictureTopic[] = RAW_TOPICS.map((topic) => ({
  ...topic,
  items: topic.items.filter(hasPicture),
}));

export const PICTURE_TOPIC_ART: Record<PictureWorldSlug, ImageSource> = {
  fruits: art.apple,
  vegetables: art.carrot,
  animals: art.cow,
  vehicles: art.car,
  colours: art.colours,
  'body-parts': art.hand,
  'at-home': art.chair,
  'letters-a-z': art.letters,
  numbers: art.numbers,
};

export function isPictureWorldSlug(slug: string | null | undefined): slug is PictureWorldSlug {
  return !!slug && (PICTURE_WORLD_SLUGS as readonly string[]).includes(slug);
}

export function pictureTopic(slug: string | null | undefined): PictureTopic | null {
  return PICTURE_TOPICS.find((topic) => topic.slug === slug) ?? null;
}

function choiceFromItem(row: PictureItem, showNumber = false): PickChoice {
  return { id: row.id, label: row.name, art: row.count != null ? undefined : row.art, color: row.color, count: row.count, showNumber };
}

function placeAnswer<T>(answer: T, others: T[], seed: number): T[] {
  const items = [...others];
  const at = Math.abs(seed) % (items.length + 1);
  items.splice(at, 0, answer);
  return items;
}

function otherItems(topic: PictureTopic, answerId: string, count: number): PictureItem[] {
  return topic.items.filter((row) => row.id !== answerId).slice(0, count);
}

function findQuestion(topic: PictureTopic, answer: PictureItem, n: number): PickQuestion {
  const others = otherItems(topic, answer.id, 2);
  const choices = placeAnswer(answer, others, n + 1);
  const showNumber = topic.slug === 'numbers' && n % 2 === 1;
  const prompt =
    topic.slug === 'numbers'
      ? showNumber
        ? `Find the number ${answer.count}.`
        : `Find the picture with ${answer.count} ${answer.count === 1 ? 'apple' : 'apples'}.`
      : topic.slug === 'letters-a-z'
        ? `Find the letter ${answer.letter}.`
        : `Find the ${answer.name.toLowerCase()}.`;
  return {
    key: `${topic.slug}-find-${answer.id}-${n}`,
    prompt,
    hint: 'Look at the glowing picture.',
    choices: choices.map((row) => choiceFromItem(row, showNumber)),
    answerId: answer.id,
    success: `Yes! ${answer.name}!`,
    look: 'pictures',
    speak: prompt,
  };
}

const STARTS_WITH_POOL: PictureItem[] = [
  item('banana', 'Banana', { art: art.banana, letter: 'B' }),
  item('bear', 'Bear', { art: art.bear, letter: 'B' }),
  item('book', 'Book', { art: art.book, letter: 'B' }),
  item('car', 'Car', { art: art.car, letter: 'C' }),
  item('cow', 'Cow', { art: art.cow, letter: 'C' }),
  item('apple', 'Apple', { art: art.apple, letter: 'A' }),
  item('chair', 'Chair', { art: art.chair, letter: 'C' }),
  item('hand', 'Hand', { art: art.hand, letter: 'H' }),
  item('soap', 'Soap', { art: art.soap, letter: 'S' }),
];

function startsWithQuestion(topic: PictureTopic, letter: string, n: number): PickQuestion | null {
  const pool = topic.slug === 'letters-a-z' ? STARTS_WITH_POOL : topic.items;
  const matches = pool.filter((row) => (row.letter ?? row.name[0] ?? '').toUpperCase() === letter);
  const answer = matches[n % Math.max(1, matches.length)];
  if (!answer) return null;
  const distractors = pool.filter((row) => (row.letter ?? row.name[0] ?? '').toUpperCase() !== letter).slice(0, 2);
  if (distractors.length < 2) return null;
  const choices = placeAnswer(answer, distractors, n + letter.charCodeAt(0));
  return {
    key: `${topic.slug}-starts-${letter}-${n}`,
    prompt: `Which picture starts with ${letter}?`,
    hint: 'Look at the glowing picture.',
    choices: choices.map((row) => choiceFromItem(row)),
    answerId: answer.id,
    success: `Yes! ${answer.name}!`,
    look: 'pictures',
    speak: `Which picture starts with ${letter}?`,
  };
}

function topicQuestions(topic: PictureTopic): PickQuestion[] {
  const finds = topic.items.map((row, index) => findQuestion(topic, row, index));
  const letters = [...new Set(topic.items.map((row) => (row.letter ?? row.name[0] ?? '').toUpperCase()).filter(Boolean))];
  const starts = letters
    .map((letter, index) => startsWithQuestion(topic, letter, index))
    .filter((question): question is PickQuestion => question != null);
  if (topic.slug === 'letters-a-z') return [...starts.slice(0, 6), ...finds.slice(0, 4)];
  return [...finds.slice(0, 6), ...starts.slice(0, 4)];
}

export function pictureWorldContent(slug: string): GameContent | null {
  const topic = pictureTopic(slug);
  if (!topic) return null;
  const questions = topicQuestions(topic);
  return {
    slug: topic.slug,
    name: topic.name,
    kind: 'pick_one',
    roundSize: 5,
    stops: [
      { index: 1, title: topic.name, level: 1, questions },
      { index: 1, title: topic.name, level: 2, questions },
      { index: 1, title: topic.name, level: 3, questions },
    ],
  };
}

/** Coming soon on the server, but playable on this phone with a local session. */
export function pictureWorldLocalPlay(slug: string, status: string | undefined): boolean {
  return isPictureWorldSlug(slug) && status === 'coming_soon';
}
