import type { ImageSource } from 'expo-image';

import type { GameContent, PickQuestion } from '@/features/games/lib/game-content';

export type PicnicTreat = 'apple' | 'pear' | 'berries' | 'carrot' | 'sandwich' | 'milk';

export type MathsScene =
  | { kind: 'bowls'; left: number; right: number }
  | { kind: 'stones'; left: number; right: number; apples?: boolean }
  | { kind: 'missing'; line: (number | null)[] }
  | { kind: 'hop'; start: number; hop: number; land: number; stones: number[] }
  | {
      kind: 'picnic';
      mode: 'count' | 'add' | 'take' | 'share';
      treat: PicnicTreat;
      count: number;
      a?: number;
      b?: number;
      eaten?: number;
      friends?: number;
    }
  | { kind: 'share'; total: number; friends: number; treat: PicnicTreat }
  | { kind: 'balance'; left: number; right: number }
  | {
      kind: 'shop';
      price: number;
      item?: string;
      art?: ImageSource;
      mode?: 'pay' | 'two' | 'change';
      items?: { item: string; price: number }[];
      have?: number;
      cost?: number;
    };

const SHOP_ITEMS = ['apple', 'pear', 'carrot', 'milk', 'ball', 'hat', 'flower', 'book', 'cup', 'car'] as const;
const SHARE_TREATS: PicnicTreat[] = ['apple', 'pear', 'berries', 'carrot'];

function choiceCount(level: number): number {
  return level === 1 ? 2 : level === 2 ? 3 : 4;
}

function numbers(answer: number, others: number[], level: number): { id: string; label: string }[] {
  const want = choiceCount(level);
  const pool = [answer];
  for (const n of others) {
    if (pool.length >= want) break;
    if (n > 0 && !pool.includes(n)) pool.push(n);
  }
  let extra = answer + 1;
  while (pool.length < want) {
    if (extra > 0 && !pool.includes(extra)) pool.push(extra);
    extra += 1;
  }
  return pool.map((n) => ({ id: String(n), label: String(n) }));
}

function q(
  key: string,
  prompt: string,
  hint: string,
  answer: string,
  choices: { id: string; label: string }[],
  scene: MathsScene,
  success?: string,
): PickQuestion {
  return { key, prompt, hint, answerId: answer, choices, scene, success, look: 'maths' };
}

function bowlRange(level: number): { min: number; max: number; diffs: number[]; asks: ('more' | 'fewer')[] } {
  if (level <= 1) return { min: 1, max: 6, diffs: [2, 3, 4], asks: ['more'] };
  if (level === 2) return { min: 2, max: 10, diffs: [2], asks: ['more', 'fewer'] };
  return { min: 4, max: 12, diffs: [1, 2], asks: ['more', 'fewer'] };
}

function bowlQuestions(level: number): PickQuestion[] {
  const { min, max, diffs, asks } = bowlRange(level);
  const rows: { left: number; right: number; ask: 'more' | 'fewer' }[] = [];
  for (const ask of asks) {
    for (const diff of diffs) {
      for (let small = min; small + diff <= max; small += 1) {
        const large = small + diff;
        if (large < min || small > max) continue;
        rows.push({ left: large, right: small, ask });
        rows.push({ left: small, right: large, ask });
      }
    }
  }
  return rows.map((row) => {
    const wantMore = row.ask === 'more';
    const answer = wantMore ? (row.left > row.right ? 'left' : 'right') : row.left < row.right ? 'left' : 'right';
    const word = row.ask === 'more' ? 'more' : 'fewer';
    return q(
      `bowls-l${level}-${word}-${row.left}v${row.right}`,
      `Which bowl has ${word} apples?`,
      'Count the apples in each bowl!',
      answer,
      [
        { id: 'left', label: 'This bowl' },
        { id: 'right', label: 'That bowl' },
      ],
      { kind: 'bowls', left: row.left, right: row.right },
      `Yes! ${word} apples!`,
    );
  });
}

