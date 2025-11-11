// Header Component Logic
const HeaderComponent = {
    currentUser: null,
    notificationCount: 0,

    init() {
        this.currentUser = Storage.getUser();
        if (!this.currentUser) {
            return;
        }

        this.renderUserInfo();
        this.attachEventListeners();
        this.highlightActivePage();
        this.loadNotificationCount();
    },

    renderUserInfo() {
        const user = this.currentUser;

        // Header user name
        document.getElementById('headerUserName').textContent = user.fullName.split(' ')[0];

        // Header avatar
        const initials = user.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        document.getElementById('headerInitials').textContent = initials;

        // Dropdown user info
        document.getElementById('dropdownUserName').textContent = user.fullName;
        document.getElementById('dropdownUserEmail').textContent = user.email;
    },

    attachEventListeners() {
        // User profile dropdown toggle
        document.getElementById('userProfileBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleProfileDropdown();
        });

        // Notification dropdown toggle
        document.getElementById('notificationBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleNotificationDropdown();
        });

        // Mobile menu toggle
        document.getElementById('mobileMenuBtn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleMobileMenu();
        });

        // Profile modal trigger
        document.getElementById('viewProfileBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.openProfileModal();
        });

        document.getElementById('mobileProfileBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.openProfileModal();
            this.closeMobileMenu();
        });

        // Logout
        document.getElementById('headerLogoutBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        document.getElementById('mobileLogoutBtn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        // Close dropdowns when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.user-profile-wrapper')) {
                this.closeProfileDropdown();
            }
            if (!e.target.closest('.notification-wrapper')) {
                this.closeNotificationDropdown();
            }
        });

        // Close mobile menu when clicking nav links
        document.querySelectorAll('.mobile-nav-link').forEach(link => {
            if (!link.id.includes('Profile') && !link.id.includes('Logout')) {
                link.addEventListener('click', () => this.closeMobileMenu());
            }
        });
    },

    highlightActivePage() {
        const currentPath = window.location.pathname;
        const fileName = currentPath.split('/').pop();

        // Remove active class from all nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active-page');
        });

        // Add active class to current page
        if (fileName.includes('dashboard')) {
            document.querySelector('[data-page="dashboard"]')?.classList.add('active-page');
        } else if (fileName.includes('groupList') || fileName.includes('groupDetail')) {
            document.querySelector('[data-page="groups"]')?.classList.add('active-page');
        } else if (fileName.includes('createGroup')) {
            document.querySelector('[data-page="create"]')?.classList.add('active-page');
        }
    },

    async loadNotificationCount() {
        try {
            const response = await API.get('/notifications?unreadOnly=true');
            if (response.success && response.data) {
                this.notificationCount = response.data.length || 0;
                this.updateNotificationBadge();
            }
        } catch (error) {
            console.error('Error loading notification count:', error);
        }
    },

    updateNotificationBadge() {
        const badge = document.getElementById('notificationBadge');
        if (this.notificationCount > 0) {
            badge.textContent = this.notificationCount > 99 ? '99+' : this.notificationCount;
            badge.style.display = 'block';
        } else {
            badge.style.display = 'none';
        }
    },

    toggleProfileDropdown() {
        const dropdown = document.getElementById('profileDropdown');
        const isVisible = dropdown.style.display === 'block';
        
        this.closeNotificationDropdown();
        dropdown.style.display = isVisible ? 'none' : 'block';
    },

    closeProfileDropdown() {
        document.getElementById('profileDropdown').style.display = 'none';
    },

    toggleNotificationDropdown() {
        const dropdown = document.getElementById('notificationDropdown');
        const isVisible = dropdown.style.display === 'block';
        
        this.closeProfileDropdown();
        
        if (!isVisible) {
            this.loadNotifications();
            dropdown.style.display = 'block';
        } else {
            dropdown.style.display = 'none';
        }
    },

    closeNotificationDropdown() {
        document.getElementById('notificationDropdown').style.display = 'none';
    },

    async loadNotifications() {
        const dropdown = document.getElementById('notificationDropdown');
        dropdown.innerHTML = '<div style="padding: 20px; text-align: center;">Loading...</div>';

        try {
            const response = await API.get('/notifications?limit=5');
            if (response.success && response.data && response.data.length > 0) {
                this.renderNotifications(response.data);
            } else {
                dropdown.innerHTML = '<div style="padding: 20px; text-align: center; color: #6b7280;">No notifications</div>';
            }
        } catch (error) {
            console.error('Error loading notifications:', error);
            dropdown.innerHTML = '<div style="padding: 20px; text-align: center; color: #ef4444;">Failed to load</div>';
        }
    },

    renderNotifications(notifications) {
        const dropdown = document.getElementById('notificationDropdown');
        
        let html = '<div style="min-width: 320px; max-width: 400px;">';
        html += '<div style="padding: 15px; border-bottom: 1px solid #e5e7eb; font-weight: 700;">Notifications</div>';
        
        notifications.forEach(notif => {
            const isUnread = !notif.isRead;
            html += `
                <div style="padding: 15px; border-bottom: 1px solid #f3f4f6; cursor: pointer; ${isUnread ? 'background: #f0f9ff;' : ''}" 
                     onclick="HeaderComponent.markAsRead('${notif.notificationId}')">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                        <strong style="color: #1f2937; font-size: 14px;">${notif.title}</strong>
                        ${isUnread ? '<span style="width: 8px; height: 8px; background: #3b82f6; border-radius: 50%;"></span>' : ''}
                    </div>
                    <p style="color: #6b7280; font-size: 13px; margin: 5px 0;">${notif.message}</p>
                    <small style="color: #9ca3af; font-size: 12px;">${this.formatNotificationTime(notif.createdAt)}</small>
                </div>
            `;
        });
        
        html += '<div style="padding: 12px; text-align: center; border-top: 1px solid #e5e7eb;">';
        html += '<a href="#" style="color: #667eea; font-weight: 600; text-decoration: none; font-size: 14px;">View All</a>';
        html += '</div></div>';
        
        dropdown.innerHTML = html;
    },

    async markAsRead(notificationId) {
        try {
            await API.put(`/notifications/${notificationId}/read`);
            this.loadNotificationCount();
            this.loadNotifications();
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    },

    formatNotificationTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    },

    toggleMobileMenu() {
        const menu = document.getElementById('mobileNav');
        const isVisible = menu.style.display === 'block';
        menu.style.display = isVisible ? 'none' : 'block';
    },

    closeMobileMenu() {
        document.getElementById('mobileNav').style.display = 'none';
    },

    openProfileModal() {
        this.closeProfileDropdown();
        
        // Check if ProfileModal is available
        if (typeof ProfileModal !== 'undefined' && ProfileModal.open) {
            ProfileModal.open();
        } else {
            // Fallback - load profile modal page
            window.location.href = 'profileModal.html';
        }
    },

    logout() {
        if (confirm('Are you sure you want to logout?')) {
            Storage.clearAuth();
            window.location.href = 'signin.html';
        }
    },

    // Refresh notifications periodically
    startNotificationPolling(intervalMs = 60000) {
        setInterval(() => {
            this.loadNotificationCount();
        }, intervalMs);
    }
};

// Initialize header when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    HeaderComponent.init();
    
    // Start polling for notifications every minute
    HeaderComponent.startNotificationPolling(60000);
});

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = HeaderComponent;
}