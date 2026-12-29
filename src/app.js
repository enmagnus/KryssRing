import { EMPTY, X, O, findConflicts, isSolved, rowsToBoard } from './engine.js';
import { PUZZLES } from './puzzles.js';

const SIZE = 10;
const STORAGE_KEY = 'kryss-ring-save-v1';
const elements = {
  board: document.querySelector('#board'),
  puzzleMeta: document.querySelector('#puzzle-meta'),
  statusCard: document.querySelector('#status-card'),
  statusSymbol: document.querySelector('#status-symbol'),
  statusTitle: document.querySelector('#status-title'),
  statusMessage: document.querySelector('#status-message'),
  progressLabel: document.querySelector('#progress-label'),
  progressTrack: document.querySelector('#progress-track'),
  progressBar: document.querySelector('#progress-bar'),
  undo: document.querySelector('#undo-button'),
  erase: document.querySelector('#erase-button'),
  hint: document.querySelector('#hint-button'),
  check: document.querySelector('#check-button'),
  newPuzzle: document.querySelector('#new-puzzle-button'),
  fullscreen: document.querySelector('#fullscreen-button'),
  help: document.querySelector('#help-button'),
  helpDialog: document.querySelector('#help-dialog'),
  winDialog: document.querySelector('#win-dialog'),
  winMessage: document.querySelector('#win-message'),
  winNew: document.querySelector('#win-new-button')
};

let puzzleIndex = 0;
let puzzle = PUZZLES[0];
let givens = [];
let solution = [];
let board = [];
let fixed = [];
let cells = [];
let history = [];
let selectedIndex = 0;
let conflicts = new Set();
let moves = 0;
let hintsUsed = 0;
let won = false;
let notice = null;
let winTimer = null;
let fullscreenFallback = false;

function markName(mark) {
  return mark === X ? 'kryss' : 'ring';
}

function cellName(index) {
  return `rad ${Math.floor(index / SIZE) + 1}, kolumn ${index % SIZE + 1}`;
}

function snapshot() {
  return {
    board: board.slice(),
    selectedIndex,
    moves,
    hintsUsed
  };
}

function saveGame() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      puzzleId: puzzle.id,
      board,
      moves,
      hintsUsed
    }));
  } catch {
    return;
  }
}

function openDialog(dialog) {
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (!dialog.open) return;
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

function supportsNativeFullscreen() {
  return document.fullscreenEnabled
    && typeof document.documentElement.requestFullscreen === 'function'
    && typeof document.exitFullscreen === 'function';
}

function renderFullscreen() {
  const supported = supportsNativeFullscreen();
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const active = Boolean(document.fullscreenElement) || fullscreenFallback;
  let label = supported ? 'Visa i fullskärm' : 'Maximera spelbrädet';
  if (active) {
    label = fullscreenFallback ? 'Avsluta maximerat läge' : 'Avsluta fullskärm';
  }
  elements.fullscreen.hidden = standalone;
  elements.fullscreen.setAttribute('aria-label', label);
  elements.fullscreen.setAttribute('aria-pressed', String(active));
  elements.fullscreen.title = label;
  document.documentElement.classList.toggle('fullscreen-fallback', fullscreenFallback);
}

async function toggleFullscreen() {
  if (fullscreenFallback) {
    fullscreenFallback = false;
    renderFullscreen();
    return;
  }
  if (!supportsNativeFullscreen()) {
    fullscreenFallback = true;
    renderFullscreen();
    return;
  }
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
    renderFullscreen();
  } catch {
    if (!document.fullscreenElement) {
      fullscreenFallback = true;
      renderFullscreen();
    } else {
      setNotice('Fullskärm är inte tillgänglig', 'Webbläsaren tillåter inte fullskärm just nu.', { tone: 'notice' });
    }
  }
}

function buildBoard() {
  elements.board.replaceChildren();
  cells = board.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cell';
    button.dataset.index = String(index);
    elements.board.append(button);
    return button;
  });
}

