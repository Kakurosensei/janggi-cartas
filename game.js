const ROWS = 6;
const COLS = 5;

const CARDS = {
    raton: {
        name: '🐭 Ratón',
        desc: '1 casilla ortogonal',
        moves: [[1, 0], [-1, 0], [0, 1], [0, -1]]
    },
    jirafa: {
        name: '🦒 Jirafa',
        desc: '2 casillas ortogonales',
        moves: [[2, 0], [-2, 0], [0, 2], [0, -2]]
    },
    mono: {
        name: '🐒 Mono',
        desc: '1 casilla en cualquier dirección',
        moves: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    },
    elefante: {
        name: '🐘 Elefante',
        desc: '1 o 2 casillas en diagonal',
        moves: [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 2], [2, -2], [-2, 2], [-2, -2]]
    },
    caballo: {
        name: '🐴 Caballo',
        desc: 'Movimiento en L',
        moves: [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]
    }
    };

    const ALL_CARD_KEYS = Object.keys(CARDS);

    function createMoveSVG(cardKey, size = 64) {
    const card = CARDS[cardKey];
    if (!card) return '';

    const moveSet = new Set(card.moves.map(([dr, dc]) => `${2 + dr},${2 + dc}`));
    let cells = '';

    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
        const x = c * 10 + 1;
        const y = r * 10 + 1;
        const isCenter = r === 2 && c === 2;
        const isMove = moveSet.has(`${r},${c}`);

        let fill = '#2b3035';
        if (isMove) fill = '#2b8a3e';
        if (isCenter) fill = '#495057';

        cells += `<rect x="${x}" y="${y}" width="8" height="8" rx="1.5" fill="${fill}" />`;

        if (isCenter) {
            cells += `<circle cx="${x + 4}" cy="${y + 4}" r="2.6" fill="#ffd43b" />`;
        } else if (isMove) {
            cells += `<circle cx="${x + 4}" cy="${y + 4}" r="1.5" fill="#b2f2bb" />`;
        }
        }
    }

    return `<svg class="move-svg" width="${size}" height="${size}" viewBox="0 0 50 50">${cells}</svg>`;
    }

    let pieces = [];
    let decks = { 1: [], 2: [] };
    let deckIndex = { 1: 0, 2: 0 };
    let currentPlayer = 1;
    let selectedPiece = null;
    let validMoves = [];
    let gameOver = false;
    let gameMode = 'ai';
    let aiDifficulty = 3;
    let aiTimeout = null;

    // Estado del modal de programación
    let programQueue = [];
    let currentOrder = [];
    let requiredCards = 5;

    const startScreenEl = document.getElementById('start-screen');
    const gameScreenEl = document.getElementById('game-screen');
    const boardEl = document.getElementById('board');
    const statusEl = document.getElementById('status-bar');
    const modalEl = document.getElementById('program-modal');
    const modeSelect = document.getElementById('mode-select');
    const difficultySelect = document.getElementById('difficulty-select');
    const difficultyGroup = document.getElementById('difficulty-group');
    const peekBtn = document.getElementById('peek-board-btn');
    const returnBtn = document.getElementById('return-program-btn');

    const DIFFICULTY_NAMES = {
    1: 'IA Novato',
    2: 'IA Aprendiz',
    3: 'IA Estratega',
    4: 'IA Maestro',
    5: 'IA El Diablo'
    };

    function getActiveCard(player) {
    return decks[player][deckIndex[player]];
    }

    // Navegación entre pantalla de inicio y juego
    modeSelect.onchange = () => {
    difficultyGroup.classList.toggle('hidden', modeSelect.value !== 'ai');
    };

    document.getElementById('start-btn').onclick = () => {
    startScreenEl.classList.add('hidden');
    gameScreenEl.classList.remove('hidden');
    initGame();
    };

    document.getElementById('menu-btn').onclick = () => {
    clearTimeout(aiTimeout);
    modalEl.classList.add('hidden');
    returnBtn.classList.add('hidden');
    gameScreenEl.classList.add('hidden');
    startScreenEl.classList.remove('hidden');
    };

    function initGame() {
    clearTimeout(aiTimeout);
    gameMode = modeSelect.value;
    aiDifficulty = parseInt(difficultySelect.value, 10);
    returnBtn.classList.add('hidden');

    document.getElementById('p2-name').textContent =
        gameMode === 'ai' ? `${DIFFICULTY_NAMES[aiDifficulty]} (Rojo)` : 'Jugador 2 (Rojo)';

    pieces = [
        // Jugador 2 / IA (Arriba - Rojo)
        { id: 'p2-big', player: 2, type: 'big', r: 0, c: 2 },
        { id: 'p2-s1', player: 2, type: 'small', r: 0, c: 1 },
        { id: 'p2-s2', player: 2, type: 'small', r: 0, c: 3 },
        { id: 'p2-s3', player: 2, type: 'small', r: 1, c: 2 },
        // Jugador 1 (Abajo - Azul)
        { id: 'p1-big', player: 1, type: 'big', r: 5, c: 2 },
        { id: 'p1-s1', player: 1, type: 'small', r: 5, c: 1 },
        { id: 'p1-s2', player: 1, type: 'small', r: 5, c: 3 },
        { id: 'p1-s3', player: 1, type: 'small', r: 4, c: 2 }
    ];

    decks = { 1: [], 2: [] };
    deckIndex = { 1: 0, 2: 0 };
    selectedPiece = null;
    validMoves = [];
    gameOver = false;

    const firstPlayer = Math.random() < 0.5 ? 1 : 2;
    const secondPlayer = firstPlayer === 1 ? 2 : 1;
    currentPlayer = firstPlayer;

    programQueue = [
        { player: firstPlayer, count: 5, isRefill: false },
        { player: secondPlayer, count: 4, isRefill: false }
    ];

    renderBoard();
    openNextProgramModal();
    }

    function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
    }

    function openNextProgramModal() {
    returnBtn.classList.add('hidden');

    if (programQueue.length === 0) {
        modalEl.classList.add('hidden');
        updateUI();
        return;
    }

    const task = programQueue[0];

    if (gameMode === 'ai' && task.player === 2) {
        programQueue.shift();
        decks[2] = generateAIDeck(task.count);
        deckIndex[2] = 0;
        openNextProgramModal();
        return;
    }

    requiredCards = task.count;
    currentOrder = [];

    const colorName = task.player === 1 ? 'Azul' : 'Rojo';

    if (task.isRefill) {
        document.getElementById('modal-title').textContent =
        `¡Mazo agotado! Jugador ${task.player} (${colorName})`;
        document.getElementById('modal-desc').textContent =
        `Has usado todas tus cartas. Reprograma tus ${task.count} cartas para continuar la partida.`;
    } else {
        const turnText = task.count === 5 ? '🎲 ¡Empiezas tú!' : '🎲 Vas segundo.';
        document.getElementById('modal-title').textContent =
        `Programación inicial: Jugador ${task.player} (${colorName})`;
        document.getElementById('modal-desc').textContent =
        gameMode === 'ai'
            ? `${turnText} Elige el orden de tus ${task.count} cartas para enfrentarte a la IA.`
            : `${turnText} Elige el orden de ${task.count} cartas. Asegúrate de que el rival no esté mirando.`;
    }

    renderProgramOptions();
    modalEl.classList.remove('hidden');
    }

    peekBtn.onclick = () => {
    modalEl.classList.add('hidden');
    returnBtn.classList.remove('hidden');
    };

    returnBtn.onclick = () => {
    returnBtn.classList.add('hidden');
    modalEl.classList.remove('hidden');
    };

    function renderProgramOptions() {
    const container = document.getElementById('available-cards');
    const orderEl = document.getElementById('selected-order');
    const confirmBtn = document.getElementById('confirm-order-btn');

    container.innerHTML = '';
    Object.entries(CARDS).forEach(([key, card]) => {
        const btn = document.createElement('button');
        btn.className = 'card-btn';
        btn.disabled = currentOrder.includes(key) || currentOrder.length >= requiredCards;
        btn.innerHTML = `<span>${card.name}</span>${createMoveSVG(key, 68)}`;
        btn.onclick = () => {
        currentOrder.push(key);
        renderProgramOptions();
        };
        container.appendChild(btn);
    });

    orderEl.innerHTML = currentOrder
        .map((key, idx) => `<span class="card-badge">${idx + 1}. ${CARDS[key].name}</span>`)
        .join('');

    confirmBtn.disabled = currentOrder.length !== requiredCards;
    }

    document.getElementById('clear-order-btn').onclick = () => {
    currentOrder = [];
    renderProgramOptions();
    };

    document.getElementById('confirm-order-btn').onclick = () => {
    const task = programQueue.shift();
    decks[task.player] = [...currentOrder];
    deckIndex[task.player] = 0;
    openNextProgramModal();
    };

    function getPieceAt(r, c, pieceList = pieces) {
    return pieceList.find(p => p.r === r && p.c === c);
    }

    function getValidMoves(piece, cardKey, pieceList = pieces) {
    const card = CARDS[cardKey];
    if (!card) return [];

    return card.moves
        .map(([dr, dc]) => ({ r: piece.r + dr, c: piece.c + dc }))
        .filter(({ r, c }) => {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
        const occupant = getPieceAt(r, c, pieceList);
        return !occupant || occupant.player !== piece.player;
        });
    }

    function handleCellClick(r, c) {
    if (gameOver || programQueue.length > 0) return;
    if (gameMode === 'ai' && currentPlayer === 2) return;

    const activeCard = getActiveCard(currentPlayer);
    const clickedPiece = getPieceAt(r, c);

    if (selectedPiece && validMoves.some(m => m.r === r && m.c === c)) {
        executeMove(selectedPiece, r, c);
        return;
    }

    if (clickedPiece && clickedPiece.player === currentPlayer) {
        selectedPiece = clickedPiece;
        validMoves = getValidMoves(clickedPiece, activeCard);
        renderBoard();
    } else {
        selectedPiece = null;
        validMoves = [];
        renderBoard();
    }
    }

    function executeMove(piece, targetR, targetC) {
    const captured = getPieceAt(targetR, targetC);
    if (captured) {
        pieces = pieces.filter(p => p.id !== captured.id);
    }

    piece.r = targetR;
    piece.c = targetC;
    selectedPiece = null;
    validMoves = [];

    const capturedBig = captured && captured.type === 'big';
    const reachedGoal =
        piece.type === 'big' &&
        ((piece.player === 1 && targetR === 0 && targetC === 2) ||
        (piece.player === 2 && targetR === 5 && targetC === 2));

    if (capturedBig || reachedGoal) {
        gameOver = true;
        renderBoard();
        const winnerName =
        currentPlayer === 1
            ? 'Jugador 1 (Azul)'
            : (gameMode === 'ai' ? `${DIFFICULTY_NAMES[aiDifficulty]} (Rojo)` : 'Jugador 2 (Rojo)');
        statusEl.textContent = `¡Victoria de ${winnerName}!`;
        return;
    }

    deckIndex[currentPlayer]++;
    const finishedPlayer = currentPlayer;
    currentPlayer = currentPlayer === 1 ? 2 : 1;

    if (deckIndex[finishedPlayer] >= decks[finishedPlayer].length) {
        programQueue.push({ player: finishedPlayer, count: 5, isRefill: true });
        renderBoard();
        renderCardRow(1, 'p1-cards');
        renderCardRow(2, 'p2-cards');
        openNextProgramModal();
        return;
    }

    updateUI();
    }

    // ==========================================
    // MOTOR DE IA (5 NIVELES DE DIFICULTAD)
    // ==========================================

    function applySimulatedMove(simPieces, pieceId, targetR, targetC) {
    return simPieces
        .filter(p => !(p.r === targetR && p.c === targetC))
        .map(p => (p.id === pieceId ? { ...p, r: targetR, c: targetC } : { ...p }));
    }

    function checkTerminalWinner(simPieces) {
    const p1Big = simPieces.find(p => p.player === 1 && p.type === 'big');
    const p2Big = simPieces.find(p => p.player === 2 && p.type === 'big');

    if (!p1Big) return 2;
    if (!p2Big) return 1;
    if (p2Big.r === 5 && p2Big.c === 2) return 2;
    if (p1Big.r === 0 && p1Big.c === 2) return 1;
    return 0;
    }

    function getP1UnseenCards() {
    if (!decks[1] || decks[1].length === 0) return ALL_CARD_KEYS;
    const usedOrVisible = decks[1].slice(0, deckIndex[1] + 1);
    const remaining = ALL_CARD_KEYS.filter(c => !usedOrVisible.includes(c));
    return remaining.length > 0 ? remaining : ALL_CARD_KEYS;
    }

    function evaluateBoard(simPieces) {
    let score = 0;

    for (const p of simPieces) {
        if (p.player === 2) {
        if (p.type === 'big') {
            const dist = Math.abs(5 - p.r) + Math.abs(2 - p.c);
            score += (7 - dist) * 75;
            if (dist <= 2) score += 120;
        } else {
            score += 320;
            score += p.r * 18;
            if (p.c >= 1 && p.c <= 3) score += 15;
        }
        } else {
        if (p.type === 'big') {
            const dist = Math.abs(0 - p.r) + Math.abs(2 - p.c);
            score -= (7 - dist) * 85;
            if (dist <= 2) score -= 180;
        } else {
            score -= 320;
            score -= (5 - p.r) * 18;
            if (p.c >= 1 && p.c <= 3) score -= 15;
        }
        }
    }

    return score;
    }

    function getAllMovesForPlayer(simPieces, player, cardKeys) {
    const playerPieces = simPieces.filter(p => p.player === player);
    const moves = [];
    const seen = new Set();

    for (const cardKey of cardKeys) {
        for (const piece of playerPieces) {
        const valid = getValidMoves(piece, cardKey, simPieces);
        for (const m of valid) {
            const moveKey = `${piece.id}-${m.r}-${m.c}`;
            if (!seen.has(moveKey)) {
            seen.add(moveKey);
            const victim = getPieceAt(m.r, m.c, simPieces);
            const priority = (victim ? (victim.type === 'big' ? 1000 : 200) : 0) +
                            (piece.type === 'big' ? 50 : 0);
            moves.push({ piece, r: m.r, c: m.c, priority });
            }
        }
        }
    }

    moves.sort((a, b) => b.priority - a.priority);
    return moves;
    }

    function minimax(simPieces, depth, alpha, beta, isMaximizing, aiDeck, aiIdx, p1VisibleCard, p1UnseenPool, trackUnseen) {
    const winner = checkTerminalWinner(simPieces);
    if (winner === 2) return 100000 + depth * 1000;
    if (winner === 1) return -100000 - depth * 1000;
    if (depth === 0) return evaluateBoard(simPieces);

    if (isMaximizing) {
        const aiCard = aiDeck[aiIdx];
        const cardKeys = aiCard ? [aiCard] : ALL_CARD_KEYS;
        const moves = getAllMovesForPlayer(simPieces, 2, cardKeys);
        if (moves.length === 0) return evaluateBoard(simPieces);

        let maxEval = -Infinity;
        for (const m of moves) {
        const nextPieces = applySimulatedMove(simPieces, m.piece.id, m.r, m.c);
        const evalScore = minimax(
            nextPieces, depth - 1, alpha, beta, false,
            aiDeck, aiIdx + 1, p1VisibleCard, p1UnseenPool, trackUnseen
        );
        if (evalScore > maxEval) maxEval = evalScore;
        if (evalScore > alpha) alpha = evalScore;
        if (beta <= alpha) break;
        }
        return maxEval;
    } else {
        let cardKeys;
        if (p1VisibleCard) {
        cardKeys = [p1VisibleCard];
        } else if (trackUnseen) {
        cardKeys = p1UnseenPool;
        } else {
        return evaluateBoard(simPieces);
        }

        const moves = getAllMovesForPlayer(simPieces, 1, cardKeys);
        if (moves.length === 0) return evaluateBoard(simPieces);

        let minEval = Infinity;
        for (const m of moves) {
        const nextPieces = applySimulatedMove(simPieces, m.piece.id, m.r, m.c);
        const evalScore = minimax(
            nextPieces, depth - 1, alpha, beta, true,
            aiDeck, aiIdx, null, p1UnseenPool, trackUnseen
        );
        if (evalScore < minEval) minEval = evalScore;
        if (evalScore < beta) beta = evalScore;
        if (beta <= alpha) break;
        }
        return minEval;
    }
    }

    function generateAIDeck(count) {
    if (aiDifficulty <= 2) {
        return shuffleArray(ALL_CARD_KEYS).slice(0, count);
    }

    if (aiDifficulty <= 4) {
        const p1Big = pieces.find(p => p.player === 1 && p.type === 'big');
        const p2Big = pieces.find(p => p.player === 2 && p.type === 'big');
        const weights = { jirafa: 4, elefante: 4, caballo: 3, mono: 2, raton: 1 };

        if (p1Big && p1Big.r <= 2) {
        weights.caballo += 3;
        weights.mono += 3;
        }
        if (p2Big && p2Big.r >= 3) {
        weights.raton += 3;
        weights.mono += 3;
        }

        const sorted = [...ALL_CARD_KEYS].sort(
        (a, b) => (weights[b] + Math.random() * 1.5) - (weights[a] + Math.random() * 1.5)
        );
        return sorted.slice(0, count);
    }

    // Nivel 5 (El Diablo): optimiza las 2 primeras cartas con Minimax
    const p1Visible = getActiveCard(1) || null;
    const p1Unseen = getP1UnseenCards();
    let bestPair = null;
    let bestScore = -Infinity;

    for (const c1 of ALL_CARD_KEYS) {
        for (const c2 of ALL_CARD_KEYS) {
        if (c1 === c2) continue;
        const testDeck = [c1, c2];
        const score = minimax(
            pieces, 2, -Infinity, Infinity, true,
            testDeck, 0, p1Visible, p1Unseen, false
        ) + Math.random() * 5;

        if (score > bestScore) {
            bestScore = score;
            bestPair = [c1, c2];
        }
        }
    }

    const rest = shuffleArray(ALL_CARD_KEYS.filter(c => !bestPair.includes(c)));
    return [...bestPair, ...rest].slice(0, count);
    }

    function aiTakeTurn() {
    if (gameOver || currentPlayer !== 2 || programQueue.length > 0) return;

    const activeCard = getActiveCard(2);
    const moves = getAllMovesForPlayer(pieces, 2, [activeCard]);
    if (moves.length === 0) return;

    if (aiDifficulty === 1) {
        for (const m of moves) {
        const nextPieces = applySimulatedMove(pieces, m.piece.id, m.r, m.c);
        if (checkTerminalWinner(nextPieces) === 2) {
            executeMove(m.piece, m.r, m.c);
            return;
        }
        }
        const randomMove = moves[Math.floor(Math.random() * moves.length)];
        executeMove(randomMove.piece, randomMove.r, randomMove.c);
        return;
    }

    const depthByLevel = { 2: 1, 3: 2, 4: 3, 5: 4 };
    const searchDepth = depthByLevel[aiDifficulty];
    const trackUnseen = aiDifficulty >= 4;

    const p1Visible = getActiveCard(1);
    const p1Unseen = getP1UnseenCards();

    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const m of moves) {
        const nextPieces = applySimulatedMove(pieces, m.piece.id, m.r, m.c);
        const score = minimax(
        nextPieces,
        searchDepth,
        -Infinity,
        Infinity,
        false,
        decks[2],
        deckIndex[2] + 1,
        p1Visible,
        p1Unseen,
        trackUnseen
        ) + (aiDifficulty <= 2 ? Math.random() * 25 : Math.random() * 4);

        if (score > bestScore) {
        bestScore = score;
        bestMove = m;
        }
    }

    executeMove(bestMove.piece, bestMove.r, bestMove.c);
    }

    // ==========================================
    // RENDERIZADO E INTERFAZ
    // ==========================================

    function renderCardRow(player, elementId) {
    const container = document.getElementById(elementId);
    const deck = decks[player];
    const currentIdx = deckIndex[player];

    container.innerHTML = deck.map((cardKey, idx) => {
        const emoji = CARDS[cardKey].name.split(' ')[0];

        if (idx < currentIdx) {
        return `<div class="card-slot used" title="Usada: ${CARDS[cardKey].name}">
            <span>${emoji}</span>
            ${createMoveSVG(cardKey, 24)}
        </div>`;
        }
        if (idx === currentIdx) {
        return `<div class="card-slot active" title="Activa: ${CARDS[cardKey].name}">
            ${createMoveSVG(cardKey, 30)}
            <span>${emoji}</span>
        </div>`;
        }
        return `<div class="card-slot facedown" title="Carta boca abajo">?</div>`;
    }).join('');
    }

    function updateUI() {
    renderBoard();
    renderCardRow(1, 'p1-cards');
    renderCardRow(2, 'p2-cards');

    document.getElementById('panel-p1').classList.toggle('active-turn', currentPlayer === 1);
    document.getElementById('panel-p2').classList.toggle('active-turn', currentPlayer === 2);

    if (!gameOver) {
        if (gameMode === 'ai' && currentPlayer === 2) {
        statusEl.textContent = `${DIFFICULTY_NAMES[aiDifficulty]} está pensando...`;
        aiTimeout = setTimeout(aiTakeTurn, 450);
        } else {
        const name = currentPlayer === 1 ? 'Jugador 1 (Azul)' : 'Jugador 2 (Rojo)';
        statusEl.textContent = `Turno del ${name}`;
        }
    }
    }

    function renderBoard() {
    boardEl.innerHTML = '';

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';

        if (r === 0 && c === 2) cell.classList.add('goal-p1');
        if (r === 5 && c === 2) cell.classList.add('goal-p2');
        if (validMoves.some(m => m.r === r && m.c === c)) {
            cell.classList.add('valid-move');
        }

        const piece = getPieceAt(r, c);
        if (piece) {
            const pieceEl = document.createElement('div');
            pieceEl.className = `piece p${piece.player} ${piece.type}`;
            if (selectedPiece && selectedPiece.id === piece.id) {
            pieceEl.classList.add('selected');
            }
            pieceEl.textContent = piece.type === 'big' ? '★' : '●';
            cell.appendChild(pieceEl);
        }

        cell.onclick = () => handleCellClick(r, c);
        boardEl.appendChild(cell);
        }
    }
}

document.getElementById('reset-btn').onclick = initGame;