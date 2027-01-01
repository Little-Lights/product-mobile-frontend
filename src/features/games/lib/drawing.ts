import type { TraceQuestion } from './game-content';
import { SHAPES, type Stroke } from './stroke-paths';

function outline(...vertices: [number, number][]): Stroke {
  return vertices.slice(1).flatMap(([x, y], i) => {
    const [a, b] = vertices[i];
    const steps = Math.ceil(Math.hypot(x - a, y - b) * 28);
    return Array.from({ length: steps + 1 }, (_, n) => ({
      x: a + (x - a) * n / steps, y: b + (y - b) * n / steps,
    }));
  });
}

function circle(x: number, y: number, r: number): Stroke {
  return Array.from({ length: 49 }, (_, n) => ({
    x: x + r * Math.sin(n * Math.PI / 24),
    y: y - r * Math.cos(n * Math.PI / 24),
  }));
}

// Open-ended decorating follows each outline. Nothing drawn leaves the board.
const designs: Record<number, Record<string, Stroke[]>> = {
  1: { ball: [circle(.5, .5, .32)], heart: SHAPES.heart, sticker: [outline([.2,.2],[.8,.2],[.8,.8],[.2,.8],[.2,.2])] },
  2: {
    balloon: [circle(.5, .36, .24), outline([.5,.6],[.45,.73],[.55,.86])],
    kite: [outline([.5,.1],[.8,.36],[.5,.66],[.2,.36],[.5,.1]), outline([.5,.66],[.62,.74],[.52,.9])],
    tree: [circle(.5,.34,.23), outline([.42,.57],[.42,.85],[.58,.85],[.58,.57])],
  },
  3: {
    house: [outline([.2,.44],[.2,.86],[.8,.86],[.8,.44],[.2,.44]), outline([.13,.44],[.5,.12],[.87,.44],[.13,.44]), outline([.42,.86],[.42,.61],[.58,.61],[.58,.86])],
    car: [outline([.12,.66],[.12,.44],[.28,.44],[.4,.24],[.64,.24],[.76,.44],[.88,.44],[.88,.66],[.12,.66]), circle(.3,.72,.09), circle(.7,.72,.09)],
    boat: [outline([.1,.64],[.9,.64],[.74,.84],[.26,.84],[.1,.64]), outline([.5,.64],[.5,.12],[.2,.54],[.5,.54]), outline([.56,.22],[.82,.54],[.56,.54],[.56,.22])],
  },
};

export function drawingQuestions(level: number): TraceQuestion[] {
  return Object.entries(designs[level]).map(([letter, strokes]) => ({
    key: `draw-${level}-${letter}`, trace: true, decorate: true, letter, strokes, path: strokes[0],
    prompt: `Trace the ${letter}.`, hint: 'Follow the green dot or tap the arrow.',
    success: `You drew a ${letter}!`, guide: level === 1 ? 'full' : level === 2 ? 'light' : 'minimal',
  }));
}