function renderBoard() {
  cells.forEach((button, index) => {
    const mark = board[index];
    const classes = ['cell'];
    if (fixed[index]) classes.push('fixed');
    if (index === selectedIndex) classes.push('selected');
    if (conflicts.has(index)) classes.push('conflict');
    if (won) classes.push('solved');
    button.className = classes.join(' ');
    button.tabIndex = index === selectedIndex ? 0 : -1;
    button.setAttribute('aria-disabled', fixed[index] || won ? 'true' : 'false');
    if (fixed[index]) {
      button.setAttribute('aria-readonly', 'true');
    } else {
      button.removeAttribute('aria-readonly');
    }
    const description = mark ? markName(mark) : 'tom';
    const givenDescription = fixed[index] ? ', given och låst' : '';
    const conflictDescription = conflicts.has(index) ? ', regelkonflikt' : '';
    button.setAttribute('aria-label', `${cellName(index)}: ${description}${givenDescription}${conflictDescription}`);
    button.replaceChildren();
    if (mark) {
      const symbol = document.createElement('span');
      symbol.className = `mark mark-${mark.toLowerCase()}`;
      symbol.setAttribute('aria-hidden', 'true');
      button.append(symbol);
    }
  });
}

function renderProgress() {
  const editable = board.map((_, index) => index).filter((index) => !fixed[index]);
  const filled = editable.filter((index) => board[index] !== EMPTY).length;
  const percent = editable.length ? Math.round(filled / editable.length * 100) : 100;
  elements.progressLabel.textContent = `${filled} av ${editable.length}`;
  elements.progressBar.style.width = `${percent}%`;
  elements.progressTrack.setAttribute('aria-valuenow', String(percent));
  elements.progressTrack.setAttribute('aria-valuetext', `${filled} av ${editable.length} rutor ifyllda`);
}

function renderControls() {
  const hasMismatch = board.some((cell, index) => !fixed[index] && cell !== solution[index]);
  elements.undo.disabled = history.length === 0;
  elements.erase.disabled = won || fixed[selectedIndex] || board[selectedIndex] === EMPTY;
  elements.hint.disabled = won || !hasMismatch;
  elements.check.disabled = won;
}

function renderStatus() {
  let content = notice;
  if (!content && won) {
    content = {
      title: 'Pussel löst!',
      message: 'Alla rader och kolumner följer reglerna.',
      symbol: '✓',
      tone: ''
    };
  }
  if (!content) {
    const remaining = board.filter((cell, index) => !fixed[index] && cell === EMPTY).length;
    content = {
      title: remaining ? `${remaining} rutor kvar` : 'Kontrollera brädet',
      message: 'Tryck på en ruta för att växla mellan X, O och tom.',
      symbol: 'i',
      tone: ''
    };
  }
  elements.statusCard.className = `status-card${content.tone ? ` ${content.tone}` : ''}`;
  elements.statusSymbol.className = `status-symbol${content.symbolTone ? ` ${content.symbolTone}` : ''}`;
  elements.statusSymbol.textContent = content.symbol || 'i';
  elements.statusTitle.textContent = content.title;
  elements.statusMessage.textContent = content.message;
}

function renderAll() {
  elements.puzzleMeta.textContent = `${puzzle.id} · ${puzzle.difficulty.toUpperCase()} · ${puzzle.givens} GIVNA`;
  renderBoard();
  renderProgress();
  renderControls();
  renderStatus();
}

function setNotice(title, message, options = {}) {
  notice = {
    title,
    message,
    symbol: options.symbol || 'i',
    symbolTone: options.symbolTone || '',
    tone: options.tone || ''
  };
  renderStatus();
}

function showWin() {
  if (!won) return;
  const hintText = hintsUsed ? ` och ${hintsUsed} ${hintsUsed === 1 ? 'ledtråd' : 'ledtrådar'}` : '';
  elements.winMessage.textContent = `Du löste ${puzzle.id} med ${moves} drag${hintText}. Alla regler är uppfyllda.`;
  openDialog(elements.winDialog);
}