function biggerQuestions(level: number): PickQuestion[] {
  const min = level === 1 ? 1 : level === 2 ? 1 : 10;
  const max = level === 1 ? 5 : level === 2 ? 10 : 20;
  const asks: ('bigger' | 'smaller')[] = level === 1 ? ['bigger'] : ['bigger', 'smaller'];
  const rows: PickQuestion[] = [];
  for (const ask of asks) {
    for (let left = min; left <= max; left += 1) {
      for (let right = min; right <= max; right += 1) {
        if (left === right) continue;
        const answer = ask === 'bigger' ? Math.max(left, right) : Math.min(left, right);
        rows.push(
          q(
            `bigger-l${level}-${ask}-${left}v${right}`,
            `Which number is ${ask}?`,
            'Look at both numbers. Tap the glowing stone.',
            String(answer),
            [
              { id: String(left), label: String(left) },
              { id: String(right), label: String(right) },
            ],
            { kind: 'stones', left, right, apples: level === 1 },
            `Yes! ${answer} is ${ask}!`,
          ),
        );
      }
    }
  }
  return rows;
}

function missingQuestions(level: number): PickQuestion[] {
  const rows: { line: (number | null)[]; answer: number }[] = [];
  if (level === 1) {
    for (let len = 3; len <= 5; len += 1) {
      for (let start = 1; start + len - 1 <= 6; start += 1) {
        const line: (number | null)[] = [];
        for (let i = 0; i < len; i += 1) line.push(start + i);
        const answer = start + len - 1;
        line[len - 1] = null;
        rows.push({ line, answer });
      }
    }
  } else if (level === 2) {
    for (let start = 1; start <= 9; start += 1) {
      for (const gap of [1, 2]) {
        const line: (number | null)[] = [start, start + 1, start + 2, start + 3];
        if (start + 3 > 12) continue;
        const answer = start + gap;
        line[gap] = null;
        rows.push({ line, answer });
      }
    }
  } else {
    for (let start = 10; start <= 17; start += 1) {
      const line: (number | null)[] = [start, start + 1, start + 2, start + 3];
      if (start + 3 > 20) continue;
      line[2] = null;
      rows.push({ line, answer: start + 2 });
    }
    for (let start = 2; start <= 14; start += 2) {
      const line: (number | null)[] = [start, start + 2, start + 4, start + 6];
      if (start + 6 > 20) continue;
      line[2] = null;
      rows.push({ line, answer: start + 4 });
    }
  }
  return rows.map((row, index) =>
    q(
      `missing-l${level}-${index}-${row.answer}`,
      'What number is missing?',
      'Look at the gap in the stones.',
      String(row.answer),
      numbers(row.answer, [row.answer - 1, row.answer + 1, row.answer + 2, row.answer - 2], level),
      { kind: 'missing', line: row.line },
      `Yes! ${row.answer}!`,
    ),
  );
}

const PICNIC_TREATS: PicnicTreat[] = ['apple', 'pear', 'berries', 'carrot', 'sandwich', 'milk'];
const TREAT_WORD: Record<PicnicTreat, string> = {
  apple: 'apples',
  pear: 'pears',
  berries: 'berries',
  carrot: 'carrots',
  sandwich: 'sandwiches',
  milk: 'cups of milk',
};

function meadowStones(start: number, land: number, min: number, max: number): number[] {
  const lo = Math.min(start, land);
  const hi = Math.max(start, land);
  let from = Math.max(min, lo - 2);
  let to = Math.min(max, from + 6);
  if (to < hi) {
    to = Math.min(max, hi + 1);
    from = Math.max(min, to - 6);
  }
  const stones: number[] = [];
  for (let n = from; n <= to; n += 1) stones.push(n);
  while (stones.length < 6 && stones[0] > min) stones.unshift(stones[0] - 1);
  while (stones.length < 6 && stones[stones.length - 1] < max) stones.push(stones[stones.length - 1] + 1);
  return stones.slice(0, 7);
}

function hopPrompt(start: number, hop: number): string {
  const steps = Math.abs(hop);
  const dir = hop > 0 ? 'forward' : 'back';
  const stepWord = steps === 1 ? '1' : String(steps);
  const unit = steps === 1 ? 'step' : 'steps';
  return `Pip starts at ${start}. Hop ${dir} ${stepWord} ${unit}. Where does Pip land?`;
}

