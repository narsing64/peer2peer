// backend/controllers/ledgerController.js
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const Payment = require('../models/Payment');
const Payout = require('../models/Payout');
const { JOIN_STATUS } = require('../config/constants');

// Try to require pdfkit, but make it optional
let PDFDocument;
try {
  PDFDocument = require('pdfkit');
} catch (error) {
  console.warn('PDFKit not installed. PDF generation will be disabled. Install with: npm install pdfkit');
}

// @desc    Generate PDF ledger for group
// @route   GET /api/ledger/:groupId/pdf
// @access  Private
exports.generateGroupLedgerPDF = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId)
      .populate('adminId', 'fullName email');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is a member
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      joinStatus: JOIN_STATUS.ACCEPTED
    });

    if (!membership && group.adminId._id.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Get all payments
    const payments = await Payment.find({ groupId })
      .populate('memberId', 'fullName email')
      .sort({ cycleMonth: 1, createdAt: 1 });

    // Get all payouts
    const payouts = await Payout.find({ groupId })
      .sort({ cycleMonth: 1 });

    // Get all members
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).populate('userId', 'fullName email');

    // Check if PDFKit is available
    if (!PDFDocument) {
      return res.status(503).json({
        success: false,
        message: 'PDF generation is not available. Please install pdfkit: npm install pdfkit'
      });
    }

    // Create PDF
    const doc = new PDFDocument({ margin: 50 });
    
    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="group-ledger-${groupId}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Header
    doc.fontSize(20).text(group.groupName, { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Group Ledger Report`, { align: 'center' });
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' });
    doc.moveDown(2);

    // Group Information
    doc.fontSize(14).text('Group Information', { underline: true });
    doc.fontSize(10);
    doc.text(`Admin: ${group.adminId.fullName}`);
    doc.text(`Currency: ${group.currency}`);
    doc.text(`Monthly Contribution: ${group.currency}${group.monthlyContribution}`);
    doc.text(`Group Size: ${group.groupSize}`);
    doc.text(`Duration: ${group.duration} months`);
    doc.text(`Status: ${group.groupStatus}`);
    doc.moveDown();

    // Summary
    doc.fontSize(14).text('Summary', { underline: true });
    doc.fontSize(10);
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalPenalty = payments.reduce((sum, p) => sum + (p.penalty || 0), 0);
    const totalBase = totalAmount - totalPenalty;
    doc.text(`Total Transactions: ${payments.length}`);
    doc.text(`Total Amount Collected: ${group.currency}${totalAmount.toFixed(2)}`);
    doc.text(`Total Base Amount: ${group.currency}${totalBase.toFixed(2)}`);
    doc.text(`Total Penalties: ${group.currency}${totalPenalty.toFixed(2)}`);
    doc.moveDown();

    // Transactions by Month
    const ledgerByMonth = {};
    payments.forEach(payment => {
      const month = payment.cycleMonth;
      if (!ledgerByMonth[month]) {
        ledgerByMonth[month] = [];
      }
      ledgerByMonth[month].push(payment);
    });

    Object.keys(ledgerByMonth).sort((a, b) => parseInt(a) - parseInt(b)).forEach(month => {
      doc.addPage();
      doc.fontSize(14).text(`Month ${parseInt(month) + 1} Transactions`, { underline: true });
      doc.moveDown();

      const transactions = ledgerByMonth[month];
      const monthTotal = transactions.reduce((sum, t) => sum + t.amount, 0);
      const monthPenalty = transactions.reduce((sum, t) => sum + (t.penalty || 0), 0);

      transactions.forEach((payment, index) => {
        doc.fontSize(10);
        doc.text(`${index + 1}. ${payment.memberId.fullName}`, { continued: true });
        doc.text(`Status: ${payment.status}`, { align: 'right' });
        doc.text(`   Amount: ${group.currency}${payment.amount.toFixed(2)}`, { indent: 20 });
        if (payment.penalty > 0) {
          doc.text(`   Penalty: ${group.currency}${payment.penalty.toFixed(2)}`, { indent: 20 });
        }
        if (payment.submissionDate) {
          doc.text(`   Date: ${new Date(payment.submissionDate).toLocaleDateString()}`, { indent: 20 });
        }
        doc.moveDown(0.5);
      });

      doc.moveDown();
      doc.fontSize(12).text(`Month Total: ${group.currency}${monthTotal.toFixed(2)}`, { align: 'right' });
      if (monthPenalty > 0) {
        doc.text(`Month Penalties: ${group.currency}${monthPenalty.toFixed(2)}`, { align: 'right' });
      }
    });

    // Payouts Summary
    if (payouts.length > 0) {
      doc.addPage();
      doc.fontSize(14).text('Payouts Summary', { underline: true });
      doc.moveDown();

      payouts.forEach((payout, index) => {
        doc.fontSize(10);
        doc.text(`${index + 1}. Month ${payout.cycleMonth + 1}`, { continued: true });
        doc.text(`Status: ${payout.payoutStatus}`, { align: 'right' });
        doc.text(`   Recipient: ${payout.recipientName}`, { indent: 20 });
        doc.text(`   Amount: ${group.currency}${payout.totalPotAmount.toLocaleString()}`, { indent: 20 });
        if (payout.payoutDate) {
          doc.text(`   Date: ${new Date(payout.payoutDate).toLocaleDateString()}`, { indent: 20 });
        }
        doc.moveDown(0.5);
      });
    }

    // Finalize PDF
    doc.end();
  } catch (error) {
    next(error);
  }
};

// @desc    Generate summary report
// @route   GET /api/ledger/:groupId/summary
// @access  Private
exports.getGroupSummaryReport = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const userId = req.user._id;

    const group = await Group.findById(groupId)
      .populate('adminId', 'fullName email');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found'
      });
    }

    // Verify user is a member
    const membership = await GroupMember.findOne({
      groupId,
      userId,
      joinStatus: JOIN_STATUS.ACCEPTED
    });

    if (!membership && group.adminId._id.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this group'
      });
    }

    // Get all payments
    const payments = await Payment.find({ groupId })
      .populate('memberId', 'fullName email')
      .sort({ cycleMonth: 1, createdAt: 1 });

    // Get all payouts
    const payouts = await Payout.find({ groupId })
      .sort({ cycleMonth: 1 });

    // Get all members
    const members = await GroupMember.find({
      groupId,
      joinStatus: JOIN_STATUS.ACCEPTED
    }).populate('userId', 'fullName email');

    // Calculate summary statistics
    const totalTransactions = payments.length;
    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const totalPenalty = payments.reduce((sum, p) => sum + (p.penalty || 0), 0);
    const totalBase = totalAmount - totalPenalty;

    // Payment status breakdown
    const statusBreakdown = {
      paid: payments.filter(p => p.status === 'paid' || p.status === 'approved').length,
      pending: payments.filter(p => p.status === 'pending' || p.status === 'pending_approval').length,
      late: payments.filter(p => p.status === 'late_paid').length
    };

    // Monthly breakdown
    const monthlyBreakdown = {};
    payments.forEach(payment => {
      const month = payment.cycleMonth;
      if (!monthlyBreakdown[month]) {
        monthlyBreakdown[month] = {
          month: month + 1,
          totalAmount: 0,
          totalPenalty: 0,
          transactionCount: 0,
          paidCount: 0,
          pendingCount: 0
        };
      }
      monthlyBreakdown[month].totalAmount += payment.amount;
      monthlyBreakdown[month].totalPenalty += (payment.penalty || 0);
      monthlyBreakdown[month].transactionCount += 1;
      if (payment.status === 'paid' || payment.status === 'approved') {
        monthlyBreakdown[month].paidCount += 1;
      } else if (payment.status === 'pending' || payment.status === 'pending_approval') {
        monthlyBreakdown[month].pendingCount += 1;
      }
    });

    // Member performance
    const memberPerformance = members.map(member => {
      const memberPayments = payments.filter(
        p => p.memberId._id.toString() === member.userId._id.toString()
      );
      const paidCount = memberPayments.filter(
        p => p.status === 'paid' || p.status === 'approved'
      ).length;
      const pendingCount = memberPayments.filter(
        p => p.status === 'pending' || p.status === 'pending_approval'
      ).length;
      const totalMemberAmount = memberPayments.reduce((sum, p) => sum + p.amount, 0);
      const totalMemberPenalty = memberPayments.reduce((sum, p) => sum + (p.penalty || 0), 0);

      return {
        memberId: member.userId._id,
        memberName: member.userId.fullName,
        totalPayments: memberPayments.length,
        paidCount,
        pendingCount,
        totalAmount: totalMemberAmount,
        totalPenalty: totalMemberPenalty,
        punctualityRate: memberPayments.length > 0 
          ? ((paidCount / memberPayments.length) * 100).toFixed(2) 
          : '0.00'
      };
    });

    res.status(200).json({
      success: true,
      data: {
        group: {
          groupId: group._id,
          groupName: group.groupName,
          adminName: group.adminId.fullName,
          currency: group.currency,
          groupSize: group.groupSize,
          duration: group.duration,
          status: group.groupStatus,
          currentMonth: group.currentPayoutMonth + 1
        },
        summary: {
          totalTransactions,
          totalAmount: totalAmount.toFixed(2),
          totalBase: totalBase.toFixed(2),
          totalPenalty: totalPenalty.toFixed(2),
          statusBreakdown,
          averageTransactionAmount: (totalAmount / totalTransactions || 0).toFixed(2)
        },
        monthlyBreakdown: Object.values(monthlyBreakdown),
        memberPerformance,
        payouts: payouts.map(p => ({
          cycleMonth: p.cycleMonth + 1,
          recipientName: p.recipientName,
          amount: p.totalPotAmount,
          status: p.payoutStatus,
          date: p.payoutDate
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

