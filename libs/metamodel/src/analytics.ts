/** Shared analytics used by the API and the interface (one calculation, so the numbers always agree). */

const hasValue = (v: unknown) => v !== undefined && v !== null && v !== '';

export interface Completeness {
  filled: number;
  total: number;
  /** 0-100, rounded. An empty set counts as complete. */
  percent: number;
}

/** Data quality: the share of (object, attribute) pairs that have a value. */
export function completeness(objects: { attributes?: Record<string, unknown> | null }[], keys: string[]): Completeness {
  let filled = 0;
  for (const o of objects) for (const k of keys) if (hasValue(o.attributes?.[k])) filled++;
  const total = objects.length * keys.length;
  return { filled, total, percent: total ? Math.round((filled / total) * 100) : 100 };
}

export interface Coverage {
  instanceCount: number;
  typesWithoutObjects: number;
  /** Share of the types that have at least one object, 0-100. */
  percent: number;
}

/** Coverage of a viewpoint or a definition-model component: how many of its types are modelled. */
export function coverage(types: string[], objectsPerType: Map<string, number>): Coverage {
  const instanceCount = types.reduce((s, t) => s + (objectsPerType.get(t) ?? 0), 0);
  const missing = types.filter((t) => !objectsPerType.get(t)).length;
  return { instanceCount, typesWithoutObjects: missing, percent: types.length ? Math.round(((types.length - missing) / types.length) * 100) : 100 };
}
