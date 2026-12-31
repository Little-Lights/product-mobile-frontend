import type {
  GameContent,
  GameQuestion,
  MazeCell,
  MazeQuestion,
  OrderQuestion,
  PairsQuestion,
  PickChoice,
  PickQuestion,
  ShapeQuestion,
  TalkQuestion,
  TraceQuestion,
} from '@/features/games/lib/game-content';

function isPickQuestion(question: GameQuestion): question is PickQuestion {
  return 'choices' in question && 'answerId' in question && !('order' in question);
}
function isOrderQuestion(question: GameQuestion): question is OrderQuestion {
  return 'order' in question;
}
function isTalkQuestion(question: GameQuestion): question is TalkQuestion {
  return 'talk' in question;
}
function isPairsQuestion(question: GameQuestion): question is PairsQuestion {
  return 'cards' in question && !('talk' in question);
}
function isTraceQuestion(question: GameQuestion): question is TraceQuestion {
  return 'trace' in question;
}
function isMazeQuestion(question: GameQuestion): question is MazeQuestion {
  return 'maze' in question;
}
function isShapeQuestion(question: GameQuestion): question is ShapeQuestion {
  return 'targets' in question;
}

function choiceKind(choice: PickChoice): string {
  if (choice.crop != null) return 'jigsaw';
  if (choice.count != null && choice.showNumber) return 'numeral';
  if (choice.count != null) return 'apples';
  if (choice.color) return 'color';
  if (choice.art) return 'picture';
  if (/^\d+$/.test(choice.id) || /^\d+$/.test(choice.label)) return 'digit';
  return 'letter';
}

function extraIsWrong(question: PickQuestion, extra: PickChoice, answer: PickChoice): boolean {
  if (choiceKind(extra) !== choiceKind(answer)) return false;
  if (answer.crop != null && extra.crop !== answer.crop) return false;
  if (question.prompt.toLowerCase().includes('bigger')) {
    const extraN = Number(extra.id);
    const answerN = Number(question.answerId);
    if (Number.isFinite(extraN) && Number.isFinite(answerN) && extraN >= answerN) return false;
  }
  return true;
}

function uniqueChoices(questions: GameQuestion[]): PickChoice[] {
  const seen = new Set<string>();
  const out: PickChoice[] = [];
  for (const question of questions) {
    if (!isPickQuestion(question)) continue;
    for (const choice of question.choices) {
      const key = `${choiceKind(choice)}:${choice.id}:${choice.crop ?? ''}:${choice.showNumber ? 1 : 0}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(choice);
    }
  }
  return out;
}

function scalePick(question: PickQuestion, level: number, pool: PickChoice[], alsoCorrect: Set<string>): PickQuestion {
  const want = level === 1 ? Math.min(2, question.choices.length) : level === 2 ? Math.min(3, Math.max(question.choices.length, 3)) : 4;
  const answer = question.choices.find((choice) => choice.id === question.answerId) ?? question.choices[0];
  const kept = [answer, ...question.choices.filter((choice) => choice.id !== answer.id)];
  const extras = pool.filter(
    (choice) =>
      !kept.some((row) => row.id === choice.id && choiceKind(row) === choiceKind(choice)) &&
      !alsoCorrect.has(choice.id) &&
      extraIsWrong(question, choice, answer),
  );
  const next = [...kept, ...extras].slice(0, Math.max(want, 2));
  if (!next.some((choice) => choice.id === answer.id)) next[0] = answer;
  return { ...question, key: `${question.key}-l${level}`, choices: next };
}

function scaleOrder(question: OrderQuestion, level: number): OrderQuestion {
  if (level === 1 && question.order.length > 3 && !question.key.startsWith('build-')) {
    const order = question.order.slice(0, 3);
    return {
      ...question,
      key: `${question.key}-l1`,
      order,
      choices: question.choices.filter((choice) => order.includes(choice.id)),
    };
  }
  return { ...question, key: `${question.key}-l${level}` };
}

function scalePairs(question: PairsQuestion, level: number): PairsQuestion {
  const pairIds = [...new Set(question.cards.map((card) => card.pairId))];
  const keep = level === 1 ? 2 : level === 2 ? 3 : Math.min(4, Math.max(3, pairIds.length));
  const ids = new Set(pairIds.slice(0, keep));
  return {
    ...question,
    key: `${question.key}-l${level}`,
    cards: question.cards.filter((card) => ids.has(card.pairId)),
  };
}

function scaleTalk(question: TalkQuestion, level: number): TalkQuestion {
  const count = level === 1 ? 4 : 6;
  return { ...question, key: `${question.key}-l${level}`, cards: question.cards.slice(0, count) };
}

function scaleTrace(question: TraceQuestion, level: number): TraceQuestion {
  return { ...question, key: `${question.key}-l${level}` };
}

function cellKey(cell: MazeCell): string {
  return `${cell.x},${cell.y}`;
}

function scaleMaze(question: MazeQuestion, level: number): MazeQuestion {
  const pathKeys = new Set(question.path.map(cellKey));
  const extras = question.open.filter((cell) => !pathKeys.has(cellKey(cell)));
  const keepExtras = level === 1 ? extras.slice(0, 1) : extras;
  return { ...question, key: `${question.key}-l${level}`, open: [...question.path, ...keepExtras] };
}

function scaleShape(question: ShapeQuestion, level: number): ShapeQuestion {
  const matches = question.targets.filter((target) => target.match);
  const others = question.targets.filter((target) => !target.match);
  const keepOthers = level === 1 ? others.slice(0, 1) : level === 2 ? others.slice(0, 2) : others;
  return { ...question, key: `${question.key}-l${level}`, targets: [...matches, ...keepOthers] };
}

function scaleQuestion(question: GameQuestion, level: number, pool: PickChoice[], answersByPrompt: Map<string, Set<string>>): GameQuestion {
  if (isPickQuestion(question)) return scalePick(question, level, pool, answersByPrompt.get(question.prompt) ?? new Set());
  if (isOrderQuestion(question)) return scaleOrder(question, level);
  if (isTalkQuestion(question)) return scaleTalk(question, level);
  if (isPairsQuestion(question)) return scalePairs(question, level);
  if (isTraceQuestion(question)) return scaleTrace(question, level);
  if (isMazeQuestion(question)) return scaleMaze(question, level);
  if (isShapeQuestion(question)) return scaleShape(question, level);
  return question;
}

/** Give every local game three levels: fewer choices on 1, more and harder on 3. */
export function ensureThreeLevels(content: GameContent): GameContent {
  const levels = new Set(content.stops.map((stop) => stop.level));
  if (levels.has(1) && levels.has(2) && levels.has(3)) {
    return content;
  }
  const levelOne = content.stops.filter((stop) => stop.level === 1);
  const source = levelOne.length > 0 ? levelOne : content.stops;
  const seen = new Set<string>();
  const base = source.flatMap((stop) => stop.questions).filter((question) => {
    if (seen.has(question.key)) return false;
    seen.add(question.key);
    return true;
  });
  const pool = uniqueChoices(base);
  const answersByPrompt = new Map<string, Set<string>>();
  for (const question of base) {
    if (!isPickQuestion(question)) continue;
    const set = answersByPrompt.get(question.prompt) ?? new Set<string>();
    set.add(question.answerId);
    answersByPrompt.set(question.prompt, set);
  }
  return {
    ...content,
    stops: [1, 2, 3].map((level) => ({
      index: 1,
      title: content.name,
      level,
      questions: base.map((question) => scaleQuestion(question, level, pool, answersByPrompt)),
    })),
  };
}
