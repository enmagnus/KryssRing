import { writeFile } from 'node:fs/promises';
import { boardToRows, solvePuzzle } from '../src/engine.js';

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

function createPuzzle(solution, targetGivens, random) {
  const puzzle = solution.slice();
  let givens = puzzle.length;
  const indices = shuffled(Array.from({ length: puzzle.length }, (_, index) => index), random);

  for (const index of indices) {
    if (givens <= targetGivens) break;
    const previous = puzzle[index];
    puzzle[index] = '';
    const solutions = solvePuzzle(puzzle, 10, 2);
    if (solutions.length === 1) {
      givens -= 1;
    } else {
      puzzle[index] = previous;
    }
  }

  return { puzzle, givens };
}

const random = createRandom(20250308);
const empty = Array(100).fill('');
const levels = [
  { difficulty: 'Lätt', target: 40, count: 3 },
  { difficulty: 'Medium', target: 34, count: 3 },
  { difficulty: 'Svår', target: 28, count: 3 }
];
const puzzles = [];

for (const level of levels) {
  for (let number = 0; number < level.count; number += 1) {
    const started = Date.now();
    const solution = solvePuzzle(empty, 10, 1, random)[0];
    if (!solution) throw new Error('Could not generate a solved board.');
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
