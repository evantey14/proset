const comparePlayers = (a, b) => (a.name > b.name ? 1 : -1); // alphabetize players by name

const togglePresence = function (array, element) {
  /* If array contains element, remove it, otherwise add it to the array. */
  if (array.includes(element)) {
    return array.filter((el) => el !== element);
  } else {
    return [...array, element];
  }
};

const intToBinaryArray = (i, length) =>
  i
    .toString(2)
    .padStart(length, "0")
    .split("")
    .map((s) => s === "1");

const isValidSet = (cards) => !cards.includes(0) && cards.reduce((acc, cur) => acc ^ cur) === 0;

const findSet = function (cards) {
  for (let i = 1; i < 128; i++) {
    const cardsPresent = intToBinaryArray(i, 7);
    const guess = cards.filter((c, index) => cardsPresent[index]);
    if (isValidSet(guess)) {
      return guess;
    }
  }
};

// Milliseconds → "m:ss" (e.g. 301000 → "5:01").
const formatDuration = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const sameCards = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);

// Whole seconds until `readyAt` (ms timestamps), rounded up, never negative.
const secondsLeft = (readyAt, now) => Math.max(0, Math.ceil((readyAt - now) / 1000));

export {
  comparePlayers,
  formatDuration,
  findSet,
  intToBinaryArray,
  sameCards,
  secondsLeft,
  togglePresence,
};
