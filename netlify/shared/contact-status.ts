/**
 * Status values used by the existing contact_messages table.
 *
 * The production schema uses `unread` for a new inquiry and `answered` after
 * the automatic reply is delivered. Keep these values in one place so a
 * schema-specific status name cannot silently break the public form.
 */
export const CONTACT_STATUS = {
  unread: 'unread',
  answered: 'answered',
} as const;

export type ContactStatus = typeof CONTACT_STATUS[keyof typeof CONTACT_STATUS];
