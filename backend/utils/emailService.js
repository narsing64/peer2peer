// backend/utils/emailService.js
const nodemailer = require('nodemailer');
const notificationConfig = require('../config/notificationConfig');

// Create transporter
const transporter = nodemailer.createTransport(notificationConfig.email);

// Send email
exports.sendEmail = async (to, subject, message) => {
  try {
    const mailOptions = {
      from: notificationConfig.email.from,
      to,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #4F46E5; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">Peer2Loan</h1>
          </div>
          <div style="padding: 30px; background-color: #f9fafb;">
            <div style="background-color: white; padding: 20px; border-radius: 8px;">
              ${message}
            </div>
          </div>
          <div style="background-color: #1f2937; padding: 15px; text-align: center; color: #9ca3af; font-size: 12px;">
            <p>This is an automated message from Peer2Loan. Please do not reply to this email.</p>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email sending error:', error);
    return { success: false, error: error.message };
  }
};