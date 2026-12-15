// Password rules shared by the server (signup, password change, reset) and the app (hints).
// NIST SP 800-63B style: a length rule plus a block-list of obviously guessable passwords; no composition rules.
export const PW_MIN = 10;
export const PW_MAX = 200;
// Common passwords and keyboard patterns of 10+ characters (a short, embedded list; no external lookup).
const COMMON = new Set([
  'password12', 'password123', 'password1234', 'password!1', 'passw0rd123', 'p@ssw0rd123', 'p@ssword123', 'passwordpassword',
  '1234567890', '12345678910', '123456789012', '0123456789', '0987654321', '1111111111', '1234512345', '1122334455',
  'qwertyuiop', 'qwerty1234', 'qwerty12345', 'qwerty123456', '1q2w3e4r5t', '1qaz2wsx3edc', 'asdfghjkl1', 'zxcvbnm123',
  'iloveyou12', 'iloveyou123', 'letmein123', 'welcome123', 'welcome1234', 'admin12345', 'administrator', 'changeme123',
  'football123', 'baseball123', 'princess123', 'sunshine123', 'starwars123', 'monkey12345', 'dragon12345', 'master12345',
  'abcdefghij', 'abcdefghijk', 'abc1234567', 'abcd123456', 'abcde12345', 'aa12345678', 'trustno1234', 'superman123',
  'wagwoord123', 'wagwoord1234', 'draftaye123', 'draftaye1234', 'quotebuilder', 'southafrica', 'johannesburg', 'capetown123',
]);
const SEQS = ['0123456789012345678901234567890', 'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm'];

/** Returns null when the password is acceptable, else a reason code: 'length' | 'common' | 'repeat' | 'sequence' | 'email'. */
export function passwordProblem(pw, email = '') {
  const p = String(pw ?? '');
  if (p.length < PW_MIN || p.length > PW_MAX) return 'length';
  const low = p.toLowerCase();
  if (COMMON.has(low)) return 'common';
  if (/^(.)\1+$/.test(p)) return 'repeat';
  if (/^(.{1,4})\1+.{0,3}$/.test(low)) return 'repeat'; // "abababab12", "abcabcabcabc"
  for (const s of SEQS) {
    if (s.includes(low)) return 'sequence';
    const rev = [...s].reverse().join('');
    if (rev.includes(low)) return 'sequence';
  }
  const local = String(email || '').toLowerCase().split('@')[0];
  if (local && local.length >= 4 && (low === local || low.includes(local) && low.replace(local, '').length < 4)) return 'email';
  if (email && low === String(email).toLowerCase()) return 'email';
  return null;
}
