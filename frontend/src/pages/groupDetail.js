// Group Detail Page Logic
import { isAuthenticated, getStorageValue, apiGet, apiPost, apiPut } from '../shared/api.js';
import { API_BASE_URL } from '../shared/constants.js';

// Derive backend URL from API_BASE_URL (remove '/api' suffix)
const BACKEND_URL = API_BASE_URL.replace('/api', '');

const GroupDetailPage = {
    groupId: null,
    groupData: null,
    currentUser: null,
    isAdmin: false,
    selectedMonth: 0,

    init() {
        this.groupId = this.getGroupIdFromURL();
        if (!this.groupId) {
            window.location.href = 'groupList.html';
            return;
        }

        if (!isAuthenticated()) {
            window.location.href = 'signin.html';
            return;
        }

        this.currentUser = {
            userId: getStorageValue('userId'),
            email: getStorageValue('userEmail'),
            fullName: getStorageValue('userFullName')
        };

        this.attachEventListeners();
        this.loadGroupDetails();
    },

    getGroupIdFromURL() {
        const params = new URLSearchParams(window.location.search);
        return params.get('groupId') || params.get('id');
    },

    attachEventListeners() {
        // Tab navigation
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Month navigation
        document.getElementById('prevMonth')?.addEventListener('click', () => this.changeMonth(-1));
        document.getElementById('nextMonth')?.addEventListener('click', () => this.changeMonth(1));

        // Action buttons
        document.getElementById('inviteMembersBtn')?.addEventListener('click', () => this.inviteMembers());
        document.getElementById('submitPaymentBtn')?.addEventListener('click', () => this.openPaymentModal());
        document.getElementById('fileDisputeBtn')?.addEventListener('click', () => this.openDisputeModal());

        // Modal close buttons
        document.getElementById('closePaymentModal')?.addEventListener('click', () => this.closeModal('paymentModal'));
        document.getElementById('closeDisputeModal')?.addEventListener('click', () => this.closeModal('disputeModal'));
        document.getElementById('cancelPayment')?.addEventListener('click', () => this.closeModal('paymentModal'));
        document.getElementById('cancelDispute')?.addEventListener('click', () => this.closeModal('disputeModal'));

        // Form submissions
        document.getElementById('paymentForm')?.addEventListener('submit', (e) => this.submitPayment(e));
        document.getElementById('disputeForm')?.addEventListener('submit', (e) => this.submitDispute(e));
    },

    async loadGroupDetails() {
        this.showLoading(true);
        try {
            const response = await apiGet(`/groups/${this.groupId}`);
            if (response.success) {
                this.groupData = response.data.group;
                // Add current month payments to groupData for progress calculation
                this.groupData.currentMonthPayments = response.data.currentMonthPayments || [];
                this.isAdmin = this.groupData.adminId === this.currentUser.userId || 
                               this.groupData.adminId._id === this.currentUser.userId;
                this.renderGroupDetails();
                // Members are included in the group details response
                if (response.data.members) {
                    this.renderMembers(response.data.members);
                }
                this.loadPayments();
                this.loadPayouts();
                this.loadDisputes();
            } else {
                this.showNotification('Error loading group details', 'error');
            }
        } catch (error) {
            console.error('Error loading group:', error);
            this.showNotification('Failed to load group details', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    renderGroupDetails() {
        const group = this.groupData;

        // Header
        document.getElementById('groupName').textContent = group.groupName;
        document.getElementById('groupStatus').textContent = group.groupStatus;
        document.getElementById('groupStatus').className = `badge ${group.groupStatus}`;
        document.getElementById('adminName').textContent = group.adminId?.fullName || group.adminName || 'Admin';
        document.getElementById('memberCount').textContent = `${group.currentMemberCount || 0}/${group.groupSize}`;
        document.getElementById('contribution').textContent = `${group.currency}${group.monthlyContribution}`;

        // Show admin actions
        if (this.isAdmin) {
            document.getElementById('adminActions').style.display = 'flex';
            document.getElementById('inviteBtn').style.display = 'inline-flex';
        }

        // Overview tab
        document.getElementById('duration').textContent = `${group.duration} months`;
        document.getElementById('startDate').textContent = this.formatDate(group.startMonth);
        document.getElementById('currentMonth').textContent = `Month ${group.currentPayoutMonth + 1} of ${group.duration}`;
        document.getElementById('paymentWindow').textContent = group.paymentWindow 
            ? `1st - ${group.paymentWindow.endDay}th` 
            : 'Not set';
        document.getElementById('turnPolicy').textContent = this.formatTurnPolicy(group.turnOrderPolicy);
        document.getElementById('penalty').textContent = `${group.currency}${group.penaltyRules || 0}`;

        // Current payout
        this.renderCurrentPayout();

        // Turn order
        this.renderTurnOrder();
    },

    renderCurrentPayout() {
        const group = this.groupData;
        const recipient = group.currentPayoutRecipientId || group.currentPayoutRecipient;

        if (recipient) {
            const fullName = recipient.fullName || 'Unknown';
            const contact = recipient.email || recipient.contact || 'N/A';
            
            document.getElementById('recipientAvatar').textContent = fullName.charAt(0);
            document.getElementById('recipientName').textContent = fullName;
            document.getElementById('recipientContact').textContent = contact;
        } else {
            document.getElementById('recipientName').textContent = 'Not Yet Determined';
            document.getElementById('recipientContact').textContent = '-';
        }

        const expectedPot = group.monthlyContribution * (group.groupSize - 1);
        document.getElementById('potAmount').textContent = `${group.currency}${expectedPot.toLocaleString()}`;

        // Progress
        const paidCount = group.currentMonthPayments?.filter(p => p.status === 'paid' || p.status === 'approved').length || 0;
        const totalMembers = group.groupSize - 1;
        const progress = (paidCount / totalMembers) * 100;

        document.getElementById('paymentProgress').style.width = `${progress}%`;
        document.getElementById('progressText').textContent = `${paidCount} of ${totalMembers} members paid`;
    },

    renderTurnOrder() {
        const turnList = document.getElementById('turnList');
        const turnOrder = this.groupData.turnOrder || [];

        if (turnOrder.length === 0) {
            turnList.innerHTML = '<p class="empty-state">Turn order not yet finalized</p>';
            return;
        }

        turnList.innerHTML = turnOrder.map((member, idx) => {
            const isCompleted = idx < this.groupData.currentPayoutMonth;
            const isCurrent = idx === this.groupData.currentPayoutMonth;
            const statusClass = isCompleted ? 'completed' : isCurrent ? 'current' : '';
            const statusText = isCompleted ? 'Received' : isCurrent ? 'Current' : 'Pending';

            // Handle cases where member might be undefined or not fully populated
            const fullName = member?.fullName || 'Unknown Member';
            const contact = member?.contact || member?.email || 'N/A';

            return `
                <div class="turn-item ${statusClass}">
                    <div class="turn-number">${idx + 1}</div>
                    <div class="turn-member">
                        <strong>${fullName}</strong>
                        <span>${contact}</span>
                    </div>
                    <span class="turn-status ${statusText.toLowerCase()}">${statusText}</span>
                </div>
            `;
        }).join('');
    },

    async loadMembers() {
        // Members are loaded with group details, no separate endpoint needed
        // This method is kept for compatibility but does nothing
    },

    renderMembers(members) {
        const membersList = document.getElementById('membersList');

        if (members.length === 0) {
            membersList.innerHTML = '<p class="empty-state">No members yet</p>';
            return;
        }

        membersList.innerHTML = members.map(member => `
            <div class="member-card">
                <div class="member-header">
                    <div class="member-avatar">${member.fullName.charAt(0)}</div>
                    <div class="member-info">
                        <h4>${member.fullName}</h4>
                        <span class="role-badge">${member.role === 'admin' ? 'Admin' : 'Member'}</span>
                    </div>
                </div>
                <div class="member-details">
                    <div><strong>Contact:</strong> ${member.contact}</div>
                    <div><strong>Status:</strong> ${member.joinStatus}</div>
                    <div><strong>Joined:</strong> ${this.formatDate(member.joinDate)}</div>
                    ${member.preferredPayoutAccount ? `<div><strong>Payout Account:</strong> ${member.preferredPayoutAccount}</div>` : ''}
                </div>
            </div>
        `).join('');
    },

    async loadPayments() {
        try {
            const response = await apiGet(`/payments/${this.groupId}/${this.selectedMonth}`);
            if (response.success) {
                this.renderPayments(response.data);
                this.updatePaymentActions();
            }
        } catch (error) {
            // It's normal to not have payments for every cycle yet
            if (error.status === 404) {
                this.renderPayments([]);
                this.updatePaymentActions();
            } else {
                console.error('Error loading payments:', error);
            }
        }
    },

    renderPayments(payments) {
        const paymentsList = document.getElementById('paymentsList');

        if (payments.length === 0) {
            paymentsList.innerHTML = '<p class="empty-state">No payments for this month</p>';
            return;
        }

        paymentsList.innerHTML = payments.map(payment => `
            <div class="payment-card">
                <div class="payment-info">
                    <h4>${payment.memberName}</h4>
                    <div class="payment-meta">
                        <span>Amount: ${this.groupData.currency}${payment.amount}</span>
                        ${payment.penalty > 0 ? `<span style="color: #ef4444;">Penalty: ${this.groupData.currency}${payment.penalty}</span>` : ''}
                        ${payment.submissionDate ? `<span>Submitted: ${this.formatDate(payment.submissionDate)}</span>` : ''}
                    </div>
                </div>
                <div class="payment-actions">
                    <span class="payment-status ${payment.status}">${this.formatPaymentStatus(payment.status)}</span>
                    ${this.renderPaymentActions(payment)}
                </div>
            </div>
        `).join('');

        // Attach action button listeners
        this.attachPaymentActionListeners();
    },

    renderPaymentActions(payment) {
        if (!this.isAdmin) return '';

        if (payment.status === 'pending_approval') {
            return `
                <button class="btn btn-success btn-sm" onclick="GroupDetailPage.approvePayment('${payment.paymentId}')">Approve</button>
                <button class="btn btn-danger btn-sm" onclick="GroupDetailPage.rejectPayment('${payment.paymentId}')">Reject</button>
            `;
        }

        if (payment.paymentProofUrl) {
            return `<button class="btn btn-secondary btn-sm" onclick="GroupDetailPage.viewProof('${payment.paymentProofUrl}')">View Proof</button>`;
        }

        return '';
    },

    updatePaymentActions() {
        const submitBtn = document.getElementById('submitPaymentBtn');
        if (!submitBtn) return;

        // Show submit button only for current month and if user hasn't paid
        const canSubmit = this.selectedMonth === this.groupData.currentPayoutMonth && 
                         !this.isAdmin &&
                         this.groupData.groupStatus === 'active';
        
        submitBtn.style.display = canSubmit ? 'inline-flex' : 'none';
    },

    changeMonth(direction) {
        const newMonth = this.selectedMonth + direction;
        if (newMonth < 0 || newMonth >= this.groupData.duration) return;

        this.selectedMonth = newMonth;
        document.getElementById('selectedMonth').textContent = `Month ${newMonth + 1}`;
        document.getElementById('prevMonth').disabled = newMonth === 0;
        document.getElementById('nextMonth').disabled = newMonth === this.groupData.duration - 1;

        this.loadPayments();
    },

    async loadPayouts() {
        try {
            // Get payouts for current cycle
            const response = await apiGet(`/payouts/${this.groupId}/${this.selectedMonth}`);
            if (response.success) {
                this.renderPayouts(response.data);
            }
        } catch (error) {
            // It's normal to not have payouts for every cycle
            if (error.status === 404) {
                this.renderPayouts([]);
            } else {
                console.error('Error loading payouts:', error);
            }
        }
    },

    renderPayouts(payouts) {
        const payoutsList = document.getElementById('payoutsList');

        if (payouts.length === 0) {
            payoutsList.innerHTML = '<p class="empty-state">No payouts yet</p>';
            return;
        }

        console.log('Rendering payouts:', payouts);
        console.log('Is Admin?', this.isAdmin);

        payoutsList.innerHTML = payouts.map(payout => {
            console.log(`Payout status: "${payout.payoutStatus}", isAdmin: ${this.isAdmin}`);
            return `
            <div class="payout-item">
                <div class="payout-header">
                    <h4>Month ${payout.cycleMonth + 1} Payout</h4>
                    <span class="badge ${payout.payoutStatus}">${payout.payoutStatus}</span>
                </div>
                <div class="payout-details">
                    <div class="payout-detail-item">
                        <span class="label">Recipient</span>
                        <span class="value">${payout.recipientName}</span>
                    </div>
                    <div class="payout-detail-item">
                        <span class="label">Amount</span>
                        <span class="value">${this.groupData.currency}${payout.totalPotAmount.toLocaleString()}</span>
                    </div>
                    <div class="payout-detail-item">
                        <span class="label">Date</span>
                        <span class="value">${payout.payoutDate ? this.formatDate(payout.payoutDate) : 'Pending'}</span>
                    </div>
                    ${payout.transactionReference ? `
                    <div class="payout-detail-item">
                        <span class="label">Reference</span>
                        <span class="value">${payout.transactionReference}</span>
                    </div>
                    ` : ''}
                </div>
                ${this.isAdmin && payout.payoutStatus === 'scheduled' ? `
                    <button class="btn btn-success" onclick="GroupDetailPage.completePayout('${payout.payoutId}')">
                        Mark as Completed
                    </button>
                ` : ''}
            </div>
        `;
        }).join('');
    },

    async loadDisputes() {
        try {
            // Admin sees all disputes, members see only their own
            const endpoint = this.isAdmin 
                ? `/disputes/${this.groupId}` 
                : `/disputes/my-disputes/${this.groupId}`;
            
            const response = await apiGet(endpoint);
            if (response.success) {
                this.renderDisputes(response.data);
            }
        } catch (error) {
            // It's normal to not have disputes
            if (error.status === 404 || error.status === 403) {
                this.renderDisputes([]);
            } else {
                console.error('Error loading disputes:', error);
            }
        }
    },

    renderDisputes(disputes) {
        const disputesList = document.getElementById('disputesList');

        if (disputes.length === 0) {
            disputesList.innerHTML = '<p class="empty-state">No disputes filed</p>';
            return;
        }

        disputesList.innerHTML = disputes.map(dispute => `
            <div class="dispute-card">
                <div class="dispute-header">
                    <div>
                        <div class="dispute-type">${this.formatDisputeType(dispute.disputeType)}</div>
                        <div class="dispute-date">${this.formatDate(dispute.createdAt)}</div>
                    </div>
                    <span class="dispute-status ${dispute.status}">${dispute.status.replace('_', ' ')}</span>
                </div>
                <p class="dispute-description">${dispute.description}</p>
                ${dispute.adminResponse ? `
                    <div style="background: #f3f4f6; padding: 12px; border-radius: 8px; margin-top: 10px;">
                        <strong>Admin Response:</strong> ${dispute.adminResponse}
                    </div>
                ` : ''}
                ${this.isAdmin && dispute.status === 'filed' ? `
                    <div class="dispute-actions">
                        <button class="btn btn-success btn-sm" onclick="GroupDetailPage.resolveDispute('${dispute.disputeId}', 'approved')">Approve</button>
                        <button class="btn btn-danger btn-sm" onclick="GroupDetailPage.resolveDispute('${dispute.disputeId}', 'rejected')">Reject</button>
                    </div>
                ` : ''}
            </div>
        `).join('');
    },

    // Modal Management
    openPaymentModal() {
        document.getElementById('paymentAmount').value = this.groupData.monthlyContribution;
        document.getElementById('paymentModal').classList.add('show');
    },

    openDisputeModal() {
        document.getElementById('disputeModal').classList.add('show');
    },

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('show');
    },

    async submitPayment(e) {
        e.preventDefault();
        this.showLoading(true);

        try {
            const formData = new FormData();
            formData.append('groupId', this.groupId);
            formData.append('cycleMonth', this.groupData.currentPayoutMonth);
            formData.append('amount', this.groupData.monthlyContribution);
            formData.append('paymentProof', document.getElementById('paymentProof').files[0]);
            formData.append('notes', document.getElementById('paymentNotes').value);

            const response = await apiPost('/payments', formData);
            
            if (response.success) {
                this.showNotification('Payment submitted successfully', 'success');
                this.closeModal('paymentModal');
                this.loadPayments();
                document.getElementById('paymentForm').reset();
            } else {
                this.showNotification(response.message || 'Failed to submit payment', 'error');
            }
        } catch (error) {
            console.error('Error submitting payment:', error);
            this.showNotification('Failed to submit payment', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    async submitDispute(e) {
        e.preventDefault();
        this.showLoading(true);

        try {
            const formData = new FormData();
            formData.append('groupId', this.groupId);
            formData.append('disputeType', document.getElementById('disputeType').value);
            formData.append('description', document.getElementById('disputeDescription').value);
            formData.append('cycleMonth', this.groupData.currentPayoutMonth);

            const attachment = document.getElementById('disputeAttachment').files[0];
            if (attachment) {
                formData.append('attachment', attachment);
            }

            const response = await apiPost('/disputes', formData);
            
            if (response.success) {
                this.showNotification('Dispute filed successfully', 'success');
                this.closeModal('disputeModal');
                this.loadDisputes();
                document.getElementById('disputeForm').reset();
            } else {
                this.showNotification(response.message || 'Failed to file dispute', 'error');
            }
        } catch (error) {
            console.error('Error filing dispute:', error);
            this.showNotification('Failed to file dispute', 'error');
        } finally {
            this.showLoading(false);
        }
    },

    async approvePayment(paymentId) {
        if (!confirm('Approve this payment?')) return;

        try {
            const response = await apiPut(`/payments/${paymentId}/approve`);
            if (response.success) {
                this.showNotification('Payment approved', 'success');
                this.loadPayments();
                this.loadGroupDetails();
            }
        } catch (error) {
            this.showNotification('Failed to approve payment', 'error');
        }
    },

    async rejectPayment(paymentId) {
        const reason = prompt('Reason for rejection:');
        if (!reason) return;

        try {
            const response = await apiPut(`/payments/${paymentId}/reject`, { reason });
            if (response.success) {
                this.showNotification('Payment rejected', 'success');
                this.loadPayments();
            }
        } catch (error) {
            this.showNotification('Failed to reject payment', 'error');
        }
    },

    async completePayout(payoutId) {
        if (!confirm('Mark this payout as completed?')) return;

        try {
            const response = await apiPut(`/payouts/${payoutId}/complete`);
            if (response.success) {
                this.showNotification('Payout marked as completed', 'success');
                this.loadPayouts();
                this.loadGroupDetails();
            }
        } catch (error) {
            this.showNotification('Failed to complete payout', 'error');
        }
    },

    async resolveDispute(disputeId, resolution) {
        const response = prompt(`Enter admin response for ${resolution}:`);
        if (!response) return;

        try {
            const result = await apiPut(`/disputes/${disputeId}/resolve`, {
                status: resolution,
                adminResponse: response
            });
            
            if (result.success) {
                this.showNotification('Dispute resolved', 'success');
                this.loadDisputes();
            }
        } catch (error) {
            this.showNotification('Failed to resolve dispute', 'error');
        }
    },

    viewProof(url) {
        // If URL is relative (starts with /), prepend backend URL
        const fullUrl = url.startsWith('/') ? `${BACKEND_URL}${url}` : url;
        window.open(fullUrl, '_blank');
    },

    inviteMembers() {
        window.location.href = `groupInvite.html?id=${this.groupId}`;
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

    // Utility Functions
    formatDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    },

    formatTurnPolicy(policy) {
        const policies = {
            'fixed': 'Fixed Order',
            'randomized': 'Randomized',
            'admin_approval': 'Admin Approval'
        };
        return policies[policy] || policy;
    },

    formatPaymentStatus(status) {
        return status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
    },

    formatDisputeType(type) {
        return type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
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
        // Simple notification - can be enhanced with a toast library
        alert(message);
    },

    attachPaymentActionListeners() {
        // Event delegation is handled through onclick attributes in the rendered HTML
    }
};

// Expose GroupDetailPage to global scope for onclick handlers
window.GroupDetailPage = GroupDetailPage;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    GroupDetailPage.init();
});