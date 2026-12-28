export const X = 'X';
export const O = 'O';
export const EMPTY = '';

const patternCache = new Map();

export function otherMark(mark) {
  return mark === X ? O : X;
}

export function rowsToBoard(rows) {
  return rows.join('').split('').map((cell) => cell === '.' ? EMPTY : cell);
}

export function boardToRows(board, size = 10) {
  return Array.from({ length: size }, (_, row) =>
    board.slice(row * size, row * size + size).map((cell) => cell || '.').join('')
  );
}

export function getLinePatterns(size = 10) {
  if (!Number.isInteger(size) || size < 2 || size % 2 !== 0) {
    throw new Error('Board size must be a positive even integer.');
  }
  if (patternCache.has(size)) return patternCache.get(size);

  const half = size / 2;
  const patterns = [];
  const line = [];
  const counts = { [X]: 0, [O]: 0 };

  function visit() {
    if (line.length === size) {
      patterns.push(line.slice());
      return;
    }
    for (const mark of [X, O]) {
      if (counts[mark] >= half) continue;
      const length = line.length;
      if (length >= 2 && line[length - 1] === mark && line[length - 2] === mark) continue;
      line.push(mark);
      counts[mark] += 1;
      visit();
      counts[mark] -= 1;
      line.pop();
    }
  }

  visit();
  patternCache.set(size, patterns);
  return patterns;
}

function assertBoard(board, size) {
  if (!Array.isArray(board) || board.length !== size * size) {
    throw new Error(`Board must contain ${size * size} cells.`);
  }
  if (board.some((cell) => cell !== EMPTY && cell !== X && cell !== O && cell !== '.')) {
    throw new Error('Board contains an invalid mark.');
  }
}

export function findConflicts(board, size = 10) {
  assertBoard(board, size);
  const normalized = board.map((cell) => cell === '.' ? EMPTY : cell);
  const half = size / 2;
  const conflicts = new Set();
  const rows = [];
  const columns = [];

  for (let row = 0; row < size; row += 1) {
    const indices = Array.from({ length: size }, (_, column) => row * size + column);
    rows.push({ indices, values: indices.map((index) => normalized[index]) });
  }
  for (let column = 0; column < size; column += 1) {
    const indices = Array.from({ length: size }, (_, row) => row * size + column);
    columns.push({ indices, values: indices.map((index) => normalized[index]) });
  }

  for (const line of [...rows, ...columns]) {
    for (const mark of [X, O]) {
      const marked = line.indices.filter((index) => normalized[index] === mark);
      if (marked.length > half) marked.forEach((index) => conflicts.add(index));
    }
    for (let start = 0; start <= size - 3; start += 1) {
      const first = line.values[start];
      if (first && first === line.values[start + 1] && first === line.values[start + 2]) {
        conflicts.add(line.indices[start]);
        conflicts.add(line.indices[start + 1]);
        conflicts.add(line.indices[start + 2]);
      }
    }
  }

  for (const lines of [rows, columns]) {
    const groups = new Map();
    for (const line of lines) {
      if (line.values.some((cell) => !cell)) continue;
      const key = line.values.join('');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(line);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      group.forEach((line) => line.indices.forEach((index) => conflicts.add(index)));
    }
  }

  return conflicts;
}

export function isSolved(board, size = 10) {
  return board.every((cell) => cell === X || cell === O) && findConflicts(board, size).size === 0;
}

function shuffled(items, random) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export function solvePuzzle(puzzle, size = 10, limit = 2, random = null) {
  assertBoard(puzzle, size);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('Solution limit must be positive.');

  const givens = puzzle.map((cell) => cell === '.' ? EMPTY : cell);
  const half = size / 2;
  const patterns = getLinePatterns(size);
  const candidatesByRow = Array.from({ length: size }, (_, row) => {
    const candidates = patterns.filter((pattern) =>
      pattern.every((mark, column) => !givens[row * size + column] || givens[row * size + column] === mark)
    );
    return random ? shuffled(candidates, random) : candidates;
  });
  const rows = Array(size).fill(null);
  const columnCounts = Array.from({ length: size }, () => ({ [X]: 0, [O]: 0 }));
  const solutions = [];

  function search(row) {
    if (solutions.length >= limit) return;
    if (row === size) {
      const columns = Array.from({ length: size }, (_, column) =>
        rows.map((line) => line[column]).join('')
      );
      const balanced = columnCounts.every((counts) => counts[X] === half && counts[O] === half);
      if (balanced && new Set(columns).size === size) {
        solutions.push(rows.flatMap((line) => line.slice()));
      }
      return;
    }

    const remainingAfter = size - row - 1;
    for (const pattern of candidatesByRow[row]) {
      if (rows.slice(0, row).includes(pattern)) continue;
      let valid = true;

      for (let column = 0; column < size; column += 1) {
        const mark = pattern[column];
        if (row >= 2 && rows[row - 1][column] === mark && rows[row - 2][column] === mark) {
          valid = false;
          break;
        }
        const nextCount = columnCounts[column][mark] + 1;
        if (nextCount > half || nextCount + remainingAfter < half) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      rows[row] = pattern;
      pattern.forEach((mark, column) => { columnCounts[column][mark] += 1; });
      search(row + 1);
      pattern.forEach((mark, column) => { columnCounts[column][mark] -= 1; });
      rows[row] = null;
      if (solutions.length >= limit) return;
    }
  }

  search(0);
  return solutions;
}