function commitChange(index, mark, options = {}) {
  if (fixed[index] || won || board[index] === mark) {
    renderBoard();
    renderControls();
    return false;
  }

  clearTimeout(winTimer);
  notice = null;
  conflicts = new Set();
  history.push(snapshot());
  if (history.length > 200) history.shift();
  board[index] = mark;
  if (options.hint) {
    hintsUsed += 1;
  } else {
    moves += 1;
  }
  won = isSolved(board);
  renderAll();
  saveGame();
  if (won) winTimer = setTimeout(showWin, 350);
  return true;
}

function handleCell(index) {
  selectedIndex = index;
  if (fixed[index]) {
    renderBoard();
    renderControls();
    setNotice('Given ruta', `${cellName(index)} är låst och kan inte ändras.`, {
      symbol: board[index] === X ? '×' : '○',
      symbolTone: board[index] === X ? 'x' : 'o',
      tone: 'notice'
    });
    return;
  }
  if (won) {
    renderBoard();
    return;
  }
  const nextMark = board[index] === EMPTY ? X : board[index] === X ? O : EMPTY;
  commitChange(index, nextMark);
}

function undo() {
  const previous = history.pop();
  if (!previous) {
    setNotice('Inget att ångra', 'Gör ett drag först.', { tone: 'notice' });
    return;
  }
  clearTimeout(winTimer);
  closeDialog(elements.winDialog);
  board = previous.board;
  selectedIndex = previous.selectedIndex;
  moves = previous.moves;
  hintsUsed = previous.hintsUsed;
  conflicts = new Set();
  won = isSolved(board);
  notice = null;
  renderAll();
  saveGame();
  setNotice('Draget ångrat', 'Du kan fortsätta från den här positionen.', { symbol: '↶' });
}

function eraseSelected() {
  if (fixed[selectedIndex]) {
    setNotice('Given ruta', 'Grå rutor kan inte raderas.', { tone: 'notice' });
    return;
  }
  if (board[selectedIndex] === EMPTY) {
    setNotice('Rutan är tom', 'Välj en ruta med ett kryss eller en ring.', { tone: 'notice' });
    return;
  }
  commitChange(selectedIndex, EMPTY);
}

function giveHint() {
  const mismatches = board
    .map((cell, index) => ({ cell, index }))
    .filter(({ cell, index }) => !fixed[index] && cell !== solution[index])
    .map(({ index }) => index);
  if (!mismatches.length) return;
  const index = mismatches.includes(selectedIndex)
    ? selectedIndex
    : mismatches[Math.floor(Math.random() * mismatches.length)];
  selectedIndex = index;
  const mark = solution[index];
  const changed = commitChange(index, mark, { hint: true });
  if (changed && !won) {
    setNotice('En ledtråd', `${cellName(index)} ska vara ${markName(mark)}.`, {
      symbol: mark === X ? '×' : '○',
      symbolTone: mark === X ? 'x' : 'o'
    });
  }
}

function checkBoard() {
  if (won) return;
  conflicts = findConflicts(board);
  renderBoard();
  if (conflicts.size) {
    setNotice('Regelkonflikt', `${conflicts.size} rutor är markerade. Ändra dem och kontrollera igen.`, {
      symbol: '!',
      tone: 'error'
    });
  } else {
    setNotice('Inga konflikter', 'Bra så långt! Inga ifyllda rutor bryter mot reglerna just nu.', {
      symbol: '✓'
    });
  }
}

function newPuzzle() {
  clearTimeout(winTimer);
  closeDialog(elements.winDialog);
  let nextIndex = puzzleIndex;
  if (PUZZLES.length > 1) {
    while (nextIndex === puzzleIndex) {
      nextIndex = Math.floor(Math.random() * PUZZLES.length);
    }
  }
  loadPuzzle(nextIndex);
}

