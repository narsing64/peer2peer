// Import required modules
import { isAuthenticated, getStorageValue, apiGet, apiPost } from '../shared/api.js';

// Group Invite Page Logic
const GroupInvitePage = {
    groupId: null,
    inviteToken: null,
    groupData: null,
    currentUser: null,
    actionType: null,

    init() {
        // Get parameters from URL
        const params = new URLSearchParams(window.location.search);
        this.groupId = params.get('id');
        this.inviteToken = params.get('token');

        // Validate user authentication
        if (!isAuthenticated()) {
            window.location.href = 'signin.html?redirect=' + encodeURIComponent(window.location.href);
            return;
        }

        // Get current user info
        this.currentUser = {
            userId: getStorageValue('userId'),
            email: getStorageValue('userEmail'),
            fullName: getStorageValue('userFullName')
        };

        // Validate invite parameters
        if (!this.groupId) {
            this.showError('Invalid invitation link. Missing group information.');
            return;
        }

        this.attachEventListeners();
        this.loadInviteDetails();
    },

    attachEventListeners() {
        // Action buttons
        document.getElementById('acceptBtn')?.addEventListener('click', () => this.handleAccept());
        document.getElementById('rejectBtn')?.addEventListener('click', () => this.handleReject());

        // Terms checkbox
        document.getElementById('termsCheckbox')?.addEventListener('change', (e) => {
            document.getElementById('acceptBtn').disabled = !e.target.checked;
        });

        // Modal buttons
        document.getElementById('closeModal')?.addEventListener('click', () => this.closeModal());
        document.getElementById('cancelAction')?.addEventListener('click', () => this.closeModal());
        document.getElementById('confirmAction')?.addEventListener('click', () => this.confirmAction());
        document.getElementById('continueBtn')?.addEventListener('click', () => this.navigateToGroup());
        document.getElementById('viewGroupBtn')?.addEventListener('click', () => this.navigateToGroup());
    },

    async loadInviteDetails() {
        this.showLoading();

        try {
            const response = await apiGet(`/groups/${this.groupId}`);
            
            if (!response.success) {
                this.showError(response.message || 'Failed to load invitation details');
                return;
            }

            this.groupData = response.data.group;

            // Check if user is already a member
            const members = response.data.members || [];
            const existingMember = members.find(
                m => m.userId === this.currentUser.userId
            );

            if (existingMember) {
                    if (existingMember.joinStatus === 'accepted') {
                        this.showAlreadyMember();
                        return;
                    }
                }
            }

            this.renderInviteDetails();
            this.showInviteContent();

        } catch (error) {
            console.error('Error loading invite:', error);
            this.showError('Failed to load invitation details. Please try again.');
        }
    },

    renderInviteDetails() {
        const group = this.groupData;

        // Group name
        document.getElementById('groupName').textContent = group.groupName;

        // Detail items
        document.getElementById('adminName').textContent = group.adminName || 'Admin';
        document.getElementById('groupSize').textContent = `${group.groupSize} members`;
        document.getElementById('contribution').textContent = `${group.currency}${group.monthlyContribution}`;
        document.getElementById('duration').textContent = `${group.duration} months`;
        document.getElementById('startDate').textContent = this.formatDate(group.startMonth);
        document.getElementById('penalty').textContent = `${group.currency}${group.penaltyRules}`;

        // Payment details
        document.getElementById('paymentWindow').textContent = `1st - ${group.paymentWindow.endDay}th of each month`;
        document.getElementById('turnPolicy').textContent = this.formatTurnPolicy(group.turnOrderPolicy);

        // Important notes placeholders
        document.getElementById('commitAmount').textContent = `${group.currency}${group.monthlyContribution}`;
        document.getElementById('windowEnd').textContent = `${group.paymentWindow.endDay}th`;
        document.getElementById('penaltyAmount').textContent = `${group.currency}${group.penaltyRules}`;

        // Disable accept button initially (until terms are checked)
        document.getElementById('acceptBtn').disabled = true;
    },

    handleAccept() {
        const termsChecked = document.getElementById('termsCheckbox').checked;
        
        if (!termsChecked) {
            alert('Please accept the terms and conditions to continue.');
            return;
        }

        this.actionType = 'accept';
        this.showConfirmModal(
            'Accept Invitation',
            `Are you sure you want to join "${this.groupData.groupName}"? You will be committing to monthly payments of ${this.groupData.currency}${this.groupData.monthlyContribution} for ${this.groupData.duration} months.`
        );
    },

    handleReject() {
        this.actionType = 'reject';
        this.showConfirmModal(
            'Decline Invitation',
            `Are you sure you want to decline this invitation to join "${this.groupData.groupName}"?`
        );
    },

    async confirmAction() {
        this.closeModal();
        this.showLoading();

        try {
            const endpoint = this.actionType === 'accept' 
                ? `/groups/${this.groupId}/accept`
                : `/groups/${this.groupId}/reject`;

            const response = await apiPost(endpoint, {
                userId: this.currentUser.userId,
                inviteToken: this.inviteToken
            });

            if (response.success) {
                if (this.actionType === 'accept') {
                    this.showSuccessModal();
                } else {
                    window.location.href = 'dashboard.html?message=invite_declined';
                }
            } else {
                alert(response.message || 'Action failed. Please try again.');
                this.showInviteContent();
            }

        } catch (error) {
            console.error('Error processing action:', error);
            alert('Failed to process your response. Please try again.');
            this.showInviteContent();
        }
    },

    showConfirmModal(title, message) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalMessage').textContent = message;
        document.getElementById('confirmModal').classList.add('show');
    },

    showSuccessModal() {
        document.getElementById('successTitle').textContent = 'Welcome to the Group!';
        document.getElementById('successMessage').textContent = 
            `You have successfully joined "${this.groupData.groupName}". You can now view group details and manage your payments.`;
        document.getElementById('successModal').classList.add('show');
    },

    closeModal() {
        document.getElementById('confirmModal').classList.remove('show');
    },

    navigateToGroup() {
        window.location.href = `groupDetail.html?id=${this.groupId}`;
    },

    showLoading() {
        document.getElementById('loadingState').style.display = 'block';
        document.getElementById('inviteContent').style.display = 'none';
        document.getElementById('errorState').style.display = 'none';
        document.getElementById('alreadyMemberState').style.display = 'none';
    },

    showInviteContent() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('inviteContent').style.display = 'block';
        document.getElementById('errorState').style.display = 'none';
        document.getElementById('alreadyMemberState').style.display = 'none';
    },

    showError(message) {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('inviteContent').style.display = 'none';
        document.getElementById('errorState').style.display = 'block';
        document.getElementById('alreadyMemberState').style.display = 'none';
        document.getElementById('errorMessage').textContent = message;
    },

    showAlreadyMember() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('inviteContent').style.display = 'none';
        document.getElementById('errorState').style.display = 'none';
        document.getElementById('alreadyMemberState').style.display = 'block';
    },

    // Utility Functions
    formatDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            month: 'long', 
            year: 'numeric' 
        });
    },

    formatTurnPolicy(policy) {
        const policies = {
            'fixed': 'Fixed Order',
            'randomized': 'Randomized',
            'admin_approval': 'Admin Approval (Based on Disputes)'
        };
        return policies[policy] || policy;
    }
};

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    GroupInvitePage.init();
});