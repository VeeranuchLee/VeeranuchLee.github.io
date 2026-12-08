export const SAVE_VERSION = 1;

/** A life is plain data. The wallet, the ledger, and the RNG counter all travel. */
export function serialize(state) {
  return JSON.stringify({ v: SAVE_VERSION, state });
}

export function deserialize(text) {
  const data = JSON.parse(text);
  if (!data || data.v !== SAVE_VERSION || !data.state) {
    throw new Error("This save is not a Money Plan ledger.");
  }
  const state = data.state;
  if (typeof state.age !== "number" || typeof state.rngState !== "number") {
    throw new Error("This save is missing the life or the random seed.");
  }
  if (!state.stats || !state.education) {
    throw new Error("This save is missing the household.");
  }
  return state;
}
