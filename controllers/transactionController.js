const mongoose = require('mongoose');
const Stock = require('../models/Stock');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Portfolio = require('../models/Portfolio');

// @desc    Buy stock
// @route   POST /api/transactions/buy
// @access  Private
const buyStock = async (req, res, next) => {
  // Start session for transaction
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { stockId, quantity } = req.body;

    if (!stockId || !quantity || quantity <= 0) {
      res.status(400);
      throw new Error('Please provide a valid stock ID and quantity greater than zero');
    }

    if (!Number.isInteger(Number(quantity))) {
      res.status(400);
      throw new Error('Quantity must be an integer');
    }

    // Find stock
    const stock = await Stock.findById(stockId).session(session);
    if (!stock) {
      res.status(404);
      throw new Error('Stock not found');
    }

    const totalCost = stock.price * quantity;

    // Check user balance
    const user = await User.findById(req.user._id).session(session);
    if (user.balance < totalCost) {
      res.status(400);
      throw new Error(`Insufficient funds. Required: $${totalCost.toFixed(2)}, Available: $${user.balance.toFixed(2)}`);
    }

    // 1. Deduct balance from user
    user.balance -= totalCost;
    await user.save({ session });

    // 2. Update Portfolio
    let portfolioItem = await Portfolio.findOne({ user: req.user._id, stock: stockId }).session(session);

    if (portfolioItem) {
      const existingQuantity = portfolioItem.quantity;
      const existingAvgPrice = portfolioItem.averagePrice;
      
      const newQuantity = existingQuantity + Number(quantity);
      // Average price calculation: (old total cost + new cost) / new quantity
      const newAvgPrice = ((existingQuantity * existingAvgPrice) + totalCost) / newQuantity;

      portfolioItem.quantity = newQuantity;
      portfolioItem.averagePrice = Number(newAvgPrice.toFixed(4));
      await portfolioItem.save({ session });
    } else {
      portfolioItem = await Portfolio.create(
        [
          {
            user: req.user._id,
            stock: stockId,
            quantity: Number(quantity),
            averagePrice: stock.price,
          },
        ],
        { session }
      );
    }

    // 3. Create Transaction Log
    const transaction = await Transaction.create(
      [
        {
          user: req.user._id,
          stock: stockId,
          type: 'BUY',
          quantity: Number(quantity),
          price: stock.price,
          totalAmount: totalCost,
        },
      ],
      { session }
    );

    // Commit Transaction
    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      success: true,
      message: `Successfully bought ${quantity} shares of ${stock.symbol}`,
      data: {
        transaction: transaction[0],
        newBalance: user.balance,
      },
    });
  } catch (error) {
    // Abort Transaction
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// @desc    Sell stock
// @route   POST /api/transactions/sell
// @access  Private
const sellStock = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { stockId, quantity } = req.body;

    if (!stockId || !quantity || quantity <= 0) {
      res.status(400);
      throw new Error('Please provide a valid stock ID and quantity greater than zero');
    }

    if (!Number.isInteger(Number(quantity))) {
      res.status(400);
      throw new Error('Quantity must be an integer');
    }

    // Find stock
    const stock = await Stock.findById(stockId).session(session);
    if (!stock) {
      res.status(404);
      throw new Error('Stock not found');
    }

    // Check portfolio holdings
    const portfolioItem = await Portfolio.findOne({ user: req.user._id, stock: stockId }).session(session);
    if (!portfolioItem || portfolioItem.quantity < quantity) {
      res.status(400);
      const owned = portfolioItem ? portfolioItem.quantity : 0;
      throw new Error(`Insufficient shares. Attempted to sell ${quantity}, but you only own ${owned} shares of ${stock.symbol}`);
    }

    const saleValue = stock.price * quantity;

    // 1. Add revenue to user's balance
    const user = await User.findById(req.user._id).session(session);
    user.balance += saleValue;
    await user.save({ session });

    // 2. Update/Delete Portfolio
    portfolioItem.quantity -= Number(quantity);
    if (portfolioItem.quantity === 0) {
      await Portfolio.findByIdAndDelete(portfolioItem._id).session(session);
    } else {
      await portfolioItem.save({ session });
    }

    // 3. Create Transaction Log
    const transaction = await Transaction.create(
      [
        {
          user: req.user._id,
          stock: stockId,
          type: 'SELL',
          quantity: Number(quantity),
          price: stock.price,
          totalAmount: saleValue,
        },
      ],
      { session }
    );

    // Commit Transaction
    await session.commitTransaction();
    session.endSession();

    res.status(200).json({
      success: true,
      message: `Successfully sold ${quantity} shares of ${stock.symbol}`,
      data: {
        transaction: transaction[0],
        newBalance: user.balance,
      },
    });
  } catch (error) {
    // Abort Transaction
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// @desc    Get user's transactions (Admin can view all)
// @route   GET /api/transactions/history
// @access  Private
const getTransactionHistory = async (req, res, next) => {
  try {
    let query = { user: req.user._id };

    // If admin, they can request all history using ?all=true
    if (req.user.role === 'ADMIN' && req.query.all === 'true') {
      query = {};
    }

    const transactions = await Transaction.find(query)
      .populate('stock', 'symbol name price')
      .populate('user', 'username email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  buyStock,
  sellStock,
  getTransactionHistory,
};
