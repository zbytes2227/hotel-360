const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema(
  {
    // Business Info
    businessName: { type: String, required: true, default: "Your Business Name" },
    businessAddress: { type: String, required: true, default: "" },

    // Invoice Meta Information
    invoiceMeta: {
      title: { type: String, required: true, default: "Invoice - {orderId}" },
      author: { type: String, required: true, default: "Your Company Name" },
      subject: { type: String, required: true, default: "Invoice" },
      keywords: { type: String, required: true, default: "invoice, order, receipt" },
    },

    // Print Configurations
    printOptions: {
      printWithFooter: { type: Boolean, default: true },
      printWithLogo: { type: Boolean, default: true },
      printWithPaymentHistory: { type: Boolean, default: true },
      printWithNote: { type: Boolean, default: true },
    },

    productCategories: {
      type: [String],  
      default: [],     
    },

  },
  {
    collection: 'Settings',
    timestamps: true,
  }
);

// Prevent model overwrite issue in dev
mongoose.models = {};
const Settings = mongoose.model('Settings', SettingsSchema);
module.exports = Settings;
