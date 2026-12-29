import test from 'node:test';
import assert from 'node:assert/strict';
import {
  K,
  H,
  ZERO,
  ONE,
  EMPTY,
  boardToRows,
  findConflicts,
  getLinePatterns,
  isSolved,
  rowsToBoard,
  solvePuzzle
} from '../src/engine.js';

const validRows = [
  'KH011',
  'H011K',
  '011KH',
  '11KH0',
  '1KH01'
];
const validFiveByFive = rowsToBoard(validRows);

test('line patterns have the required mark counts and no triples', () => {
  for (const [size, smallCount, oneCount] of [[5, 1, 2], [10, 2, 4]]) {
    const patterns = getLinePatterns(size);
    assert.ok(patterns.length > 0);
    for (const pattern of patterns) {
      assert.equal(pattern.filter((cell) => cell === K).length, smallCount);
      assert.equal(pattern.filter((cell) => cell === H).length, smallCount);
      assert.equal(pattern.filter((cell) => cell === ZERO).length, smallCount);
      assert.equal(pattern.filter((cell) => cell === ONE).length, oneCount);
      for (let index = 0; index <= size - 3; index += 1) {
        assert.equal(pattern[index] === pattern[index + 1] && pattern[index] === pattern[index + 2], false);
      }
    }
  }
});

test('board sizes must support the four-mark ratio', () => {
  assert.throws(() => getLinePatterns(4), /multiple of five/);
});

test('row conversion preserves marks and empty cells', () => {
  const rows = ['K.H0.', '.H0K1', '..K01', 'H...1', '01..K'];
  const board = rowsToBoard(rows);
  assert.equal(board.length, 25);
  assert.deepEqual(board.slice(0, 5), [K, EMPTY, H, ZERO, EMPTY]);
  assert.deepEqual(boardToRows(board, 5), rows);
});

test('a valid board may have a row equal to a column', () => {
  assert.equal(isSolved(validFiveByFive, 5), true);
  assert.equal(boardToRows(validFiveByFive, 5)[0], 'KH011');
  assert.equal(validFiveByFive.filter((_, index) => index % 5 === 0).join(''), 'KH011');
  assert.equal(findConflicts(validFiveByFive, 5).size, 0);
});

test('incomplete boards are not solved', () => {
  const board = validFiveByFive.slice();
  board[0] = EMPTY;
  assert.equal(isSolved(board, 5), false);
});

test('overfilled lines are highlighted', () => {
  const board = Array(100).fill(EMPTY);
  board[0] = K;
  board[1] = K;
  board[3] = K;
  const conflicts = findConflicts(board, 10);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(1));
  assert.ok(conflicts.has(3));
});

test('horizontal triples are highlighted', () => {
  const board = Array(100).fill(EMPTY);
  board.splice(0, 3, ONE, ONE, ONE);
  const conflicts = findConflicts(board, 10);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(1));
  assert.ok(conflicts.has(2));
});

test('vertical triples are highlighted', () => {
  const board = Array(100).fill(EMPTY);
  board[0] = ONE;
  board[10] = ONE;
  board[20] = ONE;
  const conflicts = findConflicts(board, 10);
  assert.ok(conflicts.has(0));
  assert.ok(conflicts.has(10));
  assert.ok(conflicts.has(20));
});

test('identical complete rows are rejected', () => {
  const board = Array(25).fill(EMPTY);
  board.splice(0, 5, ...rowsToBoard([validRows[0]]));
  board.splice(5, 5, ...rowsToBoard([validRows[0]]));
  const conflicts = findConflicts(board, 5);
  for (let index = 0; index < 10; index += 1) assert.ok(conflicts.has(index));
});

test('identical complete columns are rejected', () => {
  const board = Array(25).fill(EMPTY);
  validRows.forEach((row, rowIndex) => {
    board[rowIndex * 5] = row[0];
    board[rowIndex * 5 + 1] = row[0];
  });
  const conflicts = findConflicts(board, 5);
  for (const index of [0, 1, 5, 6, 10, 11, 15, 16, 20, 21]) assert.ok(conflicts.has(index));
});

test('solver finds valid solutions and respects the solution limit', () => {
  const solutions = solvePuzzle(Array(25).fill(EMPTY), 5, 2);
  assert.equal(solutions.length, 2);
  solutions.forEach((solution) => assert.equal(isSolved(solution, 5), true));
});

test('solver returns the only solution for a complete valid board', () => {
  const solutions = solvePuzzle(validFiveByFive, 5, 2);
  assert.equal(solutions.length, 1);
  assert.deepEqual(solutions[0], validFiveByFive);
});

test('solver rejects contradictory givens', () => {
  const board = Array(25).fill(EMPTY);
  board.splice(0, 5, K, K, H, ZERO, ONE);
  assert.deepEqual(solvePuzzle(board, 5, 2), []);
});
