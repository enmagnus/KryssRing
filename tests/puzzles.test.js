import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES } from '../src/puzzles.js';
import { K, H, ZERO, ONE, isSolved, rowsToBoard, solvePuzzle } from '../src/engine.js';

function assertBalanced(line) {
  assert.equal([...line].filter((cell) => cell === K).length, 2);
  assert.equal([...line].filter((cell) => cell === H).length, 2);
  assert.equal([...line].filter((cell) => cell === ZERO).length, 2);
  assert.equal([...line].filter((cell) => cell === ONE).length, 4);
}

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
    puzzle.solution.forEach(assertBalanced);
    for (let column = 0; column < 10; column += 1) {
      assertBalanced(puzzle.solution.map((row) => row[column]).join(''));
    }
    const solutions = solvePuzzle(givens, 10, 2);
    assert.equal(solutions.length, 1);
    assert.deepEqual(solutions[0], solution);
  });
}
