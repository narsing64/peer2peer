export function validateEmail(email) {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
}

export function validatePhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  return cleaned.length === 10 && /^\d{10}$/.test(cleaned);
}

export function validatePassword(password) {
  return password && password.length >= 6;
}

export function validateFullName(name) {
  return name && name.trim().length >= 3 && /^[a-zA-Z\s'-]+$/.test(name);
}

export function validateAmount(amount) {
  const num = Number(amount);
  return !isNaN(num) && num > 0;
}

export function validateGroupName(name) {
  return name && name.trim().length >= 3 && name.trim().length <= 50;
}

/**
 * Format phone for display
 */
export function formatPhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length !== 10) return phone;
  return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`;
}

/**
 * Format currency
 */
export function formatCurrency(amount, currency = 'Rs.') {
  const formatted = parseFloat(amount).toFixed(2);
  return `${currency} ${formatted}`;
}

/**
 * Format date to MM-YYYY
 */
export function formatMonthYear(date) {
  if (typeof date === 'string') date = new Date(date);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${year}`;
}

/**
 * Format date to DD-MM-YYYY
 */
export function formatDate(date) {
  if (typeof date === 'string') date = new Date(date);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}