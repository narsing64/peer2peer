/**
 * Signup Page Script
 * Handles user registration with validation and API integration
 */

import { API_BASE_URL } from '../shared/constants.js';

// Form Elements
const signupForm = document.getElementById('signupForm');
const fullNameInput = document.getElementById('fullName');
const emailInput = document.getElementById('email');
const phoneInput = document.getElementById('phone');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirmPassword');
const signupBtn = document.getElementById('signupBtn');

// Error Elements
const fullNameError = document.getElementById('fullNameError');
const emailError = document.getElementById('emailError');
const phoneError = document.getElementById('phoneError');
const passwordError = document.getElementById('passwordError');
const confirmPasswordError = document.getElementById('confirmPasswordError');
const formError = document.getElementById('formError');
const formSuccess = document.getElementById('formSuccess');

/**
 * Validate full name
 * @param {string} fullName - User's full name
 * @returns {object} - Validation result { isValid, error }
 */
function validateFullName(fullName) {
  const trimmed = fullName.trim();
  
  if (!trimmed) {
    return { isValid: false, error: 'Full name is required' };
  }
  
  if (trimmed.length < 3) {
    return { isValid: false, error: 'Full name must be at least 3 characters' };
  }
  
  if (trimmed.length > 50) {
    return { isValid: false, error: 'Full name must not exceed 50 characters' };
  }
  
  if (!/^[a-zA-Z\s'-]+$/.test(trimmed)) {
    return { isValid: false, error: 'Full name can only contain letters, spaces, hyphens, and apostrophes' };
  }
  
  return { isValid: true, error: '' };
}

/**
 * Validate email
 * @param {string} email - User's email
 * @returns {object} - Validation result { isValid, error }
 */
function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  
  if (!email) {
    return { isValid: false, error: 'Email is required' };
  }
  
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' };
  }
  
  return { isValid: true, error: '' };
}

/**
 * Validate phone number
 * @param {string} phone - User's phone number
 * @returns {object} - Validation result { isValid, error }
 */
function validatePhone(phone) {
  const cleaned = phone.replace(/\D/g, '');
  
  if (!phone) {
    return { isValid: false, error: 'Phone number is required' };
  }
  
  if (cleaned.length !== 10) {
    return { isValid: false, error: 'Phone number must be exactly 10 digits' };
  }
  
  if (!/^\d{10}$/.test(cleaned)) {
    return { isValid: false, error: 'Phone number must contain only digits' };
  }
  
  return { isValid: true, error: '' };
}

/**
 * Validate password
 * @param {string} password - User's password
 * @returns {object} - Validation result { isValid, error }
 */
function validatePassword(password) {
  if (!password) {
    return { isValid: false, error: 'Password is required' };
  }
  
  if (password.length < 6) {
    return { isValid: false, error: 'Password must be at least 6 characters' };
  }
  
  if (password.length > 100) {
    return { isValid: false, error: 'Password must not exceed 100 characters' };
  }
  
  return { isValid: true, error: '' };
}

/**
 * Validate confirm password
 * @param {string} password - Password
 * @param {string} confirmPassword - Confirmation password
 * @returns {object} - Validation result { isValid, error }
 */
function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) {
    return { isValid: false, error: 'Please confirm your password' };
  }
  
  if (password !== confirmPassword) {
    return { isValid: false, error: 'Passwords do not match' };
  }
  
  return { isValid: true, error: '' };
}

/**
 * Clear all error messages
 */
function clearErrors() {
  fullNameError.textContent = '';
  emailError.textContent = '';
  phoneError.textContent = '';
  passwordError.textContent = '';
  confirmPasswordError.textContent = '';
  formError.textContent = '';
  formSuccess.textContent = '';
}

/**
 * Validate entire form
 * @returns {boolean} - True if all validations pass
 */
function validateForm() {
  clearErrors();
  let isValid = true;
  
  // Validate each field
  const fullNameValidation = validateFullName(fullNameInput.value);
  if (!fullNameValidation.isValid) {
    fullNameError.textContent = fullNameValidation.error;
    isValid = false;
  }
  
  const emailValidation = validateEmail(emailInput.value);
  if (!emailValidation.isValid) {
    emailError.textContent = emailValidation.error;
    isValid = false;
  }
  
  const phoneValidation = validatePhone(phoneInput.value);
  if (!phoneValidation.isValid) {
    phoneError.textContent = phoneValidation.error;
    isValid = false;
  }
  
  const passwordValidation = validatePassword(passwordInput.value);
  if (!passwordValidation.isValid) {
    passwordError.textContent = passwordValidation.error;
    isValid = false;
  }
  
  const confirmPasswordValidation = validateConfirmPassword(
    passwordInput.value,
    confirmPasswordInput.value
  );
  if (!confirmPasswordValidation.isValid) {
    confirmPasswordError.textContent = confirmPasswordValidation.error;
    isValid = false;
  }
  
  return isValid;
}

/**
 * Handle signup form submission
 * @param {Event} e - Form submit event
 */
async function handleSignup(e) {
  e.preventDefault();
  clearErrors();
  
  // Validate form
  if (!validateForm()) {
    formError.textContent = 'Please fix the errors above';
    return;
  }
  
  // Disable button and show loading state
  signupBtn.disabled = true;
  signupBtn.classList.add('loading');
  signupBtn.textContent = 'Creating Account...';
  
  try {
    // Prepare payload
    const payload = {
      fullName: fullNameInput.value.trim(),
      email: emailInput.value.trim().toLowerCase(),
      phone: phoneInput.value.replace(/\D/g, ''),
      password: passwordInput.value
    };
    
    // API Call
    const response = await fetch(`${API_BASE_URL}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Signup failed. Please try again.');
    }
    
    // Success
    formSuccess.textContent = 'Account created successfully! Redirecting to signin...';
    
    // Store success message and user email for convenience
    sessionStorage.setItem('signupSuccess', 'Account created successfully! Please sign in with your credentials.');
    if (data.data && data.data.user) {
      localStorage.setItem('rememberEmail', data.data.user.email);
    }
    
    // Redirect to signin after 2 seconds
    setTimeout(() => {
      window.location.href = 'signin.html';
    }, 2000);
    
  } catch (error) {
    console.error('Signup error:', error);
    formError.textContent = error.message || 'An error occurred. Please try again.';
  } finally {
    // Re-enable button
    signupBtn.disabled = false;
    signupBtn.classList.remove('loading');
    signupBtn.textContent = 'Sign Up';
  }
}

/**
 * Real-time validation on input change
 */
fullNameInput.addEventListener('blur', () => {
  const validation = validateFullName(fullNameInput.value);
  fullNameError.textContent = validation.error;
});

emailInput.addEventListener('blur', () => {
  const validation = validateEmail(emailInput.value);
  emailError.textContent = validation.error;
});

phoneInput.addEventListener('blur', () => {
  const validation = validatePhone(phoneInput.value);
  phoneError.textContent = validation.error;
});

passwordInput.addEventListener('blur', () => {
  const validation = validatePassword(passwordInput.value);
  passwordError.textContent = validation.error;
});

confirmPasswordInput.addEventListener('blur', () => {
  const validation = validateConfirmPassword(
    passwordInput.value,
    confirmPasswordInput.value
  );
  confirmPasswordError.textContent = validation.error;
});

// Allow Enter key to submit form
signupForm.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
    handleSignup(e);
  }
});

// Form submission
signupForm.addEventListener('submit', handleSignup);

// Initialize
console.log('Signup page loaded');