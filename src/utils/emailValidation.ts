/**
 * Strict email validation:
 * - No uppercase letters anywhere
 * - Lowercase only for local + domain
 * - Must have exactly one "@"
 * - Must end in .com, .in, .org, .net, .co, .io, .edu, .gov (extendable)
 * - No characters after the TLD (no trailing words/paths)
 * - No leading/trailing spaces
 * - Local part: letters, digits, dots, underscores, hyphens (no leading/trailing dot, no consecutive dots)
 * - Domain: letters, digits, hyphens (no leading/trailing hyphen per label)
 *
 * Returns `null` if valid, or a human-readable error string if invalid.
 */
const ALLOWED_TLDS = [
  'com',
  'in',
  'org',
  'net',
  'co',
  'io',
  'edu',
  'gov',
  'info',
  'biz',
];

const STRICT_EMAIL_REGEX =
  /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;

export const validateEmail = (raw: string): string | null => {
  const value = String(raw ?? '').trim();

  if (!value) {
    return 'Email is required.';
  }

  // No uppercase anywhere (rejects "John@Gmail.com", "john@GMAIL.com", etc.)
  if (value !== value.toLowerCase()) {
    return 'Email must be lowercase only (no capital letters).';
  }

  // No whitespace anywhere
  if (/\s/.test(value)) {
    return 'Email must not contain spaces.';
  }

  // Must have exactly one "@"
  const atCount = (value.match(/@/g) || []).length;
  if (atCount !== 1) {
    return 'Email must contain exactly one "@".';
  }

  const [local, domain] = value.split('@');

  if (!local) {
    return 'Email is missing the part before "@".';
  }

  if (!domain) {
    return 'Email is missing the domain after "@".';
  }

  // Local part must not start/end with a dot or have consecutive dots
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return 'Email has an invalid dot placement before "@".';
  }

  // Domain must contain at least one dot
  if (!domain.includes('.')) {
    return 'Email domain must include a dot (e.g. .com).';
  }

  // Nothing after the TLD is allowed (no "/path", no ".com.extra", no trailing chars)
  const domainParts = domain.split('.');
  if (domainParts.length < 2) {
    return 'Email domain is invalid.';
  }

  const tld = domainParts[domainParts.length - 1];

  // TLD must be letters only, lowercase
  if (!/^[a-z]{2,}$/.test(tld)) {
    return 'Email must end with a valid extension like .com or .in.';
  }

  // TLD must be in the allow-list (prevents ".com1", ".comabc", ".comxyz")
  if (!ALLOWED_TLDS.includes(tld)) {
    return `Email extension ".${tld}" is not allowed. Use one of: ${ALLOWED_TLDS.map(t => '.' + t).join(', ')}.`;
  }

  // No leading/trailing hyphen in domain labels
  for (const label of domainParts) {
    if (!label || label.startsWith('-') || label.endsWith('-')) {
      return 'Email domain contains an invalid segment.';
    }
  }

  // Final structural check
  if (!STRICT_EMAIL_REGEX.test(value)) {
    return 'Please enter a valid email address (lowercase only, ends with .com, .in, etc.).';
  }

  // Must not have anything after .com / .in / etc.
  const lastDotIndex = domain.lastIndexOf('.');
  const afterTld = domain.slice(lastDotIndex + 1 + tld.length);
  if (afterTld.length > 0) {
    return 'Nothing is allowed after the email extension (e.g. .com).';
  }

  return null;
};

/**
 * Convenience boolean helper.
 */
export const isValidEmail = (raw: string): boolean =>
  validateEmail(raw) === null;