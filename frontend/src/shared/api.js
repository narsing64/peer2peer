
/**
 * === File: src/shared/api.js ===
 * Centralized API utility functions
 */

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
  
  // Default headers
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };
  
  // Add authorization if token exists
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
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
        const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });
        
        if (refreshResponse.ok) {
          const refreshData = await refreshResponse.json();
          sessionStorage.setItem('accessToken', refreshData.tokens.accessToken);
          localStorage.setItem('refreshToken', refreshData.tokens.refreshToken);
          
          // Retry original request with new token
          headers['Authorization'] = `Bearer ${refreshData.tokens.accessToken}`;
          response = await fetch(url, {
            ...options,
            headers
          });
        } else {
          // Refresh failed, redirect to signin
          window.location.href = '../signin';
          throw new Error('Session expired. Please sign in again.');
        }
      } else {
        window.location.href = '../signin';
        throw new Error('Please sign in first.');
      }
    }
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || `HTTP ${response.status}: ${response.statusText}`);
    }
    
    return data;
    
  } catch (error) {
    console.error(`API Error [${endpoint}]:`, error);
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
  return apiCall(endpoint, {
    method: 'POST',
    body: JSON.stringify(data)
  });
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