function hopQuestions(level: number): PickQuestion[] {
  const min = 1;
  const max = level === 1 ? 9 : level === 2 ? 10 : 20;
  const hops = level === 1 ? [1] : level === 2 ? [1, 2, -1] : [2, 3, -2, -3];
  const rows: { start: number; hop: number; land: number }[] = [];
  for (const hop of hops) {
    for (let start = min; start <= max; start += 1) {
      const land = start + hop;
      if (land < min || land > max) continue;
      rows.push({ start, hop, land });
    }
  }
  return rows.map((row) =>
    q(
      `hop-l${level}-${row.start}-${row.hop > 0 ? 'f' : 'b'}${Math.abs(row.hop)}`,
      hopPrompt(row.start, row.hop),
      'Watch the hops. Tap the stone where Pip lands.',
      String(row.land),
      numbers(row.land, [row.start, row.land + 1, row.land - 1, row.land + 2, row.start + 1], level),
      { kind: 'hop', start: row.start, hop: row.hop, land: row.land, stones: meadowStones(row.start, row.land, min, Math.max(max, row.land, row.start)) },
      `Yes! ${row.land}!`,
    ),
  );
}

function picnicQuestions(level: number): PickQuestion[] {
  const rows: PickQuestion[] = [];
  if (level === 1) {
    for (const treat of PICNIC_TREATS) {
      for (let count = 2; count <= 6; count += 1) {
        rows.push(
          q(
            `picnic-l1-${treat}-${count}`,
            `How many ${TREAT_WORD[treat]} are there?`,
            'Count the treats on the blanket.',
            String(count),
            numbers(count, [count - 1, count + 1, count + 2, count - 2], level),
            { kind: 'picnic', mode: 'count', treat, count },
            `Yes! ${count}!`,
          ),
        );
      }
    }
    return rows;
  }
  if (level === 2) {
    for (const treat of PICNIC_TREATS) {
      for (let a = 1; a <= 6; a += 1) {
        for (let b = 1; b <= 6; b += 1) {
          const total = a + b;
          if (total > 10) continue;
          rows.push(
            q(
              `picnic-l2-${treat}-${a}+${b}`,
              `Pip brought ${a} ${TREAT_WORD[treat]} and Panda brought ${b}. How many altogether?`,
              'Count both plates.',
              String(total),
              numbers(total, [total - 1, total + 1, a, b, total + 2], level),
              { kind: 'picnic', mode: 'add', treat, count: total, a, b },
              `Yes! ${total}!`,
            ),
          );
        }
      }
    }
    return rows;
  }
  for (const treat of PICNIC_TREATS) {
    for (let total = 4; total <= 12; total += 1) {
      for (let eaten = 1; eaten < total; eaten += 1) {
        if (eaten > 4) continue;
        const left = total - eaten;
        rows.push(
          q(
            `picnic-l3-take-${treat}-${total}-${eaten}`,
            `There were ${total} ${TREAT_WORD[treat]}. Pip ate ${eaten}. How many are left?`,
            'See which treats are still on the blanket.',
            String(left),
            numbers(left, [left - 1, left + 1, total, eaten, left + 2], level),
            { kind: 'picnic', mode: 'take', treat, count: total, eaten },
            `Yes! ${left}!`,
          ),
        );
      }
    }
    for (const friends of [2, 3, 4]) {
      for (const each of [2, 3, 4]) {
        const total = friends * each;
        if (total > 12) continue;
        rows.push(
          q(
            `picnic-l3-share-${treat}-${total}-${friends}`,
            `Share ${total} ${TREAT_WORD[treat]} with ${friends} friends. How many does each friend get?`,
            'Share them equally.',
            String(each),
            numbers(each, [each - 1, each + 1, friends, total, each + 2], level),
            { kind: 'picnic', mode: 'share', treat, count: total, friends },
            `Yes! ${each}!`,
          ),
        );
      }
    }
  }
  return rows;
}

function shareQuestions(level: number): PickQuestion[] {
  const friends = level === 1 ? 2 : level === 2 ? 3 : 4;
  const totals = level === 1 ? [4, 6, 8, 10] : level === 2 ? [6, 9, 12, 15] : [8, 12, 16, 20];
  const rows: PickQuestion[] = [];
  for (const treat of SHARE_TREATS) {
    for (const total of totals) {
      const each = total / friends;
      rows.push(
        q(
          `share-l${level}-${treat}-${total}`,
          `${total} ${treat === 'berries' ? 'berries' : `${treat}s`} for ${friends} friends. How many does each friend get?`,
          'Share them equally into the friend bowls.',
          String(each),
          numbers(each, [each - 1, each + 1, friends, each + 2], level),
          { kind: 'share', total, friends, treat },
          `Yes! ${each} each!`,
        ),
      );
    }
  }
  return rows;
}

