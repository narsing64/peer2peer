/**
 * Dashboard Page Script
 * Handles main dashboard functionality including group display,
 * notifications, and profile management
 */

import { 
  API_BASE_URL,
  NOTIFICATION_TYPES,
  ROLE,
  GROUP_STATUS
} from '../shared/constants.js';

import {
  apiGet,
  apiPost,
  apiDelete
} from '../shared/api.js';

import {
  isAuthenticated,
  getStorageValue,
  removeStorageValue,
  clearAuthData,
  getAuthTokens
} from '../shared/storage.js';

import {
  formatCurrency,
  formatMonthYear
} from '../shared/validators.js';

// DOM Elements
const userNameEl = document.getElementById('userName');
const createGroupBtn = document.getElementById('createGroupBtn');
const createGroupBtnSecondary = document.getElementById('createGroupBtnSecondary');
const logoutBtn = document.getElementById('logoutBtn');
const notificationBtn = document.getElementById('notificationBtn');
const profileBtn = document.getElementById('profileBtn');
const closeNotificationModal = document.getElementById('closeNotificationModal');
const closeProfileModal = document.getElementById('closeProfileModal');
const notificationModal = document.getElementById('notificationModal');
const profileModal = document.getElementById('profileModal');
const adminGroupsGrid = document.getElementById('adminGroupsGrid');
const memberGroupsGrid = document.getElementById('memberGroupsGrid');
const loadingSpinner = document.getElementById('loadingSpinner');
const notificationList = document.getElementById('notificationList');
const notificationBadge = document.getElementById('notificationBadge');

// Modal templates
const groupCardTemplate = document.getElementById('groupCardTemplate');
const notificationItemTemplate = document.getElementById('notificationItemTemplate');

// State
let adminGroups = [];
let memberGroups = [];
let notificationsData = [];

/**
 * Check authentication and redirect if needed
 */
function checkAuthentication() {
  if (!isAuthenticated()) {
    window.location.href = '../signin';
    return false;
  }
  return true;
}

/**
 * Load user profile from storage
 */
function loadUserProfile() {
  const fullName = getStorageValue('userFullName');
  const email = getStorageValue('userEmail');
  const phone = getStorageValue('userPhone');
  
  userNameEl.textContent = fullName || 'User';
  document.getElementById('profileName').textContent = fullName || 'N/A';
  document.getElementById('profileEmail').textContent = email || 'N/A';
  document.getElementById('profilePhone').textContent = phone || 'N/A';
}

/**
 * Fetch dashboard data
 */
async function loadDashboard() {
  showLoadingSpinner(true);
  
  try {
    const response = await apiGet('../dashboard');
    
    if (response.success) {
      adminGroups = response.groupsAsAdmin || [];
      memberGroups = response.groupsAsMember || [];
      
      renderAdminGroups();
      renderMemberGroups();
      
      // Load notifications
      loadNotifications();
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showError('Failed to load dashboard. Please refresh.');
  } finally {
    showLoadingSpinner(false);
  }
}

/**
 * Render admin groups grid
 */
function renderAdminGroups() {
  if (adminGroups.length === 0) {
    adminGroupsGrid.innerHTML = `
      <div class="empty-state">
        <p>No groups where you are admin</p>
        <button class="btn-secondary" onclick="handleCreateGroup()">Create One</button>
      </div>
    `;
    return;
  }
  
  adminGroupsGrid.innerHTML = '';
  
  adminGroups.forEach(group => {
    const card = createGroupCard(group, ROLE.ADMIN);
    adminGroupsGrid.appendChild(card);
  });
}

/**
 * Render member groups grid
 */
function renderMemberGroups() {
  if (memberGroups.length === 0) {
    memberGroupsGrid.innerHTML = `
      <div class="empty-state">
        <p>No groups where you are a member</p>
        <p class="sub-text">Wait for admin invitations</p>
      </div>
    `;
    return;
  }
  
  memberGroupsGrid.innerHTML = '';
  
  memberGroups.forEach(group => {
    const card = createGroupCard(group, ROLE.MEMBER);
    memberGroupsGrid.appendChild(card);
  });
}

/**
 * Create group card from template
 * @param {object} group - Group data
 * @param {string} role - "admin" or "member"
 * @returns {HTMLElement} - Group card element
 */
function createGroupCard(group, role) {
  const clone = groupCardTemplate.content.cloneNode(true);
  
  // Fill group details
  clone.getElementById('cardGroupName').textContent = group.groupName;
  clone.getElementById('cardCurrency').textContent = group.currency || 'Rs.';
  clone.getElementById('cardMonthlyContribution').textContent = 
    formatCurrency(group.monthlyContribution, group.currency);
  clone.getElementById('cardMemberCount').textContent = group.memberCount || group.groupSize || '0';
  clone.getElementById('cardDuration').textContent = group.duration || '0';
  
  // Status badge
  const statusEl = clone.querySelector('.group-status');
  statusEl.textContent = group.status || 'active';
  statusEl.classList.add(group.status || 'active');
  
  // View Details button
  const viewBtn = clone.getElementById('cardViewBtn');
  viewBtn.addEventListener('click', () => {
    handleViewGroup(group.groupId);
  });
  
  return clone;
}

/**
 * Load notifications
 */
async function loadNotifications() {
  try {
    const response = await apiGet('/notifications', { page: 1, limit: 20 });
    
    if (response.success) {
      notificationsData = response.notifications || [];
      
      // Update badge
      const unreadCount = notificationsData.filter(n => !n.isRead).length;
      if (unreadCount > 0) {
        notificationBadge.textContent = unreadCount;
        notificationBadge.style.display = 'block';
      } else {
        notificationBadge.style.display = 'none';
      }
      
      renderNotifications();
    }
  } catch (error) {
    console.error('Error loading notifications:', error);
  }
}

/**
 * Render notifications list
 */
function renderNotifications() {
  if (notificationsData.length === 0) {
    notificationList.innerHTML = '<p class="empty-state">No notifications</p>';
    return;
  }
  
  notificationList.innerHTML = '';
  
  notificationsData.forEach(notification => {
    const notifEl = createNotificationItem(notification);
    notificationList.appendChild(notifEl);
  });
}

/**
 * Create notification item from template
 * @param {object} notification - Notification data
 * @returns {HTMLElement} - Notification item element
 */
function createNotificationItem(notification) {
  const clone = notificationItemTemplate.content.cloneNode(true);
  
  clone.getElementById('notifTitle').textContent = notification.title;
  clone.getElementById('notifMessage').textContent = notification.message;
  
  // Format time
  const createdDate = new Date(notification.createdAt);
  const timeAgo = getTimeAgo(createdDate);
  clone.getElementById('notifTime').textContent = timeAgo;
  
  // Close button
  const closeBtn = clone.getElementById('notifClose');
  closeBtn.addEventListener('click', async () => {
    await handleDeleteNotification(notification.notificationId);
  });
  
  return clone;
}

/**
 * Format time ago (e.g., "2 hours ago")
 * @param {Date} date - Date object
 * @returns {string} - Formatted time string
 */
function getTimeAgo(date) {
  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);
  
  const intervals = {
    year: 31536000,
    month: 2592000,
    week: 604800,
    day: 86400,
    hour: 3600,
    minute: 60
  };
  
  for (const [key, value] of Object.entries(intervals)) {
    const interval = Math.floor(seconds / value);
    if (interval >= 1) {
      return `${interval} ${key}${interval > 1 ? 's' : ''} ago`;
    }
  }
  
  return 'just now';
}

/**
 * Handle delete notification
 * @param {string} notificationId - Notification ID
 */
async function handleDeleteNotification(notificationId) {
  try {
    const response = await apiDelete(`/notifications/${notificationId}`);
    
    if (response.success) {
      // Remove from UI
      notificationsData = notificationsData.filter(n => n.notificationId !== notificationId);
      renderNotifications();
      loadNotifications(); // Refresh badge count
    }
  } catch (error) {
    console.error('Error deleting notification:', error);
  }
}

/**
 * Handle view group
 * @param {string} groupId - Group ID
 */
function handleViewGroup(groupId) {
  window.location.href = `/groups/${groupId}`;
}

/**
 * Handle create group
 */
function handleCreateGroup() {
  window.location.href = '/groups/create';
}

/**
 * Handle logout
 */
async function handleLogout() {
  try {
    const { accessToken } = getAuthTokens();
    
    // Call logout API
    await apiPost('/auth/logout', {});
    
  } catch (error) {
    console.error('Error during logout:', error);
  } finally {
    // Clear auth data
    clearAuthData();
    
    // Redirect to signin
    window.location.href = '../signin';
  }
}

/**
 * Show/hide loading spinner
 * @param {boolean} show - Whether to show spinner
 */
function showLoadingSpinner(show) {
  loadingSpinner.style.display = show ? 'flex' : 'none';
}

/**
 * Show error message
 * @param {string} message - Error message
 */
function showError(message) {
  alert(message); // In production, use a toast notification
}

/**
 * Event Listeners
 */

// Create Group buttons
createGroupBtn.addEventListener('click', handleCreateGroup);
createGroupBtnSecondary.addEventListener('click', handleCreateGroup);

// Logout button
logoutBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to logout?')) {
    handleLogout();
  }
});

// Notification modal toggle
notificationBtn.addEventListener('click', () => {
  const isVisible = notificationModal.style.display === 'block';
  notificationModal.style.display = isVisible ? 'none' : 'block';
});

closeNotificationModal.addEventListener('click', () => {
  notificationModal.style.display = 'none';
});

// Profile modal toggle
profileBtn.addEventListener('click', () => {
  const isVisible = profileModal.style.display === 'block';
  profileModal.style.display = isVisible ? 'none' : 'block';
});

closeProfileModal.addEventListener('click', () => {
  profileModal.style.display = 'none';
});

// Dashboard settings button
document.getElementById('dashboardButton').addEventListener('click', () => {
  profileModal.style.display = 'none';
  // TODO: Navigate to profile settings page
  // window.location.href = '/profile/settings';
});

// Close modals when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.notification-modal') && 
      !e.target.closest('.notification-btn')) {
    notificationModal.style.display = 'none';
  }
  
  if (!e.target.closest('.profile-modal') && 
      !e.target.closest('.profile-btn')) {
    profileModal.style.display = 'none';
  }
});

/**
 * Auto-refresh notifications every 30 seconds
 */
setInterval(() => {
  loadNotifications();
}, 30000);

/**
 * Initialize Dashboard
 */
function initializeDashboard() {
  // Check authentication
  if (!checkAuthentication()) {
    return;
  }
  
  // Load user profile
  loadUserProfile();
  
  // Load dashboard data
  loadDashboard();
}

// Start on page load
window.addEventListener('load', initializeDashboard);

console.log('Dashboard page loaded');