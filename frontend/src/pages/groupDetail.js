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
    inviteEmails: [],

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
        document.getElementById('manageGroupBtn')?.addEventListener('click', () => this.manageGroup());
        document.getElementById('submitPaymentBtn')?.addEventListener('click', () => this.openPaymentModal());
        document.getElementById('fileDisputeBtn')?.addEventListener('click', () => this.openDisputeModal());

        // Modal close buttons
        document.getElementById('closePaymentModal')?.addEventListener('click', () => this.closeModal('paymentModal'));
        document.getElementById('closeDisputeModal')?.addEventListener('click', () => this.closeModal('disputeModal'));
        document.getElementById('closeInviteModal')?.addEventListener('click', () => this.closeInviteModal());
        document.getElementById('closeMemberLedgerModal')?.addEventListener('click', () => this.closeModal('memberLedgerModal'));
        document.getElementById('cancelPayment')?.addEventListener('click', () => this.closeModal('paymentModal'));
        document.getElementById('cancelDispute')?.addEventListener('click', () => this.closeModal('disputeModal'));
        document.getElementById('cancelInvite')?.addEventListener('click', () => this.closeInviteModal());

        // Form submissions
        document.getElementById('paymentForm')?.addEventListener('submit', (e) => this.submitPayment(e));
        document.getElementById('disputeForm')?.addEventListener('submit', (e) => this.submitDispute(e));
        document.getElementById('inviteMembersForm')?.addEventListener('submit', (e) => this.submitInviteMembers(e));

        // Invite email management
        document.getElementById('addInviteEmailBtn')?.addEventListener('click', () => this.addInviteEmail());
        document.getElementById('inviteEmail')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.addInviteEmail();
            }
        });

        // New feature buttons
        document.getElementById('exportPDFBtn')?.addEventListener('click', () => this.exportPDF());
        document.getElementById('viewSummaryBtn')?.addEventListener('click', () => this.viewSummary());
    },

    async loadGroupDetails() {
        this.showLoading(true);
        try {
            const response = await apiGet(`/groups/${this.groupId}`);
            if (response.success) {
                this.groupData = response.data.group;
                // Add current month payments to groupData for progress calculation
                this.groupData.currentMonthPayments = response.data.currentMonthPayments || [];
                
                // Check if user is admin - handle both populated and non-populated adminId
                const adminId = this.groupData.adminId?._id || this.groupData.adminId;
                const adminIdStr = adminId?.toString();
                const userIdStr = this.currentUser.userId?.toString();
                this.isAdmin = adminIdStr === userIdStr || response.data.userRole === 'admin';
                
                // Store members in groupData for easy access
                if (response.data.members) {
                    this.groupData.members = response.data.members;
                }
                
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
        const isClosed = group.groupStatus === 'completed' || group.closedAt;

        // Header
        document.getElementById('groupName').textContent = group.groupName;
        // Format status display - capitalize first letter
        const statusDisplay = isClosed ? 'Completed' : (group.groupStatus || 'Active').charAt(0).toUpperCase() + (group.groupStatus || 'active').slice(1);
        document.getElementById('groupStatus').textContent = statusDisplay;
        document.getElementById('groupStatus').className = `badge ${group.groupStatus || 'active'}`;
        document.getElementById('adminName').textContent = group.adminId?.fullName || group.adminName || 'Admin';
        // Calculate member count excluding admin - groupSize represents members excluding admin
        const allMembers = this.groupData.members || [];
        const adminId = group.adminId?._id || group.adminId;
        const membersExcludingAdmin = allMembers.filter(m => {
            const memberUserId = m.userId?._id || m.userId;
            return memberUserId?.toString() !== adminId?.toString();
        });
        const memberCount = membersExcludingAdmin.length;
        document.getElementById('memberCount').textContent = `${memberCount}/${group.groupSize}`;
        document.getElementById('contribution').textContent = `${group.currency}${group.monthlyContribution}`;

        // Show admin actions only if group is not closed
        if (this.isAdmin) {
            document.getElementById('adminActions').style.display = 'flex';
            // Also show invite button in members tab if it exists and group is active
            const inviteBtn = document.getElementById('inviteBtn');
            if (inviteBtn) {
                inviteBtn.style.display = isClosed ? 'none' : 'inline-flex';
            }
            // Show edit turn order button if policy allows and group is active
            const editTurnOrderBtn = document.getElementById('editTurnOrderBtn');
            if (editTurnOrderBtn && (group.turnOrderPolicy === 'fixed' || group.turnOrderPolicy === 'admin_approval')) {
                editTurnOrderBtn.style.display = isClosed ? 'none' : 'inline-flex';
            }
            // Show settings tab and close group button
            const settingsTab = document.getElementById('settingsTab');
            if (settingsTab) {
                settingsTab.style.display = 'inline-flex';
            }
            const closeGroupBtn = document.getElementById('closeGroupBtn');
            if (closeGroupBtn) {
                // Hide close button if group is already closed
                if (isClosed) {
                    closeGroupBtn.style.display = 'none';
                } else {
                    closeGroupBtn.style.display = 'inline-flex';
                }
            }
        } else {
            document.getElementById('adminActions').style.display = 'none';
        }

        // Disable all action buttons if group is closed
        if (isClosed) {
            this.disableActionsForClosedGroup();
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

        // groupSize represents members excluding admin
        const expectedPot = group.monthlyContribution * group.groupSize;
        document.getElementById('potAmount').textContent = `${group.currency}${expectedPot.toLocaleString()}`;

        // Progress - groupSize is already excluding admin
        const paidCount = group.currentMonthPayments?.filter(p => p.status === 'paid' || p.status === 'approved').length || 0;
        const totalMembers = group.groupSize; // groupSize = members excluding admin
        const progress = totalMembers > 0 ? (paidCount / totalMembers) * 100 : 0;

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

        membersList.innerHTML = members.map(member => {
            const isLocked = member.isLockedFromSelection || false;
            // Extract userId - handle both populated (object) and non-populated (ObjectId) cases
            const memberUserId = member.userId?._id?.toString() || member.userId?.toString() || null;
            // Ensure memberRecordId is a string (GroupMember _id)
            const memberRecordId = member._id?.toString() || member._id;
            
            // Skip if we can't determine userId (shouldn't happen, but safety check)
            if (!memberUserId) {
                console.warn('Could not determine userId for member:', member);
                return '';
            }
            
            // Skip if we can't determine memberRecordId
            if (!memberRecordId) {
                console.warn('Could not determine memberRecordId for member:', member);
                return '';
            }
            
            return `
            <div class="member-card ${isLocked ? 'locked' : ''}">
                <div class="member-header">
                    <div class="member-avatar">${member.fullName.charAt(0)}</div>
                    <div class="member-info">
                        <h4>${member.fullName} ${isLocked ? '<span class="lock-badge">🔒 Locked</span>' : ''}</h4>
                        <span class="role-badge">${member.role === 'admin' ? 'Admin' : 'Member'}</span>
                    </div>
                </div>
                <div class="member-details">
                    <div><strong>Contact:</strong> ${member.contact}</div>
                    <div><strong>Status:</strong> ${member.joinStatus}</div>
                    <div><strong>Joined:</strong> ${this.formatDate(member.joinDate)}</div>
                    ${member.preferredPayoutAccount ? `<div><strong>Payout Account:</strong> ${member.preferredPayoutAccount}</div>` : ''}
                </div>
                <div class="member-actions">
                    <button class="btn btn-sm btn-secondary" onclick="GroupDetailPage.viewMemberLedger('${memberUserId}')">
                        📊 View Ledger
                    </button>
                    ${this.isAdmin && member.role !== 'admin' ? `
                        <button class="btn btn-sm ${isLocked ? 'btn-success' : 'btn-danger'}" 
                                onclick="GroupDetailPage.toggleMemberLock('${memberRecordId}', ${!isLocked})">
                            ${isLocked ? '🔓 Unlock' : '🔒 Lock'}
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
        }).join('');
        
        // Add auto-lock button for admin
        if (this.isAdmin && members.length > 0) {
            const autoLockBtn = document.createElement('button');
            autoLockBtn.className = 'btn btn-warning';
            autoLockBtn.innerHTML = '<span class="icon">⚠️</span> Auto-Lock Non-Payers (2 months)';
            autoLockBtn.style.marginTop = '20px';
            autoLockBtn.onclick = () => this.autoLockMembers();
            membersList.parentElement.appendChild(autoLockBtn);
        }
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

        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        
        // Show submit button for current month if group is active
        // Admins can pay the full amount, members pay monthly contribution
        const canSubmit = this.selectedMonth === this.groupData.currentPayoutMonth && 
                         this.groupData.groupStatus === 'active' &&
                         !isClosed;
        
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
        // Check if group is closed
        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        if (isClosed) {
            this.showNotification('Cannot submit payment. Group is closed.', 'error');
            return;
        }
        
        // Calculate payment amount: Admin pays full pot, members pay monthly contribution
        // groupSize represents members excluding admin
        const paymentAmount = this.isAdmin 
            ? this.groupData.groupSize * this.groupData.monthlyContribution
            : this.groupData.monthlyContribution;
        
        document.getElementById('paymentAmount').value = paymentAmount;
        document.getElementById('paymentModal').classList.add('show');
    },

    openDisputeModal() {
        // Check if group is closed
        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        if (isClosed) {
            this.showNotification('Cannot file dispute. Group is closed.', 'error');
            return;
        }
        
        document.getElementById('disputeModal').classList.add('show');
    },

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('show');
    },

    async submitPayment(e) {
        e.preventDefault();
        
        // Check if group is closed
        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        if (isClosed) {
            this.showNotification('Cannot submit payment. Group is closed.', 'error');
            this.closeModal('paymentModal');
            return;
        }
        
        this.showLoading(true);

        try {
            // Calculate payment amount: Admin pays full pot, members pay monthly contribution
            // groupSize represents members excluding admin
            const paymentAmount = this.isAdmin 
                ? this.groupData.groupSize * this.groupData.monthlyContribution
                : this.groupData.monthlyContribution;
            
            const formData = new FormData();
            formData.append('groupId', this.groupId);
            formData.append('cycleMonth', this.groupData.currentPayoutMonth);
            formData.append('amount', paymentAmount);
            formData.append('paymentProof', document.getElementById('paymentProof').files[0]);
            formData.append('notes', document.getElementById('paymentNotes').value);

            const response = await apiPost('/payments', formData);
            
            if (response.success) {
                const successMessage = response.message || (this.isAdmin 
                    ? 'Admin payment (full pot) submitted successfully' 
                    : 'Payment submitted successfully');
                this.showNotification(successMessage, 'success');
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
        
        // Check if group is closed
        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        if (isClosed) {
            this.showNotification('Cannot file dispute. Group is closed.', 'error');
            this.closeModal('disputeModal');
            return;
        }
        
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
        if (!this.isAdmin) {
            this.showNotification('Only group admins can invite members', 'error');
            return;
        }
        
        // Check if group is closed
        const isClosed = this.groupData.groupStatus === 'completed' || this.groupData.closedAt;
        if (isClosed) {
            this.showNotification('Cannot invite members. Group is closed.', 'error');
            return;
        }
        
        this.inviteEmails = [];
        this.updateInviteEmailList();
        document.getElementById('inviteEmail').value = '';
        document.getElementById('inviteEmailError').textContent = '';
        document.getElementById('inviteResult').style.display = 'none';
        document.getElementById('inviteMembersForm').reset();
        document.getElementById('inviteMembersModal').classList.add('show');
    },

    manageGroup() {
        if (!this.isAdmin) {
            this.showNotification('Only group admins can manage the group', 'error');
            return;
        }
        // For now, switch to members tab where admin can see all members
        // In the future, this could open a modal with group management options
        this.switchTab('members');
        this.showNotification('Use the Members tab to manage group members', 'info');
    },

    closeInviteModal() {
        document.getElementById('inviteMembersModal').classList.remove('show');
        this.inviteEmails = [];
        document.getElementById('inviteMembersForm').reset();
        document.getElementById('inviteResult').style.display = 'none';
    },

    addInviteEmail() {
        const emailInput = document.getElementById('inviteEmail');
        const email = emailInput.value.trim();
        const errorElement = document.getElementById('inviteEmailError');

        // Validate email
        if (!email) {
            errorElement.textContent = 'Please enter an email address';
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            errorElement.textContent = 'Please enter a valid email address';
            return;
        }

        // Check if email already added
        if (this.inviteEmails.includes(email)) {
            errorElement.textContent = 'This email is already in the list';
            return;
        }

        // Add email to list
        this.inviteEmails.push(email);
        emailInput.value = '';
        errorElement.textContent = '';
        this.updateInviteEmailList();
    },

    removeInviteEmail(email) {
        this.inviteEmails = this.inviteEmails.filter(e => e !== email);
        this.updateInviteEmailList();
    },

    updateInviteEmailList() {
        const emailList = document.getElementById('inviteEmailList');
        const emailItems = document.getElementById('inviteEmailItems');
        const emailCount = document.getElementById('inviteEmailCount');

        emailCount.textContent = this.inviteEmails.length;

        if (this.inviteEmails.length === 0) {
            emailList.style.display = 'none';
            return;
        }

        emailList.style.display = 'block';
        emailItems.innerHTML = '';
        this.inviteEmails.forEach((email) => {
            const emailItem = document.createElement('div');
            emailItem.className = 'email-item';
            emailItem.innerHTML = `
                <span>${email}</span>
                <button type="button" class="btn-remove">×</button>
            `;
            emailItem.querySelector('.btn-remove').addEventListener('click', () => {
                this.removeInviteEmail(email);
            });
            emailItems.appendChild(emailItem);
        });
    },

    async submitInviteMembers(e) {
        e.preventDefault();
        
        if (this.inviteEmails.length === 0) {
            document.getElementById('inviteEmailError').textContent = 'Please add at least one email address';
            return;
        }

        this.showLoading(true);
        const resultDiv = document.getElementById('inviteResult');
        const successDiv = document.getElementById('inviteSuccess');
        const errorsDiv = document.getElementById('inviteErrors');

        try {
            const response = await apiPost('/members/invite', {
                groupId: this.groupId,
                emails: this.inviteEmails
            });

            if (response.success) {
                resultDiv.style.display = 'block';
                successDiv.style.display = 'block';
                errorsDiv.style.display = 'none';
                
                let message = response.message || 'Invitations sent successfully';
                if (response.data) {
                    const { invited, skipped } = response.data;
                    if (skipped && skipped.length > 0) {
                        message += `<br><small>Skipped: ${skipped.map(s => `${s.email} (${s.reason})`).join(', ')}</small>`;
                    }
                }
                successDiv.innerHTML = message;

                // Reload group details to show updated member list
                setTimeout(() => {
                    this.loadGroupDetails();
                    this.closeInviteModal();
                }, 2000);
            } else {
                resultDiv.style.display = 'block';
                successDiv.style.display = 'none';
                errorsDiv.style.display = 'block';
                errorsDiv.textContent = response.message || 'Failed to send invitations';
            }
        } catch (error) {
            console.error('Error inviting members:', error);
            resultDiv.style.display = 'block';
            successDiv.style.display = 'none';
            errorsDiv.style.display = 'block';
            // Display the actual error message from the API
            const errorMessage = error.message || 'Failed to send invitations. Please try again.';
            errorsDiv.textContent = errorMessage;
            this.showNotification(errorMessage, 'error');
        } finally {
            this.showLoading(false);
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
        
        // Load data when switching tabs
        if (tabName === 'ledger') {
            this.loadLedger();
        } else if (tabName === 'productivity') {
            this.loadProductivity();
        } else if (tabName === 'settings') {
            this.loadSettings();
        }
    },

    // Ledger Functions
    async loadLedger() {
        try {
            const response = await apiGet(`/payments/ledger/group/${this.groupId}`);
            if (response.success) {
                this.renderLedger(response.data);
            } else {
                document.getElementById('ledgerContent').innerHTML = 
                    '<p class="empty-state">Failed to load ledger</p>';
            }
        } catch (error) {
            console.error('Error loading ledger:', error);
            document.getElementById('ledgerContent').innerHTML = 
                '<p class="empty-state">Failed to load ledger</p>';
        }
    },

    renderLedger(ledgerData) {
        const { ledgerByMonth, totals, currency } = ledgerData;
        
        // Update summary
        document.getElementById('totalTransactions').textContent = totals.transactionCount;
        document.getElementById('totalAmount').textContent = `${currency}${totals.totalAmount.toFixed(2)}`;
        document.getElementById('totalPenalties').textContent = `${currency}${totals.totalPenalty.toFixed(2)}`;
        
        // Render ledger by month
        const ledgerContent = document.getElementById('ledgerContent');
        const months = Object.keys(ledgerByMonth).sort((a, b) => parseInt(a) - parseInt(b));
        
        if (months.length === 0 || months.every(m => ledgerByMonth[m].length === 0)) {
            ledgerContent.innerHTML = '<p class="empty-state">No transactions yet</p>';
            return;
        }
        
        ledgerContent.innerHTML = months.map(month => {
            const transactions = ledgerByMonth[month];
            const monthTotal = transactions.reduce((sum, t) => sum + t.amount, 0);
            const monthPenalty = transactions.reduce((sum, t) => sum + t.penalty, 0);
            
            return `
                <div class="ledger-month-section">
                    <div class="ledger-month-header">
                        <h3>Month ${parseInt(month) + 1}</h3>
                        <div class="month-totals">
                            <span>Total: ${currency}${monthTotal.toFixed(2)}</span>
                            ${monthPenalty > 0 ? `<span style="color: #ef4444;">Penalties: ${currency}${monthPenalty.toFixed(2)}</span>` : ''}
                        </div>
                    </div>
                    <div class="ledger-transactions">
                        ${transactions.length === 0 ? 
                            '<p class="empty-state">No transactions for this month</p>' :
                            transactions.map(t => `
                                <div class="ledger-transaction">
                                    <div class="transaction-info">
                                        <strong>${t.memberName}</strong>
                                        <span class="transaction-status ${t.status}">${this.formatPaymentStatus(t.status)}</span>
                                    </div>
                                    <div class="transaction-details">
                                        <span>Base: ${currency}${t.baseAmount.toFixed(2)}</span>
                                        ${t.penalty > 0 ? `<span style="color: #ef4444;">Penalty: ${currency}${t.penalty.toFixed(2)}</span>` : ''}
                                        <span><strong>Total: ${currency}${t.amount.toFixed(2)}</strong></span>
                                    </div>
                                    ${t.paymentDate ? `<div class="transaction-date">Paid: ${this.formatDate(t.paymentDate)}</div>` : ''}
                                </div>
                            `).join('')
                        }
                    </div>
                </div>
            `;
        }).join('');
    },

    async viewMemberLedger(memberId) {
        try {
            const response = await apiGet(`/payments/ledger/member/${this.groupId}/${memberId}`);
            if (response.success) {
                this.renderMemberLedger(response.data);
                document.getElementById('memberLedgerModal').classList.add('show');
            } else {
                this.showNotification('Failed to load member ledger', 'error');
            }
        } catch (error) {
            console.error('Error loading member ledger:', error);
            this.showNotification('Failed to load member ledger', 'error');
        }
    },

    renderMemberLedger(ledgerData) {
        const { memberName, memberEmail, transactions, totals, currency } = ledgerData;
        
        document.getElementById('memberLedgerTitle').textContent = `${memberName}'s Ledger`;
        
        // Member info
        document.getElementById('memberLedgerInfo').innerHTML = `
            <div class="member-info-card">
                <h4>${memberName}</h4>
                <p>${memberEmail}</p>
            </div>
        `;
        
        // Summary
        document.getElementById('memberLedgerSummary').innerHTML = `
            <div class="ledger-summary-grid">
                <div class="summary-item">
                    <label>Total Transactions:</label>
                    <span>${totals.transactionCount}</span>
                </div>
                <div class="summary-item">
                    <label>Total Amount:</label>
                    <span>${currency}${totals.totalAmount.toFixed(2)}</span>
                </div>
                <div class="summary-item">
                    <label>Total Base:</label>
                    <span>${currency}${totals.totalBase.toFixed(2)}</span>
                </div>
                <div class="summary-item">
                    <label>Total Penalties:</label>
                    <span style="color: #ef4444;">${currency}${totals.totalPenalty.toFixed(2)}</span>
                </div>
                <div class="summary-item">
                    <label>Paid:</label>
                    <span>${totals.paidCount}</span>
                </div>
                <div class="summary-item">
                    <label>Pending:</label>
                    <span>${totals.pendingCount}</span>
                </div>
            </div>
        `;
        
        // Transactions
        const transactionsHtml = transactions.length === 0 ? 
            '<p class="empty-state">No transactions yet</p>' :
            transactions.map(t => `
                <div class="member-transaction-item">
                    <div class="transaction-header">
                        <strong>Month ${t.cycleMonth + 1}</strong>
                        <span class="transaction-status ${t.status}">${this.formatPaymentStatus(t.status)}</span>
                    </div>
                    <div class="transaction-amounts">
                        <span>Base: ${currency}${t.baseAmount.toFixed(2)}</span>
                        ${t.penalty > 0 ? `<span style="color: #ef4444;">Penalty: ${currency}${t.penalty.toFixed(2)}</span>` : ''}
                        <span><strong>Total: ${currency}${t.amount.toFixed(2)}</strong></span>
                    </div>
                    ${t.paymentDate ? `<div class="transaction-date">Paid: ${this.formatDate(t.paymentDate)}</div>` : ''}
                    ${t.notes ? `<div class="transaction-notes">Notes: ${t.notes}</div>` : ''}
                </div>
            `).join('');
        
        document.getElementById('memberLedgerTransactions').innerHTML = transactionsHtml;
    },

    async toggleMemberLock(memberId, lock) {
        if (!this.isAdmin) {
            this.showNotification('Only admins can lock/unlock members', 'error');
            return;
        }
        
        try {
            const response = await apiPut(`/members/${memberId}/lock`, {
                groupId: this.groupId,
                lock: lock
            });
            
            if (response.success) {
                this.showNotification(response.message, 'success');
                this.loadGroupDetails();
            } else {
                this.showNotification(response.message || 'Failed to update member lock status', 'error');
            }
        } catch (error) {
            console.error('Error toggling member lock:', error);
            this.showNotification('Failed to update member lock status', 'error');
        }
    },

    async autoLockMembers() {
        if (!this.isAdmin) {
            this.showNotification('Only admins can auto-lock members', 'error');
            return;
        }
        
        if (!confirm('This will lock all members who haven\'t paid for 2 consecutive months. Continue?')) {
            return;
        }
        
        this.showLoading(true);
        try {
            const response = await apiPost(`/members/${this.groupId}/auto-lock`);
            
            if (response.success) {
                this.showNotification(response.message, 'success');
                this.loadGroupDetails();
            } else {
                this.showNotification(response.message || 'Failed to auto-lock members', 'error');
            }
        } catch (error) {
            console.error('Error auto-locking members:', error);
            this.showNotification('Failed to auto-lock members', 'error');
        } finally {
            this.showLoading(false);
        }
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
    },

    // New Feature Functions

    // Export PDF Ledger
    async exportPDF() {
        try {
            const url = `${API_BASE_URL}/ledger/${this.groupId}/pdf`;
            const token = sessionStorage.getItem('accessToken') || localStorage.getItem('accessToken');
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error('Failed to generate PDF');
            }

            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `group-ledger-${this.groupId}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(downloadUrl);
            document.body.removeChild(a);
            
            this.showNotification('PDF exported successfully', 'success');
        } catch (error) {
            console.error('Error exporting PDF:', error);
            this.showNotification('Failed to export PDF', 'error');
        }
    },

    // View Summary Report
    async viewSummary() {
        this.showLoading(true);
        try {
            const response = await apiGet(`/ledger/${this.groupId}/summary`);
            if (response.success) {
                this.renderSummaryReport(response.data);
                // Open summary modal or show in a new section
                this.showSummaryModal(response.data);
            } else {
                const errorMessage = response.message || 'Failed to load summary report';
                this.showNotification(errorMessage, 'error');
            }
        } catch (error) {
            console.error('Error loading summary:', error);
            const errorMessage = error.message || 'Failed to load summary report. Please try again.';
            this.showNotification(errorMessage, 'error');
        } finally {
            this.showLoading(false);
        }
    },

    renderSummaryReport(data) {
        // This will be displayed in a modal
        return data;
    },

    showSummaryModal(data) {
        // Create and show summary modal
        const modal = document.createElement('div');
        modal.className = 'modal show';
        modal.innerHTML = `
            <div class="modal-content large">
                <div class="modal-header">
                    <h3>Group Summary Report</h3>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="summary-report">
                        <h4>Group: ${data.group.groupName}</h4>
                        <div class="summary-stats">
                            <div class="stat-item">
                                <label>Total Transactions:</label>
                                <span>${data.summary.totalTransactions}</span>
                            </div>
                            <div class="stat-item">
                                <label>Total Amount:</label>
                                <span>${data.group.currency}${data.summary.totalAmount}</span>
                            </div>
                            <div class="stat-item">
                                <label>Total Penalties:</label>
                                <span>${data.group.currency}${data.summary.totalPenalty}</span>
                            </div>
                        </div>
                        <h4>Member Performance</h4>
                        <div class="member-performance-list">
                            ${data.memberPerformance.map(m => `
                                <div class="performance-item">
                                    <strong>${m.memberName}</strong>
                                    <div>Payments: ${m.paidCount}/${m.totalPayments}</div>
                                    <div>Punctuality: ${m.punctualityRate}%</div>
                                    <div>Penalties: ${data.group.currency}${m.totalPenalty.toFixed(2)}</div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    // Load Productivity Metrics
    async loadProductivity() {
        this.showLoading(true);
        try {
            const response = await apiGet(`/groups/${this.groupId}/productivity`);
            if (response.success && response.data) {
                this.renderProductivity(response.data);
            } else {
                const content = document.getElementById('productivityContent');
                if (content) {
                    content.innerHTML = '<p class="empty-state">Failed to load productivity metrics</p>';
                }
            }
        } catch (error) {
            console.error('Error loading productivity:', error);
            const content = document.getElementById('productivityContent');
            if (content) {
                content.innerHTML = '<p class="empty-state">Failed to load productivity metrics. Please try again.</p>';
            }
        } finally {
            this.showLoading(false);
        }
    },

    renderProductivity(data) {
        const content = document.getElementById('productivityContent');
        if (!content) {
            console.error('Productivity content element not found');
            return;
        }

        if (!data || !data.productivityEnabled) {
            content.innerHTML = '<p class="empty-state">Productivity tracking is disabled for this group</p>';
            return;
        }

        if (!data.metrics || !Array.isArray(data.metrics) || data.metrics.length === 0) {
            content.innerHTML = '<p class="empty-state">No productivity metrics available</p>';
            return;
        }

        content.innerHTML = `
            <div class="productivity-metrics">
                <div class="metrics-grid">
                    ${data.metrics.map(m => {
                        const punctualityRate = parseFloat(m.punctualityRate) || 0;
                        const totalPenalty = parseFloat(m.totalPenalty) || 0;
                        return `
                        <div class="metric-card ${m.isLocked ? 'locked' : ''}">
                            <h4>${m.memberName || 'Unknown Member'}</h4>
                            <div class="metric-item">
                                <label>Total Payments:</label>
                                <span>${m.totalPayments || 0}</span>
                            </div>
                            <div class="metric-item">
                                <label>On-Time:</label>
                                <span class="positive">${m.onTimePayments || 0}</span>
                            </div>
                            <div class="metric-item">
                                <label>Late:</label>
                                <span class="negative">${m.latePayments || 0}</span>
                            </div>
                            <div class="metric-item">
                                <label>Pending:</label>
                                <span>${m.pendingPayments || 0}</span>
                            </div>
                            <div class="metric-item">
                                <label>Punctuality Rate:</label>
                                <span class="${punctualityRate >= 80 ? 'positive' : 'negative'}">${punctualityRate.toFixed(2)}%</span>
                            </div>
                            <div class="metric-item">
                                <label>Total Penalties:</label>
                                <span>${this.groupData.currency || 'Rs.'}${totalPenalty.toFixed(2)}</span>
                            </div>
                            ${m.isLocked ? '<div class="lock-badge">🔒 Locked</div>' : ''}
                        </div>
                    `;
                    }).join('')}
                </div>
            </div>
        `;
    },

    // Load Settings
    async loadSettings() {
        if (!this.isAdmin) {
            document.getElementById('settingsContent').innerHTML = 
                '<p class="empty-state">Only admins can view and edit settings</p>';
            return;
        }

        const settings = this.groupData.settings || {};
        const content = document.getElementById('settingsContent');
        
        content.innerHTML = `
            <div class="settings-sections">
                <div class="settings-section">
                    <h3>Grace Period</h3>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="gracePeriodEnabled" ${settings.gracePeriod?.enabled ? 'checked' : ''}>
                            Enable Grace Period
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>Grace Period Days:</label>
                        <input type="number" id="gracePeriodDays" value="${settings.gracePeriod?.days || 0}" min="0">
                    </div>
                </div>

                <div class="settings-section">
                    <h3>Auto Reminders</h3>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="autoRemindersEnabled" ${settings.autoReminders?.enabled !== false ? 'checked' : ''}>
                            Enable Auto Reminders
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>Days Before Payment:</label>
                        <input type="number" id="daysBeforePayment" value="${settings.autoReminders?.daysBeforePayment || 3}" min="0">
                    </div>
                    <div class="setting-item">
                        <label>Days Before Window Close:</label>
                        <input type="number" id="daysBeforeWindowClose" value="${settings.autoReminders?.daysBeforeWindowClose || 1}" min="0">
                    </div>
                </div>

                <div class="settings-section">
                    <h3>Late Fee Formula</h3>
                    <div class="setting-item">
                        <label>Type:</label>
                        <select id="lateFeeType">
                            <option value="fixed" ${settings.lateFeeFormula?.type === 'fixed' ? 'selected' : ''}>Fixed Amount</option>
                            <option value="percentage" ${settings.lateFeeFormula?.type === 'percentage' ? 'selected' : ''}>Percentage</option>
                            <option value="daily" ${settings.lateFeeFormula?.type === 'daily' ? 'selected' : ''}>Daily Rate</option>
                        </select>
                    </div>
                    <div class="setting-item">
                        <label>Amount/Percentage/Rate:</label>
                        <input type="number" id="lateFeeValue" value="${settings.lateFeeFormula?.amount || settings.lateFeeFormula?.percentage || settings.lateFeeFormula?.dailyRate || 0}" min="0" step="0.01">
                    </div>
                </div>

                <div class="settings-section">
                    <h3>Replacement Member Rules</h3>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="replacementEnabled" ${settings.replacementMemberRules?.enabled ? 'checked' : ''}>
                            Enable Replacement
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="requireAdminApproval" ${settings.replacementMemberRules?.requireAdminApproval !== false ? 'checked' : ''}>
                            Require Admin Approval
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>Max Replacements:</label>
                        <input type="number" id="maxReplacements" value="${settings.replacementMemberRules?.maxReplacements || 2}" min="0">
                    </div>
                </div>

                <div class="settings-section">
                    <h3>Dispute Flagging</h3>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="disputeFlaggingEnabled" ${settings.disputeFlagging?.enabled !== false ? 'checked' : ''}>
                            Enable Dispute Flagging
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="autoFlagLatePayment" ${settings.disputeFlagging?.autoFlagOnLatePayment ? 'checked' : ''}>
                            Auto Flag on Late Payment
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>
                            <input type="checkbox" id="autoFlagMissedPayment" ${settings.disputeFlagging?.autoFlagOnMissedPayment !== false ? 'checked' : ''}>
                            Auto Flag on Missed Payment
                        </label>
                    </div>
                    <div class="setting-item">
                        <label>Flag Threshold:</label>
                        <input type="number" id="flagThreshold" value="${settings.disputeFlagging?.flagThreshold || 2}" min="0">
                    </div>
                </div>

                <div class="settings-actions">
                    <button class="btn btn-primary" onclick="GroupDetailPage.saveSettings()">Save Settings</button>
                </div>
            </div>
        `;
    },

    // Save Settings
    async saveSettings() {
        if (!this.isAdmin) {
            this.showNotification('Only admins can save settings', 'error');
            return;
        }

        const settings = {
            gracePeriod: {
                enabled: document.getElementById('gracePeriodEnabled').checked,
                days: parseInt(document.getElementById('gracePeriodDays').value) || 0
            },
            autoReminders: {
                enabled: document.getElementById('autoRemindersEnabled').checked,
                daysBeforePayment: parseInt(document.getElementById('daysBeforePayment').value) || 3,
                daysBeforeWindowClose: parseInt(document.getElementById('daysBeforeWindowClose').value) || 1
            },
            lateFeeFormula: {
                type: document.getElementById('lateFeeType').value,
                amount: document.getElementById('lateFeeType').value === 'fixed' ? parseFloat(document.getElementById('lateFeeValue').value) || 0 : 0,
                percentage: document.getElementById('lateFeeType').value === 'percentage' ? parseFloat(document.getElementById('lateFeeValue').value) || 0 : 0,
                dailyRate: document.getElementById('lateFeeType').value === 'daily' ? parseFloat(document.getElementById('lateFeeValue').value) || 0 : 0
            },
            replacementMemberRules: {
                enabled: document.getElementById('replacementEnabled').checked,
                requireAdminApproval: document.getElementById('requireAdminApproval').checked,
                maxReplacements: parseInt(document.getElementById('maxReplacements').value) || 2
            },
            disputeFlagging: {
                enabled: document.getElementById('disputeFlaggingEnabled').checked,
                autoFlagOnLatePayment: document.getElementById('autoFlagLatePayment').checked,
                autoFlagOnMissedPayment: document.getElementById('autoFlagMissedPayment').checked,
                flagThreshold: parseInt(document.getElementById('flagThreshold').value) || 2
            }
        };

        try {
            const response = await apiPut(`/groups/${this.groupId}/settings`, settings);
            if (response.success) {
                this.showNotification('Settings saved successfully', 'success');
                this.loadGroupDetails();
            }
        } catch (error) {
            console.error('Error saving settings:', error);
            this.showNotification('Failed to save settings', 'error');
        }
    },

    // Edit Turn Order (Drag and Drop)
    editTurnOrder() {
        if (!this.isAdmin) {
            this.showNotification('Only admins can edit turn order', 'error');
            return;
        }

        if (this.groupData.turnOrderPolicy !== 'fixed' && this.groupData.turnOrderPolicy !== 'admin_approval') {
            this.showNotification('Turn order can only be edited for fixed or admin approval policies', 'error');
            return;
        }

        // Create modal for drag-and-drop turn order editing
        this.showTurnOrderEditModal();
    },

    showTurnOrderEditModal() {
        const modal = document.createElement('div');
        modal.className = 'modal show';
        modal.id = 'turnOrderEditModal';
        
        const members = this.groupData.members || [];
        const currentOrder = this.groupData.turnOrder || [];
        
        modal.innerHTML = `
            <div class="modal-content large">
                <div class="modal-header">
                    <h3>Edit Turn Order</h3>
                    <button class="close-btn" onclick="document.getElementById('turnOrderEditModal').remove()">&times;</button>
                </div>
                <div class="modal-body">
                    <p>Drag and drop to reorder members. Click Save when done.</p>
                    <div id="draggableTurnOrder" class="draggable-list">
                        ${currentOrder.map((userId, index) => {
                            const member = members.find(m => {
                                const memberUserId = m.userId?._id?.toString() || m.userId?.toString();
                                return memberUserId === userId.toString();
                            });
                            if (!member) return '';
                            return `
                                <div class="draggable-item" data-user-id="${userId}" draggable="true">
                                    <span class="drag-handle">☰</span>
                                    <span>${index + 1}. ${member.fullName}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                    <div class="modal-actions">
                        <button class="btn btn-primary" onclick="GroupDetailPage.saveTurnOrder()">Save Order</button>
                        <button class="btn btn-secondary" onclick="document.getElementById('turnOrderEditModal').remove()">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        this.attachDragAndDropListeners();
    },

    attachDragAndDropListeners() {
        const list = document.getElementById('draggableTurnOrder');
        if (!list) return;

        let draggedElement = null;

        list.querySelectorAll('.draggable-item').forEach(item => {
            item.addEventListener('dragstart', (e) => {
                draggedElement = item;
                item.style.opacity = '0.5';
            });

            item.addEventListener('dragend', (e) => {
                item.style.opacity = '1';
            });

            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                const afterElement = this.getDragAfterElement(list, e.clientY);
                if (afterElement == null) {
                    list.appendChild(draggedElement);
                } else {
                    list.insertBefore(draggedElement, afterElement);
                }
            });
        });
    },

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.draggable-item:not(.dragging)')];
        
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    async saveTurnOrder() {
        const list = document.getElementById('draggableTurnOrder');
        if (!list) return;

        const newOrder = Array.from(list.querySelectorAll('.draggable-item')).map(item => 
            item.getAttribute('data-user-id')
        );

        try {
            const response = await apiPut(`/groups/${this.groupId}/turn-order`, {
                turnOrder: newOrder
            });
            
            if (response.success) {
                this.showNotification('Turn order updated successfully', 'success');
                document.getElementById('turnOrderEditModal').remove();
                this.loadGroupDetails();
            }
        } catch (error) {
            console.error('Error saving turn order:', error);
            this.showNotification('Failed to save turn order', 'error');
        }
    },

    // Close Group
    showCloseGroupModal() {
        if (!this.isAdmin) {
            this.showNotification('Only admins can close the group', 'error');
            return;
        }

        const reason = prompt('Enter reason for closing the group:');
        if (!reason) return;

        if (!confirm('Are you sure you want to close this group? This action cannot be undone.')) {
            return;
        }

        this.closeGroup(reason);
    },

    async closeGroup(reason) {
        this.showLoading(true);
        try {
            console.log('Closing group:', this.groupId, 'Reason:', reason);
            const response = await apiPut(`/groups/${this.groupId}/close`, { reason });
            console.log('Close group response:', response);
            
            if (response.success) {
                this.showNotification('Group closed successfully', 'success');
                // Reload group details to get updated status
                await this.loadGroupDetails();
                // Reload page to ensure all UI updates
                setTimeout(() => {
                    window.location.reload();
                }, 1500);
            } else {
                const errorMessage = response.message || 'Failed to close group';
                console.error('Close group failed:', errorMessage);
                this.showNotification(errorMessage, 'error');
            }
        } catch (error) {
            console.error('Error closing group:', error);
            const errorMessage = error.message || 'Failed to close group. Please try again.';
            this.showNotification(errorMessage, 'error');
        } finally {
            this.showLoading(false);
        }
    },

    disableActionsForClosedGroup() {
        // Disable payment submission
        const submitPaymentBtn = document.getElementById('submitPaymentBtn');
        if (submitPaymentBtn) {
            submitPaymentBtn.style.display = 'none';
        }
        
        // Disable dispute filing button
        const fileDisputeBtn = document.getElementById('fileDisputeBtn');
        if (fileDisputeBtn) {
            fileDisputeBtn.style.display = 'none';
        }
        
        // Disable invite button
        const inviteBtn = document.getElementById('inviteBtn');
        if (inviteBtn) {
            inviteBtn.style.display = 'none';
        }
    }
};

// Expose GroupDetailPage to global scope for onclick handlers
window.GroupDetailPage = GroupDetailPage;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    GroupDetailPage.init();
});