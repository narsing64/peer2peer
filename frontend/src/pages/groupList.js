// src/pages/groupList.js

import storage from '../shared/storage.js';
import api from '../shared/api.js';
import { GROUP_STATUS, ROLE } from '../shared/constants.js';

class GroupListPage {
  constructor() {
    this.currentPage = 1;
    this.limit = 9;
    this.currentFilter = 'all';
    this.groups = [];
    this.totalPages = 1;
  }

  async init() {
    // Check authentication
    if (!storage.isAuthenticated()) {
      window.location.href = 'signin.html';
      return;
    }

    this.setupEventListeners();
    await this.loadGroups();
  }

  setupEventListeners() {
    // Create Group Button
    const createBtn = document.getElementById('createGroupBtn');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        window.location.href = 'createGroup.html';
      });
    }

    // Filter Tabs
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        // Remove active class from all
        tabButtons.forEach(b => b.classList.remove('active'));
        // Add to clicked
        e.target.classList.add('active');
        
        this.currentFilter = e.target.dataset.filter;
        this.currentPage = 1;
        this.loadGroups();
      });
    });

    // Pagination
    document.getElementById('prevPage')?.addEventListener('click', () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this.loadGroups();
      }
    });

    document.getElementById('nextPage')?.addEventListener('click', () => {
      if (this.currentPage < this.totalPages) {
        this.currentPage++;
        this.loadGroups();
      }
    });
  }

  async loadGroups() {
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    const groupsGrid = document.getElementById('groupsGrid');
    const pagination = document.getElementById('pagination');

    // Show loading
    loadingState.style.display = 'block';
    emptyState.style.display = 'none';
    groupsGrid.style.display = 'none';
    pagination.style.display = 'none';

    try {
      const response = await api.get(`/groups?page=${this.currentPage}&limit=${this.limit}`);
      
      if (response.success) {
        this.groups = response.groups || [];
        this.totalPages = response.pagination?.totalPages || 1;

        // Filter groups based on selected tab
        const filteredGroups = this.filterGroups(this.groups);

        loadingState.style.display = 'none';

        if (filteredGroups.length === 0) {
          emptyState.style.display = 'block';
        } else {
          groupsGrid.style.display = 'grid';
          this.renderGroups(filteredGroups);
          
          if (this.totalPages > 1) {
            pagination.style.display = 'flex';
            this.updatePagination();
          }
        }
      }
    } catch (error) {
      console.error('Error loading groups:', error);
      loadingState.style.display = 'none';
      emptyState.style.display = 'block';
      this.showNotification('Failed to load groups', 'error');
    }
  }

  filterGroups(groups) {
    switch (this.currentFilter) {
      case 'admin':
        return groups.filter(g => g.role === ROLE.ADMIN);
      case 'member':
        return groups.filter(g => g.role === ROLE.MEMBER);
      case 'pending':
        return groups.filter(g => g.joinStatus === 'pending');
      default:
        return groups;
    }
  }

  renderGroups(groups) {
    const grid = document.getElementById('groupsGrid');
    grid.innerHTML = '';

    groups.forEach(group => {
      const card = this.createGroupCard(group);
      grid.appendChild(card);
    });
  }

  createGroupCard(group) {
    const card = document.createElement('div');
    card.className = 'group-card';
    card.onclick = () => this.navigateToGroup(group.groupId, group.joinStatus);

    const statusClass = `status-${group.status || 'active'}`;
    const roleClass = group.role === ROLE.ADMIN ? 'role-admin' : 'role-member';
    
    // Calculate progress
    const progress = group.currentPayoutMonth 
      ? Math.round((group.currentPayoutMonth / group.duration) * 100)
      : 0;

    card.innerHTML = `
      <div class="group-card-header">
        <div>
          <div class="group-name">${this.escapeHtml(group.groupName)}</div>
          <span class="group-role ${roleClass}">${group.role || 'Member'}</span>
        </div>
        <div class="group-status ${statusClass}"></div>
      </div>

      <div class="group-info">
        <div class="info-row">
          <span class="info-label">Members</span>
          <span class="info-value">${group.memberCount || 0}/${group.groupSize || 0}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Contribution</span>
          <span class="info-value">${group.currency || 'Rs.'} ${this.formatNumber(group.monthlyContribution || 0)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Duration</span>
          <span class="info-value">${group.duration || 0} months</span>
        </div>
        ${group.status === 'active' ? `
          <div class="info-row">
            <span class="info-label">Current Month</span>
            <span class="info-value">Month ${(group.currentPayoutMonth || 0) + 1}</span>
          </div>
        ` : ''}
      </div>

      ${group.status === 'active' ? `
        <div class="group-progress">
          <div class="progress-label">
            <span>Progress</span>
            <span>${progress}%</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width: ${progress}%"></div>
          </div>
        </div>
      ` : ''}

      <div class="group-actions">
        ${this.getActionButtons(group)}
      </div>
    `;

    return card;
  }

  getActionButtons(group) {
    if (group.joinStatus === 'pending') {
      return `
        <button class="btn-action" onclick="event.stopPropagation(); window.location.href='groupInvite.html?groupId=${group.groupId}'">
          Accept Invite
        </button>
      `;
    }

    if (group.role === ROLE.ADMIN) {
      return `
        <button class="btn-secondary" onclick="event.stopPropagation(); window.location.href='groupDetail.html?groupId=${group.groupId}'">
          Manage
        </button>
        <button class="btn-action" onclick="event.stopPropagation(); window.location.href='groupDetail.html?groupId=${group.groupId}&tab=payments'">
          Payments
        </button>
      `;
    }

    return `
      <button class="btn-action" onclick="event.stopPropagation(); window.location.href='groupDetail.html?groupId=${group.groupId}'">
        View Details
      </button>
    `;
  }

  navigateToGroup(groupId, joinStatus) {
    if (joinStatus === 'pending') {
      window.location.href = `groupInvite.html?groupId=${groupId}`;
    } else {
      window.location.href = `groupDetail.html?groupId=${groupId}`;
    }
  }

  updatePagination() {
    const prevBtn = document.getElementById('prevPage');
    const nextBtn = document.getElementById('nextPage');
    const pageInfo = document.getElementById('pageInfo');

    prevBtn.disabled = this.currentPage === 1;
    nextBtn.disabled = this.currentPage === this.totalPages;
    pageInfo.textContent = `Page ${this.currentPage} of ${this.totalPages}`;
  }

  formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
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
}

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
  const page = new GroupListPage();
  page.init();
});