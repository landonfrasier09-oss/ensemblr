// Student accounts sign in with a username. Supabase Auth still needs an email
// address internally, so each username maps to a placeholder address on a domain
// that never receives mail. Usernames are therefore unique across all of Ensemblr.

export const STUDENT_EMAIL_DOMAIN = 'students.ensemblr.local';
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_.-]{2,29}$/;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function studentEmail(username: string): string {
  return `${normalizeUsername(username)}@${STUDENT_EMAIL_DOMAIN}`;
}

/** Teachers type their email; students type their username. */
export function loginEmail(identifier: string): string {
  const value = identifier.trim().toLowerCase();
  return value.includes('@') ? value : studentEmail(value);
}
