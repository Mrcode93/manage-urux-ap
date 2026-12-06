/**
 * The three backends wrap responses differently: Dnanir and Urfit send
 * `{ success, data }` (or a bare payload), Urux mixes bare arrays with
 * `{ success, data }` and `{ data: { data } }`. These helpers normalise them so
 * the API modules stay small. Pure — tested under node:test.
 */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Unwraps a `{ success, data }` envelope; returns other payloads as they are. */
export function unwrapEnvelope(payload: unknown): unknown {
  if (isRecord(payload) && 'success' in payload && 'data' in payload) return payload.data;
  return payload;
}

/** Finds the first array in a payload: the payload itself, or one of the common list keys. */
export function extractList<T>(payload: unknown, keys: readonly string[] = ['data', 'items', 'results']): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (!isRecord(payload)) return [];
  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) return value as T[];
    if (isRecord(value)) {
      const nested = extractList<T>(value, keys);
      if (nested.length > 0) return nested;
    }
  }
  return [];
}

/** True when the server explicitly reported failure inside a 2xx response. */
export function isExplicitFailure(payload: unknown): boolean {
  return isRecord(payload) && payload.success === false;
}

/** Server-provided error text, if any. */
export function extractMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  for (const key of ['message', 'error'] as const) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}
