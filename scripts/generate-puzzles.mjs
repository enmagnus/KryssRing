import { writeFile } from 'node:fs/promises';
import { K, H, ZERO, ONE, boardToRows, isSolved, solvePuzzle } from '../src/engine.js';

const SIZE = 10;

function createRandom(seed) {
  return function random() {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function shuffled(items, random) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function rotate(line, offset) {
  return line.map((_, index) => line[(index + offset) % line.length]);
}

function createBaseLine(random) {
  const marks = [K, K, H, H, ZERO, ZERO, ONE, ONE, ONE, ONE];
  while (true) {
    const line = shuffled(marks, random);
    const hasTriple = line.some((mark, index) =>
      mark === line[(index + 1) % SIZE] && mark === line[(index + 2) % SIZE]
    );
    const rotations = new Set(Array.from({ length: SIZE }, (_, offset) => rotate(line, offset).join('')));
    if (!hasTriple && rotations.size === SIZE) return line;
  }
}

function createSolution(random) {
  const base = createBaseLine(random);
  const direction = random() < 0.5 ? -1 : 1;
  const offset = Math.floor(random() * SIZE);
  let rows = Array.from({ length: SIZE }, (_, row) =>
    Array.from({ length: SIZE }, (_, column) =>
      base[(offset + direction * row + column + SIZE) % SIZE]
    )
  );
  const smallMarks = shuffled([K, H, ZERO], random);
  const replacements = new Map([[K, smallMarks[0]], [H, smallMarks[1]], [ZERO, smallMarks[2]], [ONE, ONE]]);
  rows = rows.map((row) => row.map((mark) => replacements.get(mark)));
  if (random() < 0.5) {
    rows = Array.from({ length: SIZE }, (_, column) => rows.map((row) => row[column]));
  }
  const solution = rows.flat();
  if (!isSolved(solution, SIZE)) throw new Error('Constructed board is invalid.');
  return solution;
}

function createPuzzle(solution, targetGivens, random) {
  const puzzle = solution.slice();
  let givens = puzzle.length;
  const indices = shuffled(Array.from({ length: puzzle.length }, (_, index) => index), random);

  for (const index of indices) {
    if (givens <= targetGivens) break;
    const previous = puzzle[index];
    puzzle[index] = '';
    const solutions = solvePuzzle(puzzle, SIZE, 2);
    if (solutions.length === 1) {
      givens -= 1;
    } else {
      puzzle[index] = previous;
    }
  }

  return { puzzle, givens };
}

const random = createRandom(20250308);
const levels = [
  { difficulty: 'Lätt', target: 40, count: 3 },
  { difficulty: 'Medium', target: 34, count: 3 },
  { difficulty: 'Svår', target: 28, count: 3 }
];
const puzzles = [];

for (const level of levels) {
  for (let number = 0; number < level.count; number += 1) {
    const started = Date.now();
    const solution = createSolution(random);
    const { puzzle, givens } = createPuzzle(solution, level.target, random);
    const id = `KR-${String(puzzles.length + 1).padStart(3, '0')}`;
    puzzles.push({
      id,
      difficulty: level.difficulty,
      givens,
      rows: boardToRows(puzzle),
      solution: boardToRows(solution)
    });
    console.log(`${id} ${level.difficulty}: ${givens} givens (${Date.now() - started} ms)`);
  }
}

const output = `export const PUZZLES = ${JSON.stringify(puzzles, null, 2)};\n`;
await writeFile(new URL('../src/puzzles.js', import.meta.url), output);
