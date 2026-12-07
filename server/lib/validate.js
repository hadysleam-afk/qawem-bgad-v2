export const LIMITS = {
  email: 254,
  name: 60,
  passwordMin: 8,
  passwordMax: 200,
  note: 400,
};

const EMAIL_RE = /^[^\s@]+@[^\s@,]+\.[^\s@,]{2,}$/;

export function isEmail(value) {
  return typeof value === 'string' && value.length <= LIMITS.email && EMAIL_RE.test(value);
}

export function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, LIMITS.name);
}

export function passwordProblem(value) {
  if (typeof value !== 'string') return 'password_required';
  if (value.length < LIMITS.passwordMin) return 'password_too_short';
  if (value.length > LIMITS.passwordMax) return 'password_too_long';
  return null;
}

export function cleanNote(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, LIMITS.note);
}

export function intInRange(value, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}
