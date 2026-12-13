export interface FormErrors {
  [key: string]: string | undefined;
}

export const USN_REGEX = /^[a-zA-Z0-9]{6,15}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MOBILE_REGEX = /^[6-9][0-9]{9}$/;

export function validateRegister(form: {
  name: string;
  usn: string;
  email: string;
  password: string;
}): FormErrors {
  const errors: FormErrors = {};
  if (form.name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters';
  }
  if (!USN_REGEX.test(form.usn.trim())) {
    errors.usn = 'USN must be 6-15 letters or numbers (no spaces or symbols)';
  }
  if (!EMAIL_REGEX.test(form.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (form.password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }
  return errors;
}

export function validateLogin(form: { email: string; password: string }): FormErrors {
  const errors: FormErrors = {};
  if (!EMAIL_REGEX.test(form.email.trim())) {
    errors.email = 'Enter a valid email address';
  }
  if (form.password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }
  return errors;
}

export function validateItem(form: {
  title: string;
  category: string;
  exchangeType: string;
  mobile: string;
}): FormErrors {
  const errors: FormErrors = {};
  if (form.title.trim().length < 3) {
    errors.title = 'Title must be at least 3 characters';
  }
  if (!['Books', 'Electronics', 'Lab gear', 'Notes'].includes(form.category)) {
    errors.category = 'Select a category';
  }
  if (!['donate', 'lend', 'sell'].includes(form.exchangeType)) {
    errors.exchangeType = 'Select an exchange type';
  }
  const digits = form.mobile.replace(/\D/g, '');
  if (!MOBILE_REGEX.test(digits)) {
    errors.mobile = 'Enter a 10-digit Indian mobile number starting with 6-9';
  }
  return errors;
}
