// src/shared/storage.js - Local Storage Helper Functions

const StorageKeys = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  USER_ID: 'userId',
  USER_EMAIL: 'userEmail',
  USER_FULL_NAME: 'userFullName',
  USER_PHONE: 'userPhone',
  REMEMBER_ME: 'rememberMe'
};

class StorageService {
  constructor() {
    // Use sessionStorage by default, localStorage only if "Remember Me" is checked
    this.storage = sessionStorage;
  }

  // Initialize storage type based on Remember Me preference
  init() {
    const rememberMe = localStorage.getItem(StorageKeys.REMEMBER_ME);
    this.storage = rememberMe === 'true' ? localStorage : sessionStorage;
  }

  // Set Remember Me preference
  setRememberMe(value) {
    localStorage.setItem(StorageKeys.REMEMBER_ME, value.toString());
    this.init();
  }

  // Save authentication tokens
  setTokens(accessToken, refreshToken) {
    this.storage.setItem(StorageKeys.ACCESS_TOKEN, accessToken);
    this.storage.setItem(StorageKeys.REFRESH_TOKEN, refreshToken);
  }

  // Get access token
  getAccessToken() {
    return this.storage.getItem(StorageKeys.ACCESS_TOKEN);
  }

  // Get refresh token
  getRefreshToken() {
    return this.storage.getItem(StorageKeys.REFRESH_TOKEN);
  }

  // Save user data
  setUserData(user) {
    this.storage.setItem(StorageKeys.USER_ID, user.userId);
    this.storage.setItem(StorageKeys.USER_EMAIL, user.email);
    this.storage.setItem(StorageKeys.USER_FULL_NAME, user.fullName);
    if (user.phone) {
      this.storage.setItem(StorageKeys.USER_PHONE, user.phone);
    }
  }

  // Get user data
  getUserData() {
    return {
      userId: this.storage.getItem(StorageKeys.USER_ID),
      email: this.storage.getItem(StorageKeys.USER_EMAIL),
      fullName: this.storage.getItem(StorageKeys.USER_FULL_NAME),
      phone: this.storage.getItem(StorageKeys.USER_PHONE)
    };
  }

  // Get user ID
  getUserId() {
    return this.storage.getItem(StorageKeys.USER_ID);
  }

  // Check if user is authenticated
  isAuthenticated() {
    return !!this.getAccessToken();
  }

  // Clear all storage (logout)
  clearAll() {
    // Clear session storage
    sessionStorage.clear();
    
    // Clear localStorage except Remember Me preference
    const rememberMe = localStorage.getItem(StorageKeys.REMEMBER_ME);
    localStorage.clear();
    if (rememberMe) {
      localStorage.setItem(StorageKeys.REMEMBER_ME, rememberMe);
    }
  }

  // Clear only authentication data
  clearAuth() {
    this.storage.removeItem(StorageKeys.ACCESS_TOKEN);
    this.storage.removeItem(StorageKeys.REFRESH_TOKEN);
    this.storage.removeItem(StorageKeys.USER_ID);
    this.storage.removeItem(StorageKeys.USER_EMAIL);
    this.storage.removeItem(StorageKeys.USER_FULL_NAME);
    this.storage.removeItem(StorageKeys.USER_PHONE);
  }

  // Generic set item
  setItem(key, value) {
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      this.storage.setItem(key, serialized);
      return true;
    } catch (error) {
      console.error('Error saving to storage:', error);
      return false;
    }
  }

  // Generic get item
  getItem(key, parse = false) {
    try {
      const value = this.storage.getItem(key);
      if (!value) return null;
      return parse ? JSON.parse(value) : value;
    } catch (error) {
      console.error('Error reading from storage:', error);
      return null;
    }
  }

  // Remove item
  removeItem(key) {
    this.storage.removeItem(key);
  }
}

// Export singleton instance
const storage = new StorageService();
storage.init();

export default storage;