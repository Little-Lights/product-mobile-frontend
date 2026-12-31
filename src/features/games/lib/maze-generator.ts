import type { MazeCell, MazeQuestion } from '@/features/games/lib/game-content';
import { mulberry32, shuffleWithRng } from '@/features/games/lib/session-round';

export type MazeWall = { x: number; y: number; n: boolean; e: boolean; s: boolean; w: boolean };

function keyOf(cell: MazeCell): string {
  return `${cell.x},${cell.y}`;
}

function neighbors(cell: MazeCell, size: number): MazeCell[] {
  return [
    { x: cell.x, y: cell.y - 1 },
    { x: cell.x + 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 },
    { x: cell.x - 1, y: cell.y },
  ].filter((next) => next.x >= 0 && next.y >= 0 && next.x < size && next.y < size);
}

function wallKey(a: MazeCell, b: MazeCell): string {
  return [keyOf(a), keyOf(b)].sort().join('|');
}

export function bfsPath(start: MazeCell, goal: MazeCell, openPass: (from: MazeCell, to: MazeCell) => boolean, size: number): MazeCell[] {
  const queue: MazeCell[] = [start];
  const prev = new Map<string, string | null>([[keyOf(start), null]]);
  while (queue.length > 0) {
    const here = queue.shift()!;
    if (here.x === goal.x && here.y === goal.y) break;
    for (const next of neighbors(here, size)) {
      if (prev.has(keyOf(next)) || !openPass(here, next)) continue;
      prev.set(keyOf(next), keyOf(here));
      queue.push(next);
    }
  }
  if (!prev.has(keyOf(goal))) return [];
  const path: MazeCell[] = [];
  let cursor: string | null = keyOf(goal);
  while (cursor) {
    const [x, y] = cursor.split(',').map(Number);
    path.push({ x, y });
    cursor = prev.get(cursor) ?? null;
  }
  return path.reverse();
}

export function generateMaze(size: number, seed: number): {
  walls: MazeWall[];
  start: MazeCell;
  goal: MazeCell;
  path: MazeCell[];
  open: MazeCell[];
} {
  const rng = mulberry32(seed || 1);
  const visited = new Set<string>();
  const openEdges = new Set<string>();
  const start = { x: 0, y: 0 };
  const stack: MazeCell[] = [start];
  visited.add(keyOf(start));

  while (stack.length > 0) {
    const here = stack[stack.length - 1]!;
    const options = shuffleWithRng(
      neighbors(here, size).filter((cell) => !visited.has(keyOf(cell))),
      rng,
    );
    const next = options[0];
    if (!next) {
      stack.pop();
      continue;
    }
    openEdges.add(wallKey(here, next));
    visited.add(keyOf(next));
    stack.push(next);
  }

  const canPass = (from: MazeCell, to: MazeCell) => openEdges.has(wallKey(from, to));
  const dist = new Map<string, number>([[keyOf(start), 0]]);
  const queue: MazeCell[] = [start];
  let farthest = start;
  while (queue.length > 0) {
    const here = queue.shift()!;
    const depth = dist.get(keyOf(here)) ?? 0;
    if (depth > (dist.get(keyOf(farthest)) ?? 0)) farthest = here;
    for (const next of neighbors(here, size)) {
      if (!canPass(here, next) || dist.has(keyOf(next))) continue;
      dist.set(keyOf(next), depth + 1);
      queue.push(next);
    }
  }

  let goal = farthest;
  let path = bfsPath(start, goal, canPass, size);
  if (path.length < size) {
    const ranked = [...dist.entries()].sort((a, b) => b[1] - a[1]);
    for (const [id] of ranked) {
      const [x, y] = id.split(',').map(Number);
      const candidate = { x, y };
      const nextPath = bfsPath(start, candidate, canPass, size);
      if (nextPath.length >= size) {
        goal = candidate;
        path = nextPath;
        break;
      }
    }
  }

  const walls: MazeWall[] = [];
  const open: MazeCell[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = { x, y };
      open.push(cell);
      walls.push({
        x,
        y,
        n: y === 0 || !canPass(cell, { x, y: y - 1 }),
        e: x === size - 1 || !canPass(cell, { x: x + 1, y }),
        s: y === size - 1 || !canPass(cell, { x, y: y + 1 }),
        w: x === 0 || !canPass(cell, { x: x - 1, y }),
      });
    }
  }

  return { walls, start, goal, path, open };
}

export function mazeQuestion(level: number, index: number): MazeQuestion {
  const size = level === 1 ? 5 : level === 2 ? 7 : 9;
  const maze = generateMaze(size, (level * 1009 + index * 9176 + 17) >>> 0);
  return {
    key: `maze-l${level}-${index}-${maze.goal.x}-${maze.goal.y}-${maze.path.length}`,
    prompt: 'Help Pip find Panda!',
    hint: 'Follow the glowing path.',
    success: 'You found Panda!',
    maze: true,
    cols: size,
    rows: size,
    start: maze.start,
    goal: maze.goal,
    open: maze.open,
    path: maze.path,
    walls: maze.walls,
  };
}

export function canWalk(question: MazeQuestion, from: MazeCell, to: MazeCell): boolean {
  if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) !== 1) return false;
  const wall = question.walls?.find((row) => row.x === from.x && row.y === from.y);
  if (!wall) {
    const open = new Set(question.open.map(keyOf));
    return open.has(keyOf(to));
  }
  if (to.y === from.y - 1) return !wall.n;
  if (to.x === from.x + 1) return !wall.e;
  if (to.y === from.y + 1) return !wall.s;
  if (to.x === from.x - 1) return !wall.w;
  return false;
}
