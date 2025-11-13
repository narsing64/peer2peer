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
  apiDelete,
  clearAuthData,
  getAuthTokens,
  isAuthenticated,
  getStorageValue,
  removeStorageValue
} from '../shared/api.js';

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
let pendingInvitations = [];
let notificationsData = [];

/**
 * Check authentication and redirect if needed
 */
function checkAuthentication() {
  if (!isAuthenticated()) {
    window.location.href = 'signin.html';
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
    const response = await apiGet('/dashboard');
    
    if (response.success) {
      adminGroups = response.data?.adminGroups || [];
      memberGroups = response.data?.memberGroups || [];
      pendingInvitations = response.data?.pendingInvitations || [];
      
      renderPendingInvitations();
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
 * Render pending invitations
 */
function renderPendingInvitations() {
  const section = document.getElementById('pendingInvitationsSection');
  const container = document.getElementById('pendingInvitationsList');

  if (!pendingInvitations || pendingInvitations.length === 0) {
    if (section) section.style.display = 'none';
    return;
  }

  if (section) section.style.display = 'block';
  if (!container) return;

  container.innerHTML = pendingInvitations.map(invitation => `
    <div class="invitation-card" data-group-id="${invitation.groupId._id}" style="background: #fff; border: 2px solid #4CAF50; border-radius: 8px; padding: 16px; margin-bottom: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
      <div class="invitation-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <h4 style="margin: 0; color: #333;">${invitation.groupId.groupName}</h4>
        <span class="invitation-badge" style="background: #4CAF50; color: white; padding: 4px 12px; border-radius: 12px; font-size: 12px;">New</span>
      </div>
      <div class="invitation-body" style="margin-bottom: 12px;">
        <p style="margin: 4px 0;"><strong>Monthly Contribution:</strong> ${invitation.groupId.currency}${invitation.groupId.monthlyContribution}</p>
        <p style="margin: 4px 0;"><strong>Admin:</strong> ${invitation.groupId.adminId?.fullName || 'Admin'}</p>
      </div>
      <div class="invitation-actions" style="display: flex; gap: 8px; justify-content: flex-end;">
        <button class="btn-danger btn-small" onclick="handleRejectInvitation('${invitation.groupId._id}')" style="padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; background: #f44336; color: white;">Reject</button>
        <button class="btn-primary btn-small" onclick="handleAcceptInvitation('${invitation.groupId._id}')" style="padding: 8px 16px; border: none; border-radius: 4px; cursor: pointer; background: #4CAF50; color: white;">Accept</button>
      </div>
    </div>
  `).join('');
}

/**
 * Handle accepting an invitation
 */
async function handleAcceptInvitation(groupId) {
  try {
    // Get user info from storage
    const fullName = getStorageValue('userFullName') || 'User';
    const phone = getStorageValue('userPhone') || '';
    const email = getStorageValue('userEmail') || '';
    
    const response = await apiPost(`/groups/${groupId}/accept`, {
      fullName: fullName,
      contact: phone,
      preferredPayoutAccount: email || 'Not set',
      emergencyContact: phone || 'Not set'
    });
    
    if (response.success) {
      showNotification('Invitation accepted! Welcome to the group.', 'success');
      // Reload dashboard to update groups
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    }
  } catch (error) {
    showNotification('Failed to accept invitation: ' + error.message, 'error');
  }
}

/**
 * Handle rejecting an invitation
 */
async function handleRejectInvitation(groupId) {
  if (!confirm('Are you sure you want to reject this invitation?')) {
    return;
  }
  
  try {
    const response = await apiPost(`/groups/${groupId}/reject`);
    if (response.success) {
      showNotification('Invitation rejected', 'success');
      // Remove from UI
      pendingInvitations = pendingInvitations.filter(inv => inv.groupId._id !== groupId);
      renderPendingInvitations();
    }
  } catch (error) {
    showNotification('Failed to reject invitation: ' + error.message, 'error');
  }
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
  // Display member count excluding admin - groupSize represents max members excluding admin
  // memberCount is the actual count, groupSize is the maximum
  const memberCount = group.memberCount !== undefined ? group.memberCount : 0;
  clone.getElementById('cardMemberCount').textContent = `${memberCount}/${group.groupSize || '0'}`;
  clone.getElementById('cardDuration').textContent = group.duration || '0';
  
  // Status badge - use groupStatus from backend, fallback to status for compatibility
  // Also check closedAt to determine if group is closed
  const isClosed = group.closedAt || group.groupStatus === 'completed';
  const groupStatus = isClosed ? 'completed' : (group.groupStatus || group.status || 'active');
  const statusEl = clone.querySelector('.group-status');
  // Format status display - capitalize first letter
  const statusDisplay = groupStatus === 'completed' ? 'Completed' : 
                        groupStatus === 'suspended' ? 'Suspended' : 
                        'Active';
  statusEl.textContent = statusDisplay;
  statusEl.classList.add(groupStatus);
  
  // View Details button
  const viewBtn = clone.getElementById('cardViewBtn');
  viewBtn.addEventListener('click', () => {
    handleViewGroup(group._id || group.groupId);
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
      notificationsData = response.data?.notifications || [];
      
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
  window.location.href = `groupDetail.html?id=${groupId}`;
}

/**
 * Handle create group
 */
function handleCreateGroup() {
  window.location.href = 'createGroup.html';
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
    window.location.href = 'signin.html';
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

function showNotification(message, type = 'success') {
  // Simple notification - in production, use a toast library
  if (type === 'success') {
    alert('✅ ' + message);
  } else {
    alert('❌ ' + message);
  }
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

// Make functions globally accessible for onclick handlers
window.handleAcceptInvitation = handleAcceptInvitation;
window.handleRejectInvitation = handleRejectInvitation;

// Start on page load
window.addEventListener('load', initializeDashboard);

console.log('Dashboard page loaded');