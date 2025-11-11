// Profile Modal Logic
const ProfileModal = {
    currentUser: null,
    userStats: null,

    init() {
        this.currentUser = Storage.getUser();
        if (!this.currentUser) {
            window.location.href = 'signin.html';
            return;
        }

        this.attachEventListeners();
        this.loadUserProfile();
    },

    open() {
        document.getElementById('profileModal').classList.add('show');
        this.loadUserProfile();
    },

    close() {
        document.getElementById('profileModal').classList.remove('show');
    },

    attachEventListeners() {
        // Close button
        document.getElementById('closeProfileModal')?.addEventListener('click', () => this.close());

        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Avatar upload
        document.getElementById('avatarUpload')?.addEventListener('change', (e) => this.handleAvatarUpload(e));

        // Form submissions
        document.getElementById('personalInfoForm')?.addEventListener('submit', (e) => this.updatePersonalInfo(e));
        document.getElementById('accountDetailsForm')?.addEventListener('submit', (e) => this.updateAccountDetails(e));
        document.getElementById('securityForm')?.addEventListener('submit', (e) => this.updatePassword(e));

        // Logout
        document.getElementById('logoutBtn')?.addEventListener('click', () => this.logout());

        // Delete account
        document.getElementById('deleteAccountBtn')?.addEventListener('click', () => this.openDeleteModal());
        document.getElementById('closeDeleteModal')?.addEventListener('click', () => this.closeDeleteModal());
        document.getElementById('cancelDeleteBtn')?.addEventListener('click', () => this.closeDeleteModal());
        document.getElementById('confirmDeleteBtn')?.addEventListener('click', () => this.deleteAccount());
        
        // Delete confirmation input
        document.getElementById('deleteConfirmInput')?.addEventListener('input', (e) => {
            const btn = document.getElementById('confirmDeleteBtn');
            btn.disabled = e.target.value !== 'DELETE';
        });

        // Close modal on outside click
        document.getElementById('profileModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'profileModal') {
                this.close();
            }
        });
    },

    async loadUserProfile() {
        this.showLoading(true);

        try {
            // Load user data
            const userResponse = await API.get(`/auth/profile`);
            if (userResponse.success) {
                this.currentUser = userResponse.data;
                Storage.setUser(this.currentUser);
                this.renderProfile();
            }

            // Load user statistics
            const statsResponse = await API.get(`../dashboard`);
            if (statsResponse.success) {
                this.userStats = statsResponse.data;
                this.renderStats();
            }

        } catch (error) {
            console.error('Error loading profile:', error);
            this.showNotification('Failed to load profile data', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    renderProfile() {
        const user = this.currentUser;

        // Header
        document.getElementById('profileName').textContent = user.fullName;
        document.getElementById('profileEmail').textContent = user.email;

        // Avatar
        if (user.profilePicture) {
            document.getElementById('profileAvatar').src = user.profilePicture;
            document.getElementById('profileAvatar').classList.add('show');
            document.getElementById('avatarPlaceholder').style.display = 'none';
        } else {
            const initials = user.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
            document.getElementById('avatarInitials').textContent = initials;
            document.getElementById('avatarPlaceholder').style.display = 'flex';
            document.getElementById('profileAvatar').classList.remove('show');
        }

        // Personal Info Form
        document.getElementById('fullName').value = user.fullName || '';
        document.getElementById('email').value = user.email || '';
        document.getElementById('phone').value = user.phone || '';
        document.getElementById('emergencyContact').value = user.emergencyContact || '';

        // Account Details
        document.getElementById('payoutAccount').value = user.preferredPayoutAccount || '';
        document.getElementById('userId').textContent = user.userId || '-';
        document.getElementById('memberSince').textContent = this.formatDate(user.createdAt);
        document.getElementById('accountStatus').textContent = user.isActive ? 'Active' : 'Inactive';
    },

    renderStats() {
        if (!this.userStats) return;

        document.getElementById('adminGroupsCount').textContent = this.userStats.adminGroupsCount || 0;
        document.getElementById('memberGroupsCount').textContent = this.userStats.memberGroupsCount || 0;
        document.getElementById('totalContributions').textContent = `₹${(this.userStats.totalContributions || 0).toLocaleString()}`;
        document.getElementById('payoutsReceived').textContent = this.userStats.payoutsReceived || 0;
    },

    async handleAvatarUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file
        if (!file.type.startsWith('image/')) {
            this.showNotification('Please select an image file', 'error');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            this.showNotification('Image size should be less than 5MB', 'error');
            return;
        }

        this.showLoading(true);

        try {
            const formData = new FormData();
            formData.append('profilePicture', file);

            const response = await API.postFormData('/auth/update-avatar', formData);
            
            if (response.success) {
                this.showNotification('Profile picture updated successfully', 'success');
                this.currentUser.profilePicture = response.data.profilePicture;
                Storage.setUser(this.currentUser);
                this.renderProfile();
            } else {
                this.showNotification(response.message || 'Failed to upload image', 'error');
            }
        } catch (error) {
            console.error('Error uploading avatar:', error);
            this.showNotification('Failed to upload profile picture', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    async updatePersonalInfo(e) {
        e.preventDefault();
        this.showLoading(true);

        try {
            const formData = {
                fullName: document.getElementById('fullName').value.trim(),
                email: document.getElementById('email').value.trim(),
                phone: document.getElementById('phone').value.trim(),
                emergencyContact: document.getElementById('emergencyContact').value.trim()
            };

            // Validate
            if (!Validators.validateName(formData.fullName)) {
                this.showNotification('Please enter a valid name', 'error');
                this.showLoading(false);
                return;
            }

            if (!Validators.validateEmail(formData.email)) {
                this.showNotification('Please enter a valid email', 'error');
                this.showLoading(false);
                return;
            }

            if (!Validators.validatePhone(formData.phone)) {
                this.showNotification('Please enter a valid 10-digit phone number', 'error');
                this.showLoading(false);
                return;
            }

            const response = await API.put('/auth/update-profile', formData);
            
            if (response.success) {
                this.showNotification('Profile updated successfully', 'success');
                this.currentUser = { ...this.currentUser, ...formData };
                Storage.setUser(this.currentUser);
                this.renderProfile();
            } else {
                this.showNotification(response.message || 'Failed to update profile', 'error');
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            this.showNotification('Failed to update profile', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    async updateAccountDetails(e) {
        e.preventDefault();
        this.showLoading(true);

        try {
            const formData = {
                preferredPayoutAccount: document.getElementById('payoutAccount').value.trim()
            };

            const response = await API.put('/auth/update-account', formData);
            
            if (response.success) {
                this.showNotification('Account details updated successfully', 'success');
                this.currentUser.preferredPayoutAccount = formData.preferredPayoutAccount;
                Storage.setUser(this.currentUser);
            } else {
                this.showNotification(response.message || 'Failed to update account', 'error');
            }
        } catch (error) {
            console.error('Error updating account:', error);
            this.showNotification('Failed to update account details', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    async updatePassword(e) {
        e.preventDefault();
        this.showLoading(true);

        try {
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmPassword').value;

            // Validate
            if (!Validators.validatePassword(newPassword)) {
                this.showNotification('Password must be at least 8 characters with letters and numbers', 'error');
                this.showLoading(false);
                return;
            }

            if (newPassword !== confirmPassword) {
                this.showNotification('New passwords do not match', 'error');
                this.showLoading(false);
                return;
            }

            const response = await API.put('/auth/change-password', {
                currentPassword,
                newPassword
            });
            
            if (response.success) {
                this.showNotification('Password updated successfully', 'success');
                document.getElementById('securityForm').reset();
            } else {
                this.showNotification(response.message || 'Failed to update password', 'error');
            }
        } catch (error) {
            console.error('Error updating password:', error);
            this.showNotification('Failed to update password', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    openDeleteModal() {
        document.getElementById('deleteConfirmModal').classList.add('show');
        document.getElementById('deleteConfirmInput').value = '';
        document.getElementById('confirmDeleteBtn').disabled = true;
    },

    closeDeleteModal() {
        document.getElementById('deleteConfirmModal').classList.remove('show');
    },

    async deleteAccount() {
        this.closeDeleteModal();
        this.showLoading(true);

        try {
            const response = await API.delete('/auth/delete-account');
            
            if (response.success) {
                this.showNotification('Account deleted successfully', 'success');
                setTimeout(() => {
                    Storage.clearAuth();
                    window.location.href = 'signin.html';
                }, 2000);
            } else {
                this.showNotification(response.message || 'Failed to delete account', 'error');
                this.showLoading(false);
            }
        } catch (error) {
            console.error('Error deleting account:', error);
            this.showNotification('Failed to delete account', 'error');
            this.showLoading(false);
        }
    },

    logout() {
        if (confirm('Are you sure you want to logout?')) {
            Storage.clearAuth();
            window.location.href = 'signin.html';
        }
    },

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.add('active');
    },

    formatDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            month: 'long', 
            day: 'numeric',
            year: 'numeric' 
        });
    },

    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (show) {
            overlay.classList.add('show');
        } else {
            overlay.classList.remove('show');
        }
    },

    showNotification(message, type = 'info') {
        // Simple notification - can be enhanced with toast library
        alert(message);
    }
};

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    ProfileModal.init();
});

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProfileModal;
}