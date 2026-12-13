/** Whether a recipe is cooked in one go (short) or spans more than a day (long). */
export const TERMS = ["short", "long"] as const;

export type Term = (typeof TERMS)[number];
