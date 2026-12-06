/* Shared by the browser and the dependency-free rules tests. */
(function (root) {
  "use strict";
  const PIT_COUNT = 14;
  const next = (pit) => (pit + 1) % PIT_COUNT;
  const owner = (pit) => pit < 7 ? 0 : 1;
  const copy = (state) => ({ pits: [...state.pits], scores: [...state.scores], player: state.player, finished: state.finished });
  const initial = () => ({ pits: Array(PIT_COUNT).fill(5), scores: [0, 0], player: 0, finished: false });
  const playable = (state, pit) => !state.finished && Number.isInteger(pit) && pit >= 0 && pit < PIT_COUNT && owner(pit) === state.player && state.pits[pit] > 0;

  function move(current, selected) {
    if (!playable(current, selected)) throw new Error("Choose a nonempty pit on your own side.");
    const state = copy(current);
    const events = [];
    const visited = new Set();
    const player = state.player;
    let pit = selected;
    const record = (type, index, amount) => events.push({ type, pit: index, amount, state: copy(state) });
    while (true) {
      const position = `${pit}:${state.pits.join(",")}`;
      if (visited.has(position)) {
        throw new Error("This scoop repeats the same sowing position without reaching an empty pit. Choose a different starting pit; the board has not changed.");
      }
      visited.add(position);
      let hand = state.pits[pit];
      state.pits[pit] = 0;
      record("scoop", pit, hand);
      while (hand > 0) {
        pit = next(pit);
        state.pits[pit]++;
        hand--;
        record("sow", pit, hand);
      }
      const following = next(pit);
      if (state.pits[following] > 0) {
        pit = following;
        continue;
      }
      const capturePit = next(following);
      const captured = state.pits[capturePit];
      state.scores[player] += captured;
      state.pits[capturePit] = 0;
      record("capture", capturePit, captured);
      state.finished = state.pits.reduce((sum, seeds) => sum + seeds, 0) <= 1;
      const opponent = 1 - player;
      const opponentHasSeeds = state.pits.some((seeds, index) => owner(index) === opponent && seeds > 0);
      state.player = opponentHasSeeds ? opponent : player;
      return { state, events, captured, skipped: !state.finished && !opponentHasSeeds, player, selected };
    }
  }

  const api = { initial, copy, move, playable, owner };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Pazhanguli = api;
})(typeof window !== "undefined" ? window : globalThis);
