/** Badge colour of each state of an architecture decision. */
export const STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | undefined> = {
  draft: undefined,
  in_review: 'warning',
  approved: 'success',
  implemented: 'success',
  verified: 'success',
  superseded: undefined,
  rejected: 'danger',
};
