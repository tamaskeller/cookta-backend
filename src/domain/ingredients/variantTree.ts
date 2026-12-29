import { DomainError } from "../errors/DomainError";
import { unitFamily } from "../recipes/Unit";
import type { Ingredient } from "./Ingredient";

/** A generic ingredient, its variants and their variants: three levels at most. */
export const MAX_VARIANT_LEVELS = 3;

/**
 * The variant rules (Cookta ADR 0007), checked for `changed` against every other ingredient:
 * its parent exists, the tree has no cycle and at most three levels, and a variant has a
 * unit in the same family as its parent's.
 */
export function validateVariantTree(changed: Ingredient, others: readonly Ingredient[]): void {
  const byId = new Map(others.map((ingredient) => [ingredient.id, ingredient]));
  byId.set(changed.id, changed);

  const parent = changed.parentId === null ? undefined : byId.get(changed.parentId);
  if (changed.parentId !== null && !parent) throw new DomainError("The parent ingredient doesn't exist.");

  // Levels above: walk up through the parents, and stop if the walk comes back around.
  let levelsAbove = 0;
  const visited = new Set([changed.id]);
  for (let node = parent; node; node = node.parentId === null ? undefined : byId.get(node.parentId)) {
    if (visited.has(node.id)) throw new DomainError("An ingredient can't be a variant of its own variant.");
    visited.add(node.id);
    levelsAbove++;
  }

  const variantsOf = (id: string) => [...byId.values()].filter((ingredient) => ingredient.parentId === id);
  const levelsFrom = (ingredient: Ingredient): number =>
    1 + Math.max(0, ...variantsOf(ingredient.id).map(levelsFrom));
  if (levelsAbove + levelsFrom(changed) > MAX_VARIANT_LEVELS) {
    throw new DomainError(`Variants can be at most ${MAX_VARIANT_LEVELS} levels deep.`);
  }

  const pairs: [Ingredient, Ingredient][] = variantsOf(changed.id).map((variant) => [changed, variant]);
  if (parent) pairs.push([parent, changed]);
  for (const [general, variant] of pairs) {
    if (general.unit === null || variant.unit === null || unitFamily(general.unit) !== unitFamily(variant.unit)) {
      throw new DomainError("A variant and its parent need units of the same family.");
    }
  }
}
