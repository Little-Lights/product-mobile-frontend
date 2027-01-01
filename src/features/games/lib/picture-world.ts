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
  apple: require('../../../../assets/optimized/games/item-apple.webp') as ImageSource,
  banana: require('../../../../assets/optimized/games/item-banana.webp') as ImageSource,
  orange: require('../../../../assets/optimized/games/item-orange.webp') as ImageSource,
  pear: require('../../../../assets/optimized/games/item-pear.webp') as ImageSource,
  grapes: require('../../../../assets/optimized/games/item-grapes.webp') as ImageSource,
  carrot: require('../../../../assets/optimized/games/item-carrot.webp') as ImageSource,
  tomato: require('../../../../assets/optimized/games/item-tomato.webp') as ImageSource,
  potato: require('../../../../assets/optimized/games/item-potato.webp') as ImageSource,
  peas: require('../../../../assets/optimized/games/item-peas.webp') as ImageSource,
  corn: require('../../../../assets/optimized/games/item-corn.webp') as ImageSource,
  cow: require('../../../../assets/optimized/games/item-cow.webp') as ImageSource,
  cat: require('../../../../assets/optimized/games/item-cat.webp') as ImageSource,
  dog: require('../../../../assets/optimized/games/item-dog.webp') as ImageSource,
  bird: require('../../../../assets/optimized/games/item-bird.webp') as ImageSource,
  fish: require('../../../../assets/optimized/games/item-fish.webp') as ImageSource,
  bear: require('../../../../assets/optimized/games/item-bear.webp') as ImageSource,
  car: require('../../../../assets/optimized/games/item-car.webp') as ImageSource,
  bus: require('../../../../assets/optimized/games/item-bus.webp') as ImageSource,
  bike: require('../../../../assets/optimized/games/item-bike.webp') as ImageSource,
  train: require('../../../../assets/optimized/games/item-train.webp') as ImageSource,
  boat: require('../../../../assets/optimized/games/item-boat.webp') as ImageSource,
  colours: require('../../../../assets/optimized/games/item-colours.webp') as ImageSource,
  hand: require('../../../../assets/optimized/games/item-hand.webp') as ImageSource,
  eye: require('../../../../assets/optimized/games/item-eye.webp') as ImageSource,
  nose: require('../../../../assets/optimized/games/item-nose.webp') as ImageSource,
  ear: require('../../../../assets/optimized/games/item-ear.webp') as ImageSource,
  mouth: require('../../../../assets/optimized/games/item-mouth.webp') as ImageSource,
  foot: require('../../../../assets/optimized/games/item-foot.webp') as ImageSource,
  chair: require('../../../../assets/optimized/games/item-chair.webp') as ImageSource,
  bath: require('../../../../assets/optimized/games/item-bath.webp') as ImageSource,
  soap: require('../../../../assets/optimized/games/item-soap.webp') as ImageSource,
  book: require('../../../../assets/optimized/games/item-book.webp') as ImageSource,
  shirt: require('../../../../assets/optimized/games/item-shirt.webp') as ImageSource,
  bag: require('../../../../assets/optimized/games/item-bag.webp') as ImageSource,
  shoes: require('../../../../assets/optimized/games/item-shoes.webp') as ImageSource,
  letters: require('../../../../assets/optimized/games/item-letters.webp') as ImageSource,
  numbers: require('../../../../assets/optimized/games/item-numbers.webp') as ImageSource,
  flower: require('../../../../assets/optimized/games/item-flower.webp') as ImageSource,
  brush: require('../../../../assets/optimized/games/item-brush.webp') as ImageSource,
  egg: require('../../../../assets/optimized/games/item-egg.webp') as ImageSource,
  kite: require('../../../../assets/optimized/games/item-kite.webp') as ImageSource,
  leaf: require('../../../../assets/optimized/games/item-leaf.webp') as ImageSource,
  milk: require('../../../../assets/optimized/games/item-milk.webp') as ImageSource,
  nest: require('../../../../assets/optimized/games/item-nest.webp') as ImageSource,
  umbrella: require('../../../../assets/optimized/games/item-umbrella.webp') as ImageSource,
  van: require('../../../../assets/optimized/games/item-van.webp') as ImageSource,
  water: require('../../../../assets/optimized/games/item-water.webp') as ImageSource,
  fox: require('../../../../assets/optimized/games/item-fox.webp') as ImageSource,
  yoghurt: require('../../../../assets/optimized/games/item-yoghurt.webp') as ImageSource,
  zebra: require('../../../../assets/optimized/games/item-zebra.webp') as ImageSource,
  jam: require('../../../../assets/optimized/games/item-jam.webp') as ImageSource,
  ice: require('../../../../assets/optimized/games/item-ice.webp') as ImageSource,
  queen: require('../../../../assets/optimized/games/item-queen.webp') as ImageSource,
  rain: require('../../../../assets/optimized/games/item-rain.webp') as ImageSource,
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
        speak: letter === 'X' ? 'X. Fox ends with X.' : names ? `${letter}. ${letter} is for ${names}.` : letter,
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

