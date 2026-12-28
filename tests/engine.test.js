import test from 'node:test';
import assert from 'node:assert/strict';
import {
  X,
  O,
  EMPTY,
  boardToRows,
  findConflicts,
  getLinePatterns,
  isSolved,
  rowsToBoard,
  solvePuzzle
} from '../src/engine.js';

const validFourByFour = rowsToBoard([
  'XXOO',
  'OXOX',
  'OOXX',
  'XOXO'
]);

test('line patterns are balanced and contain no triples', () => {
  const patterns = getLinePatterns(10);
  assert.ok(patterns.length > 0);
  for (const pattern of patterns) {
    assert.equal(pattern.filter((cell) => cell === X).length, 5);
    assert.equal(pattern.filter((cell) => cell === O).length, 5);
    for (let index = 0; index <= 7; index += 1) {
      assert.equal(pattern[index] === pattern[index + 1] && pattern[index] === pattern[index + 2], false);
    }
  }
});

test('row conversion preserves marks and empty cells', () => {
  const rows = ['X.O.', '.O.X', '..XO', 'OX..'];
  const board = rowsToBoard(rows);
  assert.equal(board.length, 16);
  assert.deepEqual(board.slice(0, 8), [X, EMPTY, O, EMPTY, EMPTY, O, EMPTY, X]);
  assert.deepEqual(boardToRows(board, 4), rows);
});

test('a valid board may have a row equal to a column', () => {
  assert.equal(isSolved(validFourByFour, 4), true);
  assert.equal(boardToRows(validFourByFour, 4)[0], 'XXOO');
  assert.equal(validFourByFour.filter((_, index) => index % 4 === 1).join(''), 'XXOO');
  assert.equal(findConflicts(validFourByFour, 4).size, 0);
});

test('overfilled lines and horizontal triples are highlighted', () => {
  const board = Array(16).fill(EMPTY);
  board.splice(0, 4, X, X, X, O);
  const conflicts = findConflicts(board, 4);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(1));
  assert.ok(conflicts.has(2));
});

test('vertical triples are highlighted', () => {
  const board = Array(16).fill(EMPTY);
  board[0] = O;
  board[4] = O;
  board[8] = O;
  const conflicts = findConflicts(board, 4);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(4));
  assert.ok(conflicts.has(8));
});

test('identical complete rows are rejected', () => {
  const board = Array(16).fill(EMPTY);
  board.splice(0, 4, X, X, O, O);
  board.splice(4, 4, X, X, O, O);
  const conflicts = findConflicts(board, 4);
  for (let index = 0; index < 8; index += 1) assert.ok(conflicts.has(index));
});

test('identical complete columns are rejected', () => {
  const board = Array(16).fill(EMPTY);
  [X, X, O, O].forEach((mark, row) => {
    board[row * 4] = mark;
    board[row * 4 + 1] = mark;
  });
  const conflicts = findConflicts(board, 4);
  for (const index of [0, 1, 4, 5, 8, 9, 12, 13]) assert.ok(conflicts.has(index));
});

test('solver finds a valid solution and respects the solution limit', () => {
  const solutions = solvePuzzle(Array(16).fill(EMPTY), 4, 2);
  assert.equal(solutions.length, 2);
  solutions.forEach((solution) => assert.equal(isSolved(solution, 4), true));
});

test('solver returns the only solution for a complete valid board', () => {
  const solutions = solvePuzzle(validFourByFour, 4, 2);
  assert.equal(solutions.length, 1);
  assert.deepEqual(solutions[0], validFourByFour);
});

test('solver rejects contradictory givens', () => {
  const board = Array(16).fill(EMPTY);
  board.splice(0, 4, X, X, X, O);
  assert.deepEqual(solvePuzzle(board, 4, 2), []);
});
