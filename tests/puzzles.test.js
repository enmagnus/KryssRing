import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES } from '../src/puzzles.js';
import { isSolved, rowsToBoard, solvePuzzle } from '../src/engine.js';

test('the puzzle library covers all difficulty levels', () => {
  assert.ok(PUZZLES.length >= 9);
  assert.deepEqual(new Set(PUZZLES.map((puzzle) => puzzle.difficulty)), new Set(['Lätt', 'Medium', 'Svår']));
  assert.equal(new Set(PUZZLES.map((puzzle) => puzzle.id)).size, PUZZLES.length);
});

for (const puzzle of PUZZLES) {
  test(`${puzzle.id} has exactly one solution and valid fixed givens`, () => {
    const givens = rowsToBoard(puzzle.rows);
    const solution = rowsToBoard(puzzle.solution);
    assert.equal(givens.length, 100);
    assert.equal(solution.length, 100);
    assert.equal(givens.filter(Boolean).length, puzzle.givens);
    givens.forEach((cell, index) => {
      if (cell) assert.equal(solution[index], cell);
    });
    assert.equal(isSolved(solution), true);
    const solutions = solvePuzzle(givens, 10, 2);
    assert.equal(solutions.length, 1);
    assert.deepEqual(solutions[0], solution);
  });
}
