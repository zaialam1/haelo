/**
 * In-process lock so overlapping compare/review requests do not start
 * duplicate transcript + analysis jobs for the same session.
 */

const inflight = new Map<string, Promise<unknown>>();

export async function withSessionProcessLock<T>(
  sessionId: string,
  work: () => Promise<T>,
): Promise<T> {
  const existing = inflight.get(sessionId);
  if (existing) {
    return existing as Promise<T>;
  }

  const pending = work().finally(() => {
    if (inflight.get(sessionId) === pending) {
      inflight.delete(sessionId);
    }
  });
  inflight.set(sessionId, pending);
  return pending;
}
