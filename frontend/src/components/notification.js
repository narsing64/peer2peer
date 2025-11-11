// Notification Component Logic
const NotificationComponent = {
    notifications: [],
    currentFilter: 'all',
    currentPage: 1,
    pageSize: 20,
    hasMore: false,

    init() {
        this.attachEventListeners();
    },

    attachEventListeners() {
        // Modal close
        document.getElementById('closeNotificationModal')?.addEventListener('click', () => this.closeModal());

        // Mark all as read
        document.getElementById('markAllReadBtn')?.addEventListener('click', () => this.markAllAsRead());

        // Filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.currentFilter = e.target.dataset.filter;
                this.updateFilterButtons();
                this.currentPage = 1;
                this.loadNotifications();
            });
        });

        // Load more
        document.getElementById('loadMoreBtn')?.addEventListener('click', () => this.loadMore());

        // Close modal on outside click
        document.getElementById('notificationModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'notificationModal') {
                this.closeModal();
            }
        });
    },

    // Toast Notifications
    showToast(title, message, type = 'info', duration = 5000) {
        const container = document.getElementById('notificationContainer');
        if (!container) return;

        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };

        const toast = document.createElement('div');
        toast.className = `toast-notification ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${icons[type] || icons.info}</span>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close">&times;</button>
        `;

        container.appendChild(toast);

        // Close button
        toast.querySelector('.toast-close').addEventListener('click', () => {
            this.removeToast(toast);
        });

        // Auto remove
        setTimeout(() => {
            this.removeToast(toast);
        }, duration);
    },

    removeToast(toast) {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            toast.remove();
        }, 300);
    },

    // Modal
    openModal() {
        document.getElementById('notificationModal').classList.add('show');
        this.currentPage = 1;
        this.loadNotifications();
    },

    closeModal() {
        document.getElementById('notificationModal').classList.remove('show');
    },

    async loadNotifications() {
        const listContainer = document.getElementById('notificationsList');
        listContainer.innerHTML = `
            <div class="loading-state">
                <div class="spinner"></div>
                <p>Loading notifications...</p>
            </div>
        `;

        try {
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: this.pageSize
            });

            if (this.currentFilter !== 'all') {
                params.append('type', this.currentFilter);
            }

            const response = await API.get(`/notifications?${params.toString()}`);
            
            if (response.success) {
                this.notifications = response.data || [];
                this.hasMore = response.pagination?.hasMore || false;
                this.renderNotifications();
            } else {
                this.renderError();
            }
        } catch (error) {
            console.error('Error loading notifications:', error);
            this.renderError();
        }
    },

    renderNotifications() {
        const listContainer = document.getElementById('notificationsList');
        
        if (this.notifications.length === 0) {
            listContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <p>No notifications found</p>
                </div>
            `;
            document.getElementById('loadMoreContainer').style.display = 'none';
            return;
        }

        listContainer.innerHTML = this.notifications.map(notif => this.renderNotificationItem(notif)).join('');

        // Show/hide load more button
        document.getElementById('loadMoreContainer').style.display = this.hasMore ? 'block' : 'none';

        // Attach click handlers
        this.attachNotificationHandlers();
    },

    renderNotificationItem(notif) {
        const isUnread = !notif.isRead;
        const badgeType = this.getNotificationBadge(notif.type);
        
        return `
            <div class="notification-item ${isUnread ? 'unread' : ''}" data-id="${notif.notificationId}">
                <div class="notification-header">
                    <div class="notification-title">${notif.title}</div>
                    <div class="notification-time">${this.formatTime(notif.createdAt)}</div>
                </div>
                <div class="notification-message">${notif.message}</div>
                ${badgeType ? `<span class="notification-badge ${badgeType}">${this.formatBadgeText(badgeType)}</span>` : ''}
                ${this.renderNotificationActions(notif)}
            </div>
        `;
    },

    renderNotificationActions(notif) {
        // Add action buttons based on notification type
        if (notif.type.includes('group_invite')) {
            return `
                <div class="notification-actions">
                    <button class="action-btn primary" onclick="NotificationComponent.handleInviteAction('${notif.relatedId}', 'accept')">Accept</button>
                    <button class="action-btn secondary" onclick="NotificationComponent.handleInviteAction('${notif.relatedId}', 'reject')">Decline</button>
                </div>
            `;
        }
        
        if (notif.type.includes('payment_reminder')) {
            return `
                <div class="notification-actions">
                    <button class="action-btn primary" onclick="NotificationComponent.navigateTo('groupDetail.html?id=${notif.groupId}')">Submit Payment</button>
                </div>
            `;
        }

        return '';
    },

    attachNotificationHandlers() {
        document.querySelectorAll('.notification-item').forEach(item => {
            item.addEventListener('click', (e) => {
                // Don't trigger if clicking action buttons
                if (e.target.classList.contains('action-btn')) return;
                
                const notifId = item.dataset.id;
                this.markAsRead(notifId);
            });
        });
    },

    async markAsRead(notificationId) {
        try {
            await API.put(`/notifications/${notificationId}/read`);
            
            // Update UI
            const item = document.querySelector(`[data-id="${notificationId}"]`);
            if (item) {
                item.classList.remove('unread');
            }

            // Update header badge if exists
            if (typeof HeaderComponent !== 'undefined') {
                HeaderComponent.loadNotificationCount();
            }
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    },

    async markAllAsRead() {
        try {
            const unreadIds = this.notifications
                .filter(n => !n.isRead)
                .map(n => n.notificationId);

            if (unreadIds.length === 0) {
                this.showToast('Info', 'No unread notifications', 'info');
                return;
            }

            await API.put('/notifications/mark-all-read');
            this.showToast('Success', 'All notifications marked as read', 'success');
            this.loadNotifications();

            // Update header badge
            if (typeof HeaderComponent !== 'undefined') {
                HeaderComponent.loadNotificationCount();
            }
        } catch (error) {
            console.error('Error marking all as read:', error);
            this.showToast('Error', 'Failed to mark notifications as read', 'error');
        }
    },

    async loadMore() {
        this.currentPage++;
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        loadMoreBtn.disabled = true;
        loadMoreBtn.textContent = 'Loading...';

        try {
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: this.pageSize
            });

            if (this.currentFilter !== 'all') {
                params.append('type', this.currentFilter);
            }

            const response = await API.get(`/notifications?${params.toString()}`);
            
            if (response.success && response.data) {
                this.notifications = [...this.notifications, ...response.data];
                this.hasMore = response.pagination?.hasMore || false;
                this.renderNotifications();
            }
        } catch (error) {
            console.error('Error loading more notifications:', error);
        } finally {
            loadMoreBtn.disabled = false;
            loadMoreBtn.textContent = 'Load More';
        }
    },

    async handleInviteAction(groupId, action) {
        const endpoint = action === 'accept' 
            ? `/groups/${groupId}/join`
            : `/groups/${groupId}/reject`;

        try {
            const response = await API.post(endpoint);
            if (response.success) {
                this.showToast('Success', `Invitation ${action}ed successfully`, 'success');
                this.loadNotifications();
                
                if (action === 'accept') {
                    setTimeout(() => {
                        window.location.href = `groupDetail.html?id=${groupId}`;
                    }, 1500);
                }
            } else {
                this.showToast('Error', response.message || 'Action failed', 'error');
            }
        } catch (error) {
            console.error('Error handling invite:', error);
            this.showToast('Error', 'Failed to process invitation', 'error');
        }
    },

    navigateTo(url) {
        window.location.href = url;
    },

    updateFilterButtons() {
        document.querySelectorAll('.filter-btn').forEach(btn => {
            if (btn.dataset.filter === this.currentFilter) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    },

    getNotificationBadge(type) {
        if (type.includes('payment')) return 'payment';
        if (type.includes('payout')) return 'payout';
        if (type.includes('group')) return 'group';
        if (type.includes('dispute')) return 'dispute';
        return null;
    },

    formatBadgeText(type) {
        return type.charAt(0).toUpperCase() + type.slice(1);
    },

    formatTime(dateString) {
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
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    },

    renderError() {
        const listContainer = document.getElementById('notificationsList');
        listContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">⚠️</div>
                <p>Failed to load notifications</p>
            </div>
        `;
        document.getElementById('loadMoreContainer').style.display = 'none';
    }
};

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    NotificationComponent.init();
});

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NotificationComponent;
}