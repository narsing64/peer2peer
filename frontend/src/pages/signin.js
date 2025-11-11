/**
 * Signin Page Script
 * Handles user login with validation and JWT token storage
 */

import { API_BASE_URL } from '../shared/constants.js';

// Form Elements
const signinForm = document.getElementById('signinForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const rememberMeCheckbox = document.getElementById('rememberMe');
const signinBtn = document.getElementById('signinBtn');

// Error/Success Elements
const emailError = document.getElementById('emailError');
const passwordError = document.getElementById('passwordError');
const formError = document.getElementById('formError');
const formSuccess = document.getElementById('formSuccess');
const successBanner = document.getElementById('successBanner');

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
  
  return { isValid: true, error: '' };
}

/**
 * Clear all error messages
 */
function clearErrors() {
  emailError.textContent = '';
  passwordError.textContent = '';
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
  
  const emailValidation = validateEmail(emailInput.value);
  if (!emailValidation.isValid) {
    emailError.textContent = emailValidation.error;
    isValid = false;
  }
  
  const passwordValidation = validatePassword(passwordInput.value);
  if (!passwordValidation.isValid) {
    passwordError.textContent = passwordValidation.error;
    isValid = false;
  }
  
  return isValid;
}

/**
 * Store authentication tokens
 * @param {object} tokens - { accessToken, refreshToken }
 * @param {boolean} rememberMe - Store tokens persistently
 */
function storeTokens(tokens, rememberMe = false) {
  const storage = rememberMe ? localStorage : sessionStorage;
  
  storage.setItem('accessToken', tokens.accessToken);
  storage.setItem('refreshToken', tokens.refreshToken);
  
  // Always store user info in sessionStorage for current session
  sessionStorage.setItem('isAuthenticated', 'true');
}

/**
 * Fetch user profile and store locally
 * @param {string} accessToken - JWT access token
 */
async function fetchAndStoreUserProfile(accessToken) {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/profile`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch user profile');
    }
    
    const data = await response.json();
    sessionStorage.setItem('userId', data.user.userId);
    sessionStorage.setItem('userEmail', data.user.email);
    sessionStorage.setItem('userFullName', data.user.fullName);
    sessionStorage.setItem('userPhone', data.user.phone);
    
  } catch (error) {
    console.error('Error fetching user profile:', error);
    // Continue anyway, user can still access dashboard
  }
}

/**
 * Handle signin form submission
 * @param {Event} e - Form submit event
 */
async function handleSignin(e) {
  e.preventDefault();
  clearErrors();
  
  // Validate form
  if (!validateForm()) {
    formError.textContent = 'Please fix the errors above';
    return;
  }
  
  // Disable button and show loading state
  signinBtn.disabled = true;
  signinBtn.classList.add('loading');
  signinBtn.textContent = 'Signing In...';
  
  try {
    // Prepare payload
    const payload = {
      email: emailInput.value.trim().toLowerCase(),
      password: passwordInput.value
    };
    
    // API Call
    const response = await fetch(`${API_BASE_URL}/auth/signin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Sign in failed. Please check your credentials.');
    }
    
    // Store tokens
    storeTokens(data.tokens, rememberMeCheckbox.checked);
    
    // Store user data
    if (data.data && data.data.user) {
      const user = data.data.user;
      sessionStorage.setItem('userId', user.userId);
      sessionStorage.setItem('userEmail', user.email);
      sessionStorage.setItem('userFullName', user.fullName);
      sessionStorage.setItem('userPhone', user.phone);
    }
    
    // Success
    formSuccess.textContent = 'Sign in successful! Redirecting...';
    
    // Redirect to dashboard after 1 second
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 1000);
    
  } catch (error) {
    console.error('Signin error:', error);
    formError.textContent = error.message || 'An error occurred. Please try again.';
  } finally {
    // Re-enable button
    signinBtn.disabled = false;
    signinBtn.classList.remove('loading');
    signinBtn.textContent = 'Sign In';
  }
}

/**
 * Initialize page - check for signup success message
 */
function initializePage() {
  const signupSuccess = sessionStorage.getItem('signupSuccess');
  
  if (signupSuccess) {
    successBanner.textContent = signupSuccess;
    successBanner.style.display = 'block';
    sessionStorage.removeItem('signupSuccess');
    
    // Clear banner after 5 seconds
    setTimeout(() => {
      successBanner.style.display = 'none';
    }, 5000);
  }
  
  // Pre-fill email if available from remember me (future enhancement)
  const rememberEmail = localStorage.getItem('rememberEmail');
  if (rememberEmail) {
    emailInput.value = rememberEmail;
    rememberMeCheckbox.checked = true;
  }
}

/**
 * Real-time validation on input change
 */
emailInput.addEventListener('blur', () => {
  const validation = validateEmail(emailInput.value);
  emailError.textContent = validation.error;
});

passwordInput.addEventListener('blur', () => {
  const validation = validatePassword(passwordInput.value);
  passwordError.textContent = validation.error;
});

// Allow Enter key to submit form
signinForm.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
    handleSignin(e);
  }
});

// Form submission
signinForm.addEventListener('submit', handleSignin);

// Save email if remember me is checked
rememberMeCheckbox.addEventListener('change', () => {
  if (rememberMeCheckbox.checked) {
    localStorage.setItem('rememberEmail', emailInput.value);
  } else {
    localStorage.removeItem('rememberEmail');
  }
});

// Check if already logged in
window.addEventListener('load', () => {
  const accessToken = sessionStorage.getItem('accessToken') || localStorage.getItem('accessToken');
  if (accessToken) {
    window.location.href = 'dashboard.html';
  }
  
  initializePage();
});

// Initialize
console.log('Signin page loaded');