const CANCELLATION_NOTICE_MS = 7 * 24 * 60 * 60 * 1000;

export function canCancelBeforeEvent(startTime: Date, now: Date): boolean {
  return startTime.getTime() - now.getTime() >= CANCELLATION_NOTICE_MS;
}
