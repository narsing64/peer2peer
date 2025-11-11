import { apiCall } from '../shared/api.js';

let allPayments = [];
let selectedPayment = null;
let adminGroups = [];

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
    await loadAdminGroups();
    await loadPendingPayments();
    setupEventListeners();
});

// Load admin's groups
async function loadAdminGroups() {
    try {
        const response = await apiCall('/groups?role=admin', 'GET');
        
        if (response.success) {
            adminGroups = response.data;
            populateGroupFilter();
        }
    } catch (error) {
        console.error('Failed to load admin groups:', error);
    }
}

// Populate group filter dropdown
function populateGroupFilter() {
    const filterEl = document.getElementById('groupFilter');
    
    adminGroups.forEach(group => {
        const option = document.createElement('option');
        option.value = group.groupId;
        option.textContent = group.groupName;
        filterEl.appendChild(option);
    });
}

// Load pending payments
async function loadPendingPayments() {
    showLoading(true);
    
    try {
        const response = await apiCall('/payments/pending-approvals', 'GET');
        
        if (response.success) {
            allPayments = response.data;
            filterPayments();
        }
    } catch (error) {
        console.error('Error loading pending payments:', error);
        alert('Failed to load pending payments');
    } finally {
        showLoading(false);
    }
}

// Filter payments based on selected filters
window.filterPayments = function() {
    const groupFilter = document.getElementById('groupFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const monthFilter = document.getElementById('monthFilter').value;

    let filtered = allPayments;

    // Filter by group
    if (groupFilter !== 'all') {
        filtered = filtered.filter(p => p.groupId === groupFilter);
    }

    // Filter by status
    if (statusFilter !== 'all') {
        filtered = filtered.filter(p => p.status === statusFilter);
    }

    // Filter by month
    if (monthFilter) {
        filtered = filtered.filter(p => p.cycleMonth === monthFilter);
    }

    renderPayments(filtered);
};

// Render payments grid
function renderPayments(payments) {
    const gridEl = document.getElementById('paymentsGrid');
    const emptyStateEl = document.getElementById('emptyState');

    if (payments.length === 0) {
        gridEl.style.display = 'none';
        emptyStateEl.style.display = 'block';
        return;
    }

    gridEl.style.display = 'grid';
    emptyStateEl.style.display = 'none';

    const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

    gridEl.innerHTML = payments.map(payment => {
        const symbol = symbols[payment.currency] || payment.currency;
        const statusClass = payment.status.replace('_', '');
        const statusText = payment.status === 'pending_approval' ? 'Pending Approval' :
                          payment.status.charAt(0).toUpperCase() + payment.status.slice(1);

        return `
            <div class="payment-card" onclick="openPaymentDetail('${payment.paymentId}')">
                <div class="payment-card-header">
                    <div class="member-info">
                        <h3>${payment.memberName}</h3>
                        <p>${payment.groupName}</p>
                    </div>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>

                <div class="payment-details">
                    <div class="detail-row">
                        <span class="detail-label">Amount:</span>
                        <span class="detail-value amount-highlight">${symbol}${payment.amount.toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Payment Date:</span>
                        <span class="detail-value">${new Date(payment.paymentDate).toLocaleDateString()}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Cycle Month:</span>
                        <span class="detail-value">${formatCycleMonth(payment.cycleMonth)}</span>
                    </div>
                </div>

                <div class="payment-meta">
                    <span class="meta-item">
                        📅 Submitted ${getTimeAgo(new Date(payment.submissionDate))}
                    </span>
                    ${payment.paymentProofUrl ? '<span class="meta-item">📎 Proof Attached</span>' : ''}
                </div>
            </div>
        `;
    }).join('');
}

// Open payment detail modal
window.openPaymentDetail = async function(paymentId) {
    showLoading(true);

    try {
        const response = await apiCall(`/payments/${paymentId}`, 'GET');

        if (response.success) {
            selectedPayment = response.data;
            renderPaymentDetail();
            document.getElementById('paymentDetailModal').classList.add('show');
        }
    } catch (error) {
        console.error('Error loading payment details:', error);
        alert('Failed to load payment details');
    } finally {
        showLoading(false);
    }
};

// Render payment detail
function renderPaymentDetail() {
    const { memberName, memberEmail, groupName, amount, currency, 
            paymentDate, submissionDate, cycleMonth, status, 
            paymentProofUrl, notes } = selectedPayment;

    const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
    const symbol = symbols[currency] || currency;

    // Member info
    document.getElementById('detailMemberName').textContent = memberName;
    document.getElementById('detailMemberEmail').textContent = memberEmail;
    document.getElementById('detailGroupName').textContent = groupName;

    // Payment info
    document.getElementById('detailAmount').textContent = `${symbol}${amount.toLocaleString()}`;
    document.getElementById('detailPaymentDate').textContent = new Date(paymentDate).toLocaleDateString();
    document.getElementById('detailSubmissionDate').textContent = new Date(submissionDate).toLocaleDateString();
    document.getElementById('detailCycleMonth').textContent = formatCycleMonth(cycleMonth);
    
    const statusEl = document.getElementById('detailStatus');
    statusEl.textContent = status === 'pending_approval' ? 'Pending Approval' : 
                          status.charAt(0).toUpperCase() + status.slice(1);
    statusEl.className = `status-badge ${status.replace('_', '')}`;

    // Proof
    if (paymentProofUrl) {
        document.getElementById('proofImage').src = paymentProofUrl;
        document.getElementById('proofImage').style.display = 'block';
        document.getElementById('noProof').style.display = 'none';
    } else {
        document.getElementById('proofImage').style.display = 'none';
        document.getElementById('noProof').style.display = 'block';
    }

    // Notes
    if (notes) {
        document.getElementById('notesSection').style.display = 'block';
        document.getElementById('detailNotes').textContent = notes;
    } else {
        document.getElementById('notesSection').style.display = 'none';
    }

    // Show/hide action buttons based on status
    const approveBtn = document.getElementById('approveBtn');
    const rejectBtn = document.getElementById('rejectBtn');
    
    if (status === 'pending_approval') {
        approveBtn.style.display = 'block';
        rejectBtn.style.display = 'block';
    } else {
        approveBtn.style.display = 'none';
        rejectBtn.style.display = 'none';
    }
}

// Close payment modal
window.closePaymentModal = function() {
    document.getElementById('paymentDetailModal').classList.remove('show');
    selectedPayment = null;
};

// Approve payment
window.approvePayment = async function() {
    if (!selectedPayment) return;

    if (!confirm('Approve this payment?')) return;

    showLoading(true);

    try {
        const response = await apiCall(`/payments/${selectedPayment.paymentId}/approve`, 'PUT');

        if (response.success) {
            alert('Payment approved successfully!');
            window.closePaymentModal();
            await loadPendingPayments();
        } else {
            throw new Error(response.message || 'Failed to approve payment');
        }
    } catch (error) {
        console.error('Error approving payment:', error);
        alert(error.message || 'Failed to approve payment');
    } finally {
        showLoading(false);
    }
};

// Reject payment (open rejection modal)
window.rejectPayment = function() {
    if (!selectedPayment) return;
    document.getElementById('rejectionModal').classList.add('show');
};

// Close rejection modal
window.closeRejectionModal = function() {
    document.getElementById('rejectionModal').classList.remove('show');
    document.getElementById('rejectionForm').reset();
};

// Setup event listeners
function setupEventListeners() {
    // Set default month filter to current month
    const today = new Date();
    const currentMonth = today.toISOString().slice(0, 7);
    document.getElementById('monthFilter').value = currentMonth;

    // Rejection form submission
    document.getElementById('rejectionForm').addEventListener('submit', handleRejectionSubmit);
}

// Handle rejection submission
async function handleRejectionSubmit(e) {
    e.preventDefault();

    if (!selectedPayment) return;

    const reason = document.getElementById('rejectionReason').value.trim();

    if (!reason) {
        alert('Please provide a reason for rejection');
        return;
    }

    showLoading(true);

    try {
        const response = await apiCall(`/payments/${selectedPayment.paymentId}/reject`, 'PUT', {
            reason: reason
        });

        if (response.success) {
            alert('Payment rejected');
            window.closeRejectionModal();
            window.closePaymentModal();
            await loadPendingPayments();
        } else {
            throw new Error(response.message || 'Failed to reject payment');
        }
    } catch (error) {
        console.error('Error rejecting payment:', error);
        alert(error.message || 'Failed to reject payment');
    } finally {
        showLoading(false);
    }
}

// Helper: Format cycle month
function formatCycleMonth(cycleMonth) {
    const [year, month] = cycleMonth.split('-');
    const date = new Date(year, month - 1);
    return date.toLocaleDateString('default', { month: 'long', year: 'numeric' });
}

// Helper: Get time ago
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'just now';
    
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    
    return date.toLocaleDateString();
}

// Show/hide loading overlay
function showLoading(show) {
    document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
}