function balanceQuestions(level: number): PickQuestion[] {
  const max = level === 1 ? 5 : level === 2 ? 9 : 14;
  const rows: PickQuestion[] = [];
  for (let heavy = 2; heavy <= max; heavy += 1) {
    for (let light = 1; light < heavy; light += 1) {
      const need = heavy - light;
      for (const leftHeavy of [true, false]) {
        const left = leftHeavy ? heavy : light;
        const right = leftHeavy ? light : heavy;
        rows.push(
          q(
            `balance-l${level}-${left}v${right}`,
            'How many apples to make both sides equal?',
            'The scale tips to the heavier side. Count the gap.',
            String(need),
            numbers(need, [need - 1, need + 1, need + 2, need + 3], level),
            { kind: 'balance', left, right },
            'Yes! Both sides match!',
          ),
        );
      }
    }
  }
  return rows;
}

function shopQuestions(level: number): PickQuestion[] {
  const rows: PickQuestion[] = [];
  if (level === 1) {
    for (const item of SHOP_ITEMS) {
      for (let price = 1; price <= 5; price += 1) {
        rows.push(
          q(
            `shop-l1-${item}-${price}`,
            `The ${item} costs ${price} ${price === 1 ? 'star' : 'stars'}. How many stars do you pay?`,
            'Count the stars under the picture.',
            String(price),
            numbers(price, [price - 1, price + 1, price + 2, price - 2], level),
            { kind: 'shop', price, item, mode: 'pay' },
            `Yes! ${price}!`,
          ),
        );
      }
    }
    return rows;
  }
  if (level === 2) {
    for (let i = 0; i < SHOP_ITEMS.length; i += 1) {
      for (let j = i + 1; j < SHOP_ITEMS.length; j += 1) {
        for (let a = 1; a <= 5; a += 1) {
          for (let b = 1; b <= 5; b += 1) {
            const total = a + b;
            if (total > 10) continue;
            const left = SHOP_ITEMS[i];
            const right = SHOP_ITEMS[j];
            rows.push(
              q(
                `shop-l2-${left}-${a}-${right}-${b}`,
                `A ${left} and a ${right}. How many stars altogether?`,
                'Add the stars under both pictures.',
                String(total),
                numbers(total, [total - 1, total + 1, a, b, total + 2], level),
                { kind: 'shop', price: total, item: left, mode: 'two', items: [{ item: left, price: a }, { item: right, price: b }] },
                `Yes! ${total}!`,
              ),
            );
          }
        }
      }
    }
    return rows;
  }
  for (const item of SHOP_ITEMS) {
    for (let have = 4; have <= 12; have += 1) {
      for (let cost = 1; cost < have; cost += 1) {
        const left = have - cost;
        rows.push(
          q(
            `shop-l3-${item}-${have}-${cost}`,
            `You have ${have} stars. The ${item} costs ${cost}. How many stars are left?`,
            'Take away the cost from the stars you have.',
            String(left),
            numbers(left, [left - 1, left + 1, have, cost, left + 2], level),
            { kind: 'shop', price: left, item, mode: 'change', have, cost },
            `Yes! ${left} left!`,
          ),
        );
      }
    }
  }
  return rows;
}

function content(slug: string, name: string, questionsFor: (level: number) => PickQuestion[]): GameContent {
  return {
    slug,
    name,
    kind: 'pick_one',
    roundSize: 8,
    stops: [1, 2, 3].map((level) => ({
      index: 1,
      title: name,
      level,
      questions: questionsFor(level),
    })),
  };
}

const MATHS: Record<string, GameContent> = {
  'which-bowl-has-more': content('which-bowl-has-more', 'Which Bowl Has More?', bowlQuestions),
  'bigger-number': content('bigger-number', 'Bigger Number', biggerQuestions),
  'missing-number': content('missing-number', 'Missing Number', missingQuestions),
  'number-hop': content('number-hop', 'Number Hop', hopQuestions),
  'pips-picnic': content('pips-picnic', "Pip's Picnic", picnicQuestions),
  'fair-sharing': content('fair-sharing', 'Fair Sharing', shareQuestions),
  'balance-it': content('balance-it', 'Balance It', balanceQuestions),
  'pips-shop': content('pips-shop', "Pip's Shop", shopQuestions),
};

export function mathsGameContent(slug: string): GameContent | null {
  return MATHS[slug] ?? null;
}

export { SHOP_ITEMS };
