
/**
 * === File: src/shared/api.js ===
 * Centralized API utility functions
 */

import { API_BASE_URL } from './constants.js';

/**
 * Make API request with automatic token handling
 * @param {string} endpoint - API endpoint (e.g., '/groups')
 * @param {object} options - Fetch options
 * @returns {Promise<object>} - Response data
 */
export async function apiCall(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // Get access token
  let accessToken = sessionStorage.getItem('accessToken') || localStorage.getItem('accessToken');
  
  // Build headers - start with options.headers
  const headers = { ...options.headers };
  
  // Only add Content-Type: application/json if headers object is not explicitly empty
  // (FormData sends empty headers object to let browser set multipart/form-data boundary)
  const hasExplicitEmptyHeaders = options.headers && Object.keys(options.headers).length === 0;
  if (!hasExplicitEmptyHeaders && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  
  // Add authorization if token exists
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  } else {
    // No token at all - redirect immediately
    console.warn('No access token found. Redirecting to signin...');
    const currentPath = window.location.pathname;
    const signinPath = currentPath.includes('/src/pages/') 
      ? 'signin.html' 
      : '/peer2peer/frontend/src/pages/signin.html';
    window.location.href = signinPath;
    throw new Error('Please sign in first.');
  }
  
  try {
    let response = await fetch(url, {
      ...options,
      headers
    });
    
    // If 401 (token expired), try refreshing
    if (response.status === 401) {
      const refreshToken = sessionStorage.getItem('refreshToken') || localStorage.getItem('refreshToken');
      
      if (refreshToken) {
        try {
          const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
          });
          
          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();
            if (refreshData.tokens && refreshData.tokens.accessToken) {
              sessionStorage.setItem('accessToken', refreshData.tokens.accessToken);
              if (refreshData.tokens.refreshToken) {
                localStorage.setItem('refreshToken', refreshData.tokens.refreshToken);
              }
              
              // Retry original request with new token
              headers['Authorization'] = `Bearer ${refreshData.tokens.accessToken}`;
              response = await fetch(url, {
                ...options,
                headers
              });
            } else {
              throw new Error('Invalid refresh token response');
            }
          } else {
            // Refresh failed, redirect to signin
            throw new Error('Token refresh failed');
          }
        } catch (refreshError) {
          console.error('Token refresh error:', refreshError);
          const currentPath = window.location.pathname;
          const signinPath = currentPath.includes('/src/pages/') 
            ? 'signin.html' 
            : '/peer2peer/frontend/src/pages/signin.html';
          window.location.href = signinPath;
          throw new Error('Session expired. Please sign in again.');
        }
      } else {
        // No refresh token, redirect to signin
        const currentPath = window.location.pathname;
        const signinPath = currentPath.includes('/src/pages/') 
          ? 'signin.html' 
          : '/peer2peer/frontend/src/pages/signin.html';
        window.location.href = signinPath;
        throw new Error('Please sign in first.');
      }
    }
    
    // Try to parse JSON, but handle non-JSON responses
    let data;
    try {
      data = await response.json();
    } catch (jsonError) {
      // If response is not JSON, create error from status
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
        error.status = response.status;
        throw error;
      }
      // If it's OK but not JSON, return empty success
      return { success: true };
    }
    
    if (!response.ok) {
      const errorMessage = data.message || `HTTP ${response.status}: ${response.statusText}`;
      const error = new Error(errorMessage);
      error.status = response.status;
      // Include validation errors if available
      if (data.errors && Array.isArray(data.errors)) {
        error.errors = data.errors;
        error.response = data;
      }
      throw error;
    }
    
    return data;
    
  } catch (error) {
    // Don't log 404 errors for payouts/payments/disputes (expected for new groups)
    const is404 = error.status === 404;
    const isExpectedEmpty = endpoint.includes('/payouts/') || 
                           endpoint.includes('/payments/') || 
                           endpoint.includes('/disputes/');
    
    if (!is404 || !isExpectedEmpty) {
      console.error(`API Error [${endpoint}]:`, error);
    }
    throw error;
  }
}

/**
 * GET request
 */
export async function apiGet(endpoint, params = {}) {
  const queryString = new URLSearchParams(params).toString();
  const fullEndpoint = queryString ? `${endpoint}?${queryString}` : endpoint;
  
  return apiCall(fullEndpoint, {
    method: 'GET'
  });
}

/**
 * POST request
 */
export async function apiPost(endpoint, data = {}) {
  const options = {
    method: 'POST'
  };
  
  // Check if data is FormData (for file uploads)
  if (data instanceof FormData) {
    options.body = data;
    // Don't set Content-Type header for FormData - browser will set it with boundary
    options.headers = {};
  } else {
    options.body = JSON.stringify(data);
  }
  
  return apiCall(endpoint, options);
}

/**
 * PUT request
 */
export async function apiPut(endpoint, data = {}) {
  return apiCall(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
}

/**
 * DELETE request
 */
export async function apiDelete(endpoint) {
  return apiCall(endpoint, {
    method: 'DELETE'
  });
}

/**
 * === File: src/shared/storage.js ===
 * Local storage utility wrapper
 */

/**
 * Get value from storage
 */
export function getStorageValue(key, useLocal = false) {
  const storage = useLocal ? localStorage : sessionStorage;
  return storage.getItem(key);
}

/**
 * Set value in storage
 */
export function setStorageValue(key, value, useLocal = false) {
  const storage = useLocal ? localStorage : sessionStorage;
  storage.setItem(key, value);
}

/**
 * Remove value from storage
 */
export function removeStorageValue(key, useLocal = false) {
  const storage = useLocal ? localStorage : sessionStorage;
  storage.removeItem(key);
}

/**
 * Get auth tokens
 */
export function getAuthTokens() {
  const accessToken = sessionStorage.getItem('accessToken') || localStorage.getItem('accessToken');
  const refreshToken = sessionStorage.getItem('refreshToken') || localStorage.getItem('refreshToken');
  
  return { accessToken, refreshToken };
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated() {
  return !!getAuthTokens().accessToken;
}

/**
 * Clear auth data
 */
export function clearAuthData() {
  sessionStorage.removeItem('accessToken');
  sessionStorage.removeItem('refreshToken');
  sessionStorage.removeItem('userId');
  sessionStorage.removeItem('userEmail');
  sessionStorage.removeItem('userFullName');
  sessionStorage.removeItem('userPhone');
  sessionStorage.removeItem('isAuthenticated');
  
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}
