import desserts from "./desserts.js";

const TABLE_SIZE = 7;
const CARD_COUNT = 63; // each card is a non-zero 6-bit mask of colored dots
// If nobody is connected this long, the next player to join gets a new game.
const IDLE_RESET_MS = 5 * 60_000;

export const isValidSet = (cards) =>
  cards.length > 0 &&
  !cards.includes(0) &&
  new Set(cards).size === cards.length &&
  cards.reduce((acc, cur) => acc ^ cur, 0) === 0;

export function pickName(taken, rng = Math.random) {
  const free = desserts.filter((d) => !taken.has(d));
  if (free.length > 0) return free[Math.floor(rng() * free.length)];
  const base = desserts[Math.floor(rng() * desserts.length)];
  for (let n = 2; ; n++) {
    const name = `${base} ${n}`;
    if (!taken.has(name)) return name;
  }
}

function shuffle(cards, rng) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export class Game {
  constructor({ rng = Math.random, now = Date.now } = {}) {
    this.rng = rng;
    this.now = now;
    this.players = [];
    this.emptySince = this.now(); // nobody has joined yet
    this.restart();
  }

  // The last set belongs to the finished game, so drop it unless asked to keep it.
  restart({ keepLastSet = false } = {}) {
    if (!keepLastSet) this.lastSet = null;
    this.deck = shuffle(
      Array.from({ length: CARD_COUNT }, (_, i) => i + 1),
      this.rng,
    );
    this.table = this.deck.splice(0, TABLE_SIZE);
    this.startTime = this.now();
  }

  addPlayer() {
    if (this.emptySince !== null && this.now() - this.emptySince >= IDLE_RESET_MS) {
      this.restart();
    }
    this.emptySince = null;
    const name = pickName(new Set(this.players.map((p) => p.name)), this.rng);
    this.players.push({ name, score: 0 });
    return name;
  }

  removePlayer(name) {
    this.players = this.players.filter((p) => p.name !== name);
    if (this.players.length === 0) this.emptySince = this.now();
  }

  guess(name, cards) {
    if (
      !Array.isArray(cards) ||
      cards.length > TABLE_SIZE ||
      !cards.every((c) => Number.isInteger(c) && c !== 0 && this.table.includes(c)) ||
      !isValidSet(cards)
    ) {
      return false;
    }
    this.lastSet = { name, cards: this.table.filter((c) => cards.includes(c)) };
    this.table = this.table.map((c) => (cards.includes(c) ? (this.deck.shift() ?? 0) : c));
    const player = this.players.find((p) => p.name === name);
    if (player) player.score += cards.length;
    return true;
  }

  isOver() {
    return this.table.every((c) => c === 0);
  }

  snapshot() {
    return {
      cards: [...this.table],
      players: [...this.players]
        .sort((a, b) => (a.name > b.name ? 1 : -1))
        .map(({ name, score }) => ({ name, score })),
      lastSet: this.lastSet,
      startTime: new Date(this.startTime).toISOString(),
    };
  }
}