// Begin with picture matching, then identify by name, then work from a clue.
function topicQuestions(topic: PictureTopic, level: number): PickQuestion[] {
  const numbers = topic.slug === 'numbers';
  const letters = topic.slug === 'letters-a-z';
  const pool = numbers && level === 1 ? topic.items.slice(0, 5) : topic.items;
  return pool.map((answer, index) => {
    const rest = [...pool.slice(index + 1), ...pool.slice(0, index)];
    const name = answer.name.toLowerCase();
    const initial = name[0].toUpperCase();
    let prompt = topic.slug === 'colours' ? `Tap the ${name} circle.` : `Find the ${name}.`;
    let other = rest[(index + 1) % rest.length];
    if (numbers) {
      const count = answer.count!;
      prompt = level === 3 ? `Which group has one more than ${count - 1}?` : `Find ${count} ${count === 1 ? 'apple' : 'apples'}.`;
      if (level === 3) other = pool[count === 1 ? 1 : index - 1];
    } else if (letters) {
      prompt = level === 3
        ? answer.letter === 'X' ? 'Which letter ends fox?' : `Which letter starts ${answer.examples![0].name.toLowerCase()}?`
        : `Find the letter ${answer.letter}.`;
    } else if (level === 3) {
      prompt = topic.slug === 'colours' ? `Which colour starts with ${initial}?` : `Which picture starts with ${initial}?`;
      other = rest.find(item => item.name[0].toUpperCase() !== initial)!;
    }
    const choices = [answer, other].map(row => ({
      ...choiceFromItem(row, numbers && level === 1),
      ...(letters && level === 3 ? { art: undefined } : {}),
    }));
    return {
      key: `${topic.slug}-l${level}-${answer.id}`,
      prompt, speak: prompt, choices, answerId: answer.id,
      look: 'pictures', showLabels: letters || level === 1,
      hero: level === 1 && !numbers ? answer.art : undefined,
      heroColor: level === 1 ? answer.color : undefined,
      hint: 'Tap the picture with a gold edge.',
      success: letters ? answer.speak : `Yes! ${answer.name}!`,
    };
  });
}

export function pictureWorldContent(slug: string): GameContent | null {
  const topic = pictureTopic(slug);
  if (!topic) return null;
  return {
    slug: topic.slug,
    name: topic.name,
    kind: 'pick_one',
    roundSize: 5,
    stops: [1, 2, 3].map(level => ({
      index: 1, title: topic.name, level, questions: topicQuestions(topic, level),
    })),
  };
}

/** Coming soon on the server, but playable on this phone with a local session. */
export function pictureWorldLocalPlay(slug: string, status: string | undefined): boolean {
  return isPictureWorldSlug(slug) && status === 'coming_soon';
}
