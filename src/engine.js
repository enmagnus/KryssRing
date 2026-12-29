export const K = 'K';
export const H = 'H';
export const ZERO = '0';
export const ONE = '1';
export const EMPTY = '';
export const MARKS = [K, H, ZERO, ONE];

const patternCache = new Map();

export function rowsToBoard(rows) {
  return rows.join('').split('').map((cell) => cell === '.' ? EMPTY : cell);
}

export function boardToRows(board, size = 10) {
  return Array.from({ length: size }, (_, row) =>
    board.slice(row * size, row * size + size).map((cell) => cell || '.').join('')
  );
}

export function getMarkCounts(size = 10) {
  if (!Number.isInteger(size) || size < 5 || size % 5 !== 0) {
    throw new Error('Board size must be a positive multiple of five.');
  }
  const count = size / 5;
  return { [K]: count, [H]: count, [ZERO]: count, [ONE]: count * 2 };
}

export function getLinePatterns(size = 10) {
  const target = getMarkCounts(size);
  if (patternCache.has(size)) return patternCache.get(size);

  const patterns = [];
  const line = [];
  const counts = Object.fromEntries(MARKS.map((mark) => [mark, 0]));

  function visit() {
    if (line.length === size) {
      patterns.push(line.slice());
      return;
    }
    for (const mark of MARKS) {
      if (counts[mark] >= target[mark]) continue;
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
  if (board.some((cell) => cell !== EMPTY && !MARKS.includes(cell) && cell !== '.')) {
    throw new Error('Board contains an invalid mark.');
  }
}

export function findConflicts(board, size = 10) {
  const target = getMarkCounts(size);
  assertBoard(board, size);
  const normalized = board.map((cell) => cell === '.' ? EMPTY : cell);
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
    for (const mark of MARKS) {
      const marked = line.indices.filter((index) => normalized[index] === mark);
      if (marked.length > target[mark]) marked.forEach((index) => conflicts.add(index));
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
  return board.every((cell) => MARKS.includes(cell)) && findConflicts(board, size).size === 0;
}

function shuffled(items, random) {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function bitCount(value) {
  let count = 0;
  while (value) {
    value &= value - 1;
    count += 1;
  }
  return count;
}

export function solvePuzzle(puzzle, size = 10, limit = 2, random = null) {
  getMarkCounts(size);
  assertBoard(puzzle, size);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('Solution limit must be positive.');

  const givens = puzzle.map((cell) => cell === '.' ? EMPTY : cell);
  const patterns = getLinePatterns(size);
  const markMasks = Array.from({ length: size }, () =>
    Object.fromEntries(MARKS.map((mark) => [mark, 0n]))
  );
  patterns.forEach((pattern, patternIndex) => {
    const bit = 1n << BigInt(patternIndex);
    pattern.forEach((mark, position) => { markMasks[position][mark] |= bit; });
  });
  const allPatterns = (1n << BigInt(patterns.length)) - 1n;
  const supportCaches = Array.from({ length: size }, () => new Map());
  const solutions = [];

  function getSupport(domain, position) {
    if (supportCaches[position].has(domain)) return supportCaches[position].get(domain);
    let support = 0;
    MARKS.forEach((mark, markIndex) => {
      if (domain & markMasks[position][mark]) support |= 1 << markIndex;
    });
    supportCaches[position].set(domain, support);
    return support;
  }

  function uniqueLines(values) {
    for (const orientation of ['row', 'column']) {
      const seen = new Set();
      for (let line = 0; line < size; line += 1) {
        const indices = Array.from({ length: size }, (_, position) =>
          orientation === 'row' ? line * size + position : position * size + line
        );
        if (indices.some((index) => values[index] === EMPTY)) continue;
        const key = indices.map((index) => values[index]).join('');
        if (seen.has(key)) return false;
        seen.add(key);
      }
    }
    return true;
  }

  function propagate(values, rowDomains, columnDomains) {
    let changed = true;
    while (changed) {
      if (rowDomains.some((domain) => !domain) || columnDomains.some((domain) => !domain)) return false;
      changed = false;
      for (let index = 0; index < values.length; index += 1) {
        if (values[index] !== EMPTY) continue;
        const row = Math.floor(index / size);
        const column = index % size;
        const possible = getSupport(rowDomains[row], column) & getSupport(columnDomains[column], row);
        if (!possible) return false;
        if ((possible & (possible - 1)) !== 0) continue;
        const mark = MARKS.find((_, markIndex) => possible & (1 << markIndex));
        values[index] = mark;
        rowDomains[row] &= markMasks[column][mark];
        columnDomains[column] &= markMasks[row][mark];
        changed = true;
      }
    }
    return uniqueLines(values);
  }

  function search(values, rowDomains, columnDomains) {
    if (solutions.length >= limit || !propagate(values, rowDomains, columnDomains)) return;
    let selectedIndex = -1;
    let selectedPossible = 0;
    let selectedCount = Infinity;

    for (let index = 0; index < values.length; index += 1) {
      if (values[index] !== EMPTY) continue;
      const row = Math.floor(index / size);
      const column = index % size;
      const possible = getSupport(rowDomains[row], column) & getSupport(columnDomains[column], row);
      const count = bitCount(possible);
      if (count < selectedCount) {
        selectedIndex = index;
        selectedPossible = possible;
        selectedCount = count;
      }
    }

    if (selectedIndex === -1) {
      solutions.push(values.slice());
      return;
    }

    const row = Math.floor(selectedIndex / size);
    const column = selectedIndex % size;
    const marks = MARKS.filter((_, markIndex) => selectedPossible & (1 << markIndex));
    for (const mark of random ? shuffled(marks, random) : marks) {
      const nextValues = values.slice();
      const nextRowDomains = rowDomains.slice();
      const nextColumnDomains = columnDomains.slice();
      nextValues[selectedIndex] = mark;
      nextRowDomains[row] &= markMasks[column][mark];
      nextColumnDomains[column] &= markMasks[row][mark];
      search(nextValues, nextRowDomains, nextColumnDomains);
      if (solutions.length >= limit) return;
    }
  }

  const values = givens.slice();
  const rowDomains = Array(size).fill(allPatterns);
  const columnDomains = Array(size).fill(allPatterns);
  givens.forEach((mark, index) => {
    if (!mark) return;
    const row = Math.floor(index / size);
    const column = index % size;
    rowDomains[row] &= markMasks[column][mark];
    columnDomains[column] &= markMasks[row][mark];
  });
  search(values, rowDomains, columnDomains);
  return solutions;
}
