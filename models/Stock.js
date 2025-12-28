const mongoose = require('mongoose');

const StockSchema = new mongoose.Schema({
  symbol: { type: String, required: true, trim: true },
  name:   { type: String, required: false, trim: true },
  price:  { type: Number, required: true, min: 0 },
  change: { type: String, required: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Stock', StockSchema);