function loadPuzzle(index, saved = null) {
  clearTimeout(winTimer);
  puzzleIndex = index;
  puzzle = PUZZLES[index];
  givens = rowsToBoard(puzzle.rows);
  solution = rowsToBoard(puzzle.solution);
  fixed = givens.map((cell) => cell !== EMPTY);
  board = saved ? saved.board.slice() : givens.slice();
  moves = saved ? saved.moves : 0;
  hintsUsed = saved ? saved.hintsUsed : 0;
  history = [];
  conflicts = new Set();
  won = isSolved(board);
  notice = null;
  const firstEmpty = board.findIndex((cell, cellIndex) => !fixed[cellIndex] && cell === EMPTY);
  const firstEditable = fixed.findIndex((isFixed) => !isFixed);
  selectedIndex = firstEmpty >= 0 ? firstEmpty : firstEditable;
  buildBoard();
  renderAll();
  saveGame();
}

function restoreGame() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const saved = JSON.parse(raw);
    const index = PUZZLES.findIndex((item) => item.id === saved.puzzleId);
    if (saved.version !== 1 || index < 0 || !Array.isArray(saved.board) || saved.board.length !== SIZE * SIZE) {
      return false;
    }
    if (saved.board.some((cell) => cell !== EMPTY && cell !== X && cell !== O)) return false;
    const savedGivens = rowsToBoard(PUZZLES[index].rows);
    const validGivens = savedGivens.every((cell, cellIndex) => !cell || saved.board[cellIndex] === cell);
    if (!validGivens || !Number.isInteger(saved.moves) || !Number.isInteger(saved.hintsUsed)) return false;
    loadPuzzle(index, saved);
    return true;
  } catch {
    return false;
  }
}

function handleBoardKeys(event) {
  const button = event.target.closest('.cell');
  if (!button) return;
  const index = Number(button.dataset.index);
  const row = Math.floor(index / SIZE);
  const column = index % SIZE;
  let nextIndex = null;

  if (event.key === 'ArrowLeft') nextIndex = row * SIZE + Math.max(0, column - 1);
  if (event.key === 'ArrowRight') nextIndex = row * SIZE + Math.min(SIZE - 1, column + 1);
  if (event.key === 'ArrowUp') nextIndex = Math.max(0, row - 1) * SIZE + column;
  if (event.key === 'ArrowDown') nextIndex = Math.min(SIZE - 1, row + 1) * SIZE + column;
  if (event.key === 'Home') nextIndex = row * SIZE;
  if (event.key === 'End') nextIndex = row * SIZE + SIZE - 1;

  if (nextIndex !== null) {
    event.preventDefault();
    selectedIndex = nextIndex;
    notice = null;
    renderBoard();
    renderControls();
    renderStatus();
    cells[nextIndex].focus();
    return;
  }

  const key = event.key.toLowerCase();
  if (key === 'x' || key === 'o') {
    event.preventDefault();
    selectedIndex = index;
    commitChange(index, key === 'x' ? X : O);
  }
  if (event.key === 'Backspace' || event.key === 'Delete') {
    event.preventDefault();
    selectedIndex = index;
    commitChange(index, EMPTY);
  }
}

elements.board.addEventListener('click', (event) => {
  const button = event.target.closest('.cell');
  if (button) handleCell(Number(button.dataset.index));
});
elements.board.addEventListener('keydown', handleBoardKeys);
elements.undo.addEventListener('click', undo);
elements.erase.addEventListener('click', eraseSelected);
elements.hint.addEventListener('click', giveHint);
elements.check.addEventListener('click', checkBoard);
elements.newPuzzle.addEventListener('click', newPuzzle);
elements.winNew.addEventListener('click', newPuzzle);
elements.fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', renderFullscreen);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && fullscreenFallback && !elements.helpDialog.open && !elements.winDialog.open) {
    fullscreenFallback = false;
    renderFullscreen();
  }
});
elements.help.addEventListener('click', () => openDialog(elements.helpDialog));
elements.helpDialog.addEventListener('click', (event) => {
  if (event.target === elements.helpDialog) closeDialog(elements.helpDialog);
});
window.addEventListener('pagehide', saveGame);

renderFullscreen();
if (!restoreGame()) loadPuzzle(0);
