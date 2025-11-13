// src/pages/createGroup.js

import { isAuthenticated, getStorageValue, apiPost } from '../shared/api.js';
import { validateEmail } from '../shared/validators.js';
import { CURRENCIES, TURN_ORDER_POLICIES } from '../shared/constants.js';

class CreateGroupPage {
  constructor() {
    this.currentStep = 1;
    this.totalSteps = 3; // Will become 4 if fixed turn order
    this.memberEmails = [];
    this.turnOrder = [];
    this.formData = {
      groupName: '',
      currency: 'Rs.',
      monthlyContribution: 0,
      groupSize: 0,
      startMonth: '',
      paymentEndDay: 7,
      penaltyAmount: 0,
      turnOrderPolicy: ''
    };
  }

  async init() {
    // Check authentication
    if (!isAuthenticated()) {
      window.location.href = 'signin.html';
      return;
    }

    this.setupEventListeners();
    this.setMinStartMonth();
    this.updatePolicyDescription();
  }

  setupEventListeners() {
    // Form navigation
    document.getElementById('nextBtn').addEventListener('click', () => this.nextStep());
    document.getElementById('prevBtn').addEventListener('click', () => this.prevStep());
    document.getElementById('createGroupForm').addEventListener('submit', (e) => this.handleSubmit(e));

    // Turn order policy change
    document.getElementById('turnOrderPolicy').addEventListener('change', (e) => {
      this.updatePolicyDescription();
      this.updateTotalSteps(e.target.value);
    });

    // Group size change
    document.getElementById('groupSize').addEventListener('input', (e) => {
      this.updateRequiredMembers(e.target.value);
    });

    // Email management
    document.getElementById('addEmailBtn').addEventListener('click', () => this.addEmail());
    document.getElementById('memberEmail').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.addEmail();
      }
    });
  }

  setMinStartMonth() {
    const startMonthInput = document.getElementById('startMonth');
    if (!startMonthInput) return;
    
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const minDate = `${year}-${month}`;
    
    startMonthInput.min = minDate;
    
    // Set default value to current month if not set
    if (!startMonthInput.value) {
      startMonthInput.value = minDate;
    }
    
    // Ensure the input is visible and styled
    startMonthInput.style.display = 'block';
    startMonthInput.style.width = '100%';
    startMonthInput.style.padding = '12px 16px';
  }

  updatePolicyDescription() {
    const policy = document.getElementById('turnOrderPolicy').value;
    const description = document.getElementById('policyDescription');
    
    const descriptions = {
      'fixed': 'Members receive payouts in a pre-arranged order that you will set in the next step.',
      'randomized': 'The system will randomly assign the turn order when the group is created.',
      'admin_approval': 'Turn assignment is based on member needs/disputes, reviewed and decided by you.'
    };

    description.textContent = descriptions[policy] || '';
  }

  updateTotalSteps(policy) {
    const step4Section = document.getElementById('turnOrderSection');
    const step4Indicator = document.getElementById('step4Indicator');
    const step4Line = document.getElementById('step4Line');

    if (policy === 'fixed') {
      this.totalSteps = 4;
      step4Section.style.display = 'block';
      step4Indicator.style.display = 'flex';
      step4Line.style.display = 'block';
    } else {
      this.totalSteps = 3;
      step4Section.style.display = 'none';
      step4Indicator.style.display = 'none';
      step4Line.style.display = 'none';
    }
  }

  updateRequiredMembers(groupSize) {
    // groupSize represents members excluding admin
    const required = Math.max(0, groupSize);
    document.getElementById('requiredMembers').textContent = required;
  }

  addEmail() {
    const emailInput = document.getElementById('memberEmail');
    const email = emailInput.value.trim();
    const errorSpan = document.getElementById('emailError');
    const userEmail = getStorageValue('userEmail');

    // Validate email
    if (!email) {
      errorSpan.textContent = 'Please enter an email address';
      return;
    }

    if (!validateEmail(email)) {
      errorSpan.textContent = 'Please enter a valid email address';
      return;
    }

    if (email === userEmail) {
      errorSpan.textContent = 'You cannot add yourself as a member';
      return;
    }

    if (this.memberEmails.includes(email)) {
      errorSpan.textContent = 'This email is already added';
      return;
    }

    // Add email
    this.memberEmails.push(email);
    this.renderEmailList();
    emailInput.value = '';
    errorSpan.textContent = '';
  }

  removeEmail(email) {
    this.memberEmails = this.memberEmails.filter(e => e !== email);
    this.renderEmailList();
    
    // Update turn order if fixed policy
    if (document.getElementById('turnOrderPolicy').value === 'fixed') {
      this.updateTurnOrder();
    }
  }

  renderEmailList() {
    const container = document.getElementById('emailItems');
    const count = document.getElementById('emailCount');
    
    count.textContent = this.memberEmails.length;

    if (this.memberEmails.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">No members added yet</p>';
      return;
    }

    container.innerHTML = this.memberEmails.map(email => `
      <div class="email-item">
        <span class="email-item-text">${this.escapeHtml(email)}</span>
        <button type="button" class="btn-remove" onclick="window.createGroupPage.removeEmail('${email}')">
          Remove
        </button>
      </div>
    `).join('');
  }

  updateTurnOrder() {
    const container = document.getElementById('turnOrderList');
    
    if (this.turnOrder.length === 0) {
      this.turnOrder = [...this.memberEmails];
    } else {
      // Add new emails, remove deleted ones
      this.turnOrder = this.turnOrder.filter(email => this.memberEmails.includes(email));
      this.memberEmails.forEach(email => {
        if (!this.turnOrder.includes(email)) {
          this.turnOrder.push(email);
        }
      });
    }

    this.renderTurnOrder();
  }

  renderTurnOrder() {
    const container = document.getElementById('turnOrderList');
    
    if (this.turnOrder.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">Add members first to arrange turn order</p>';
      return;
    }

    container.innerHTML = this.turnOrder.map((email, index) => `
      <div class="turn-order-item" draggable="true" data-index="${index}">
        <span class="drag-handle">☰</span>
        <div class="turn-number">${index + 1}</div>
        <div class="turn-email">${this.escapeHtml(email)}</div>
      </div>
    `).join('');

    this.setupDragAndDrop();
  }

  setupDragAndDrop() {
    const items = document.querySelectorAll('.turn-order-item');
    let draggedItem = null;

    items.forEach(item => {
      item.addEventListener('dragstart', (e) => {
        draggedItem = item;
        item.classList.add('dragging');
      });

      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
      });

      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        const afterElement = this.getDragAfterElement(e.clientY);
        const container = document.getElementById('turnOrderList');
        if (afterElement == null) {
          container.appendChild(draggedItem);
        } else {
          container.insertBefore(draggedItem, afterElement);
        }
      });
    });

    // Update turn order array after drag
    document.getElementById('turnOrderList').addEventListener('drop', () => {
      const items = document.querySelectorAll('.turn-order-item');
      this.turnOrder = Array.from(items).map(item => {
        const index = item.dataset.index;
        return this.turnOrder[index];
      });
      this.renderTurnOrder();
    });
  }

  getDragAfterElement(y) {
    const draggableElements = [...document.querySelectorAll('.turn-order-item:not(.dragging)')];
    
    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      
      if (offset < 0 && offset > closest.offset) {
        return { offset: offset, element: child };
      } else {
        return closest;
      }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  nextStep() {
    if (!this.validateCurrentStep()) {
      return;
    }

    this.saveCurrentStepData();

    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
      this.showStep(this.currentStep);
      
      // Special handling for turn order step
      if (this.currentStep === 4) {
        this.updateTurnOrder();
      }
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.showStep(this.currentStep);
    }
  }

  showStep(step) {
    // Hide all sections
    document.querySelectorAll('.form-section').forEach(section => {
      section.classList.remove('active');
    });

    // Show current section
    const currentSection = document.querySelector(`[data-step="${step}"]`);
    if (currentSection) {
      currentSection.classList.add('active');
    }

    // Update progress indicator
    document.querySelectorAll('.progress-step').forEach((indicator, index) => {
      if (index + 1 < step) {
        indicator.classList.add('completed');
        indicator.classList.remove('active');
      } else if (index + 1 === step) {
        indicator.classList.add('active');
        indicator.classList.remove('completed');
      } else {
        indicator.classList.remove('active', 'completed');
      }
    });

    // Update buttons
    document.getElementById('prevBtn').style.display = step === 1 ? 'none' : 'block';
    document.getElementById('nextBtn').style.display = step === this.totalSteps ? 'none' : 'block';
    document.getElementById('submitBtn').style.display = step === this.totalSteps ? 'block' : 'none';

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  validateCurrentStep() {
    const errorMessages = {
      groupName: document.getElementById('groupNameError'),
      contribution: document.getElementById('contributionError')
    };

    // Clear previous errors
    Object.values(errorMessages).forEach(el => {
      if (el) el.textContent = '';
    });

    switch (this.currentStep) {
      case 1:
        return this.validateStep1();
      case 2:
        return this.validateStep2();
      case 3:
        return this.validateStep3();
      case 4:
        return true; // Turn order is optional to rearrange
      default:
        return true;
    }
  }

  validateStep1() {
    let isValid = true;
    const groupName = document.getElementById('groupName').value.trim();
    const currency = document.getElementById('currency').value;
    const contribution = parseInt(document.getElementById('monthlyContribution').value);
    const groupSize = parseInt(document.getElementById('groupSize').value);
    const startMonth = document.getElementById('startMonth').value;

    if (!groupName || groupName.length < 3) {
      document.getElementById('groupNameError').textContent = 'Group name must be at least 3 characters';
      isValid = false;
    }

    if (!currency) {
      isValid = false;
    }

    if (!contribution || contribution < 100) {
      document.getElementById('contributionError').textContent = 'Minimum contribution is 100';
      isValid = false;
    }

    if (!groupSize || groupSize < 3 || groupSize > 50) {
      isValid = false;
      this.showNotification('Group size must be between 3 and 50', 'error');
    }

    if (!startMonth) {
      isValid = false;
      this.showNotification('Please select a start month', 'error');
    }

    return isValid;
  }

  validateStep2() {
    const endDay = parseInt(document.getElementById('paymentEndDay').value);
    const penalty = parseInt(document.getElementById('penaltyAmount').value);
    const policy = document.getElementById('turnOrderPolicy').value;

    if (!endDay || endDay < 1 || endDay > 28) {
      this.showNotification('Payment end day must be between 1 and 28', 'error');
      return false;
    }

    if (penalty < 0) {
      this.showNotification('Penalty amount cannot be negative', 'error');
      return false;
    }

    if (!policy) {
      this.showNotification('Please select a turn order policy', 'error');
      return false;
    }

    return true;
  }

  validateStep3() {
    const groupSize = parseInt(document.getElementById('groupSize').value);
    // groupSize represents members excluding admin
    const requiredMembers = groupSize;

    if (this.memberEmails.length < requiredMembers) {
      this.showNotification(`Please add ${requiredMembers} members (currently ${this.memberEmails.length})`, 'error');
      return false;
    }

    return true;
  }

  saveCurrentStepData() {
    switch (this.currentStep) {
      case 1:
        this.formData.groupName = document.getElementById('groupName').value.trim();
        this.formData.currency = document.getElementById('currency').value;
        this.formData.monthlyContribution = parseInt(document.getElementById('monthlyContribution').value);
        this.formData.groupSize = parseInt(document.getElementById('groupSize').value);
        this.formData.startMonth = document.getElementById('startMonth').value;
        break;
      case 2:
        this.formData.paymentEndDay = parseInt(document.getElementById('paymentEndDay').value);
        this.formData.penaltyAmount = parseInt(document.getElementById('penaltyAmount').value);
        this.formData.turnOrderPolicy = document.getElementById('turnOrderPolicy').value;
        break;
    }
  }

  async handleSubmit(e) {
    e.preventDefault();

    if (!this.validateCurrentStep()) {
      return;
    }

    this.saveCurrentStepData();

    // Show loading modal
    document.getElementById('loadingModal').style.display = 'flex';

    try {
      // Validate members array
      if (!this.memberEmails || !Array.isArray(this.memberEmails) || this.memberEmails.length === 0) {
        throw new Error('Please add at least one member email address');
      }

      // Validate all required fields
      if (!this.formData.groupName || !this.formData.currency || !this.formData.monthlyContribution || 
          !this.formData.groupSize || !this.formData.startMonth || !this.formData.paymentEndDay || 
          !this.formData.turnOrderPolicy) {
        throw new Error('Please fill in all required fields');
      }

      // Ensure startMonth is in correct format (YYYY-MM)
      let startMonth = this.formData.startMonth;
      if (startMonth && !startMonth.includes('-')) {
        // If it's not in YYYY-MM format, try to convert it
        const date = new Date(startMonth);
        if (!isNaN(date.getTime())) {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          startMonth = `${year}-${month}`;
        }
      }

      const payload = {
        groupName: this.formData.groupName.trim(),
        currency: this.formData.currency,
        monthlyContribution: parseInt(this.formData.monthlyContribution),
        groupSize: parseInt(this.formData.groupSize),
        startMonth: startMonth,
        paymentWindowEndDay: parseInt(this.formData.paymentEndDay),
        penaltyRules: parseInt(this.formData.penaltyAmount) || 0,
        turnOrderPolicy: this.formData.turnOrderPolicy,
        members: this.memberEmails.filter(email => email && email.trim()) // Filter out empty emails
      };

      // Add turn order if fixed policy
      if (this.formData.turnOrderPolicy === 'fixed' && this.turnOrder && this.turnOrder.length > 0) {
        payload.turnOrder = this.turnOrder;
      }

      console.log('Creating group with payload:', payload);
      const response = await apiPost('/groups', payload);

      if (response.success) {
        this.showNotification('Group created successfully!', 'success');
        setTimeout(() => {
          window.location.href = `groupDetail.html?groupId=${response.data._id}`;
        }, 1500);
      } else {
        // Show detailed validation errors if available
        let errorMessage = response.message || 'Failed to create group';
        if (response.errors && Array.isArray(response.errors)) {
          errorMessage = 'Validation errors:\n' + response.errors.join('\n');
        }
        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error('Error creating group:', error);
      console.error('Error details:', {
        message: error.message,
        errors: error.errors,
        response: error.response,
        status: error.status
      });
      
      document.getElementById('loadingModal').style.display = 'none';
      
      // Display detailed error message
      let errorMessage = error.message || 'Failed to create group';
      
      // Check if error has detailed validation errors
      if (error.errors && Array.isArray(error.errors) && error.errors.length > 0) {
        errorMessage = 'Validation errors:\n\n' + error.errors.join('\n');
        console.error('Validation errors:', error.errors);
      } else if (error.response && error.response.errors && Array.isArray(error.response.errors)) {
        errorMessage = 'Validation errors:\n\n' + error.response.errors.join('\n');
        console.error('Validation errors from response:', error.response.errors);
      }
      
      // Show error in alert for better visibility
      alert(errorMessage);
      this.showNotification(errorMessage, 'error');
    }
  }

  showNotification(message, type = 'info') {
    const container = document.getElementById('notification-container');
    if (!container) return;

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    container.appendChild(notification);

    setTimeout(() => {
      notification.classList.add('fade-out');
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }
}

// Initialize page and expose to global scope for button clicks
window.createGroupPage = new CreateGroupPage();
document.addEventListener('DOMContentLoaded', () => {
  window.createGroupPage.init();
});