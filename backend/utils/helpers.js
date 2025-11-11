// backend/utils/helpers.js

// Calculate cycle month from start date
exports.getCurrentCycleMonth = (startDate) => {
  const start = new Date(startDate);
  const now = new Date();
  
  const yearsDiff = now.getFullYear() - start.getFullYear();
  const monthsDiff = now.getMonth() - start.getMonth();
  
  return yearsDiff * 12 + monthsDiff;
};

// Get month year string (MM-YYYY)
exports.getMonthYearString = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${month}-${year}`;
};

// Get date for specific cycle month
exports.getDateForCycleMonth = (startDate, cycleMonth) => {
  const date = new Date(startDate);
  date.setMonth(date.getMonth() + cycleMonth);
  return date;
};

// Check if payment window is open
exports.isPaymentWindowOpen = (startDate, cycleMonth, endDay) => {
  const now = new Date();
  const cycleDate = exports.getDateForCycleMonth(startDate, cycleMonth);
  
  const windowStart = new Date(cycleDate.getFullYear(), cycleDate.getMonth(), 1);
  const windowEnd = new Date(cycleDate.getFullYear(), cycleDate.getMonth(), endDay, 23, 59, 59);
  
  return now >= windowStart && now <= windowEnd;
};

// Check if payment window is closed
exports.isPaymentWindowClosed = (startDate, cycleMonth, endDay) => {
  const now = new Date();
  const cycleDate = exports.getDateForCycleMonth(startDate, cycleMonth);
  const windowEnd = new Date(cycleDate.getFullYear(), cycleDate.getMonth(), endDay, 23, 59, 59);
  
  return now > windowEnd;
};

// Generate random turn order
exports.generateRandomTurnOrder = (memberIds) => {
  const shuffled = [...memberIds];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// Format currency amount
exports.formatCurrency = (amount, currency) => {
  return `${currency}${amount.toLocaleString()}`;
};

// Calculate days until date
exports.daysUntil = (targetDate) => {
  const now = new Date();
  const target = new Date(targetDate);
  const diffTime = target - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Get payment window dates for cycle
exports.getPaymentWindowDates = (startDate, cycleMonth, endDay) => {
  const cycleDate = exports.getDateForCycleMonth(startDate, cycleMonth);
  
  return {
    startDate: new Date(cycleDate.getFullYear(), cycleDate.getMonth(), 1),
    endDate: new Date(cycleDate.getFullYear(), cycleDate.getMonth(), endDay, 23, 59, 59)
  };
};