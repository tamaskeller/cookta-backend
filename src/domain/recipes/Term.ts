/**
 * Whether a recipe is cooked in one go (short), in one go with fast reactions, like a steak (rapid),
 * or spans more than a day (long).
 */
export const TERMS = ["short", "rapid", "long"] as const;

export type Term = (typeof TERMS)[number];
