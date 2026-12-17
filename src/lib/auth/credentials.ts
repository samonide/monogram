export interface AccountSignupInput {
  fullName: string;
  email: string;
  password: string;
}

export interface AccountSignupValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AccountSignupInput, string>>;
}

export interface AccountLoginInput {
  email: string;
  password: string;
}

export interface AccountLoginValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AccountLoginInput, string>>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateAccountSignup(
  input: AccountSignupInput,
): AccountSignupValidationResult {
  const errors: Partial<Record<keyof AccountSignupInput, string>> = {};
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.email.trim();

  if (trimmedName.length < 2) {
    errors.fullName = "Enter your full name (at least 2 characters).";
  }

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  if (input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateLoginForm(
  input: AccountLoginInput,
): AccountLoginValidationResult {
  const errors: Partial<Record<keyof AccountLoginInput, string>> = {};
  const trimmedEmail = input.email.trim();

  if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = "Enter the email address for your account.";
  }

  if (input.password.length < 1) {
    errors.password = "Enter your password.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
