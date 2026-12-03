export const isValidEmailAddress = (value: string): boolean => {
  const email = value.trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const PASSWORD_RULES = [
  { label: '8 to 128 characters', test: (value: string) => value.length >= 8 && value.length <= 128 },
  { label: 'One uppercase letter', test: (value: string) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value: string) => /[a-z]/.test(value) },
  { label: 'One number', test: (value: string) => /\d/.test(value) },
  { label: 'One special character', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const;

export const isStrongPassword = (value: string): boolean =>
  PASSWORD_RULES.every(rule => rule.test(value));
