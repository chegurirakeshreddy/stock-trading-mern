const User = require('../models/User');
const Stock = require('../models/Stock');
const Transaction = require('../models/Transaction');
const Portfolio = require('../models/Portfolio');

// @desc    Get dashboard metrics and user lists
// @route   GET /api/admin/dashboard
// @access  Private/Admin
const getAdminStats = async (req, res, next) => {
  try {
    // 1. Core Counts
    const totalUsers = await User.countDocuments({ role: 'USER' });
    const totalAdmins = await User.countDocuments({ role: 'ADMIN' });
    const totalStocks = await Stock.countDocuments();
    const totalTransactions = await Transaction.countDocuments();

    // 2. Aggregate Transactions Volume
    const transactionStats = await Transaction.aggregate([
      {
        $group: {
          _id: null,
          totalVolume: { $sum: '$totalAmount' },
          buyVolume: {
            $sum: { $cond: [{ $eq: ['$type', 'BUY'] }, '$totalAmount', 0] },
          },
          sellVolume: {
            $sum: { $cond: [{ $eq: ['$type', 'SELL'] }, '$totalAmount', 0] },
          },
        },
      },
    ]);

    const totalVolume = transactionStats.length > 0 ? transactionStats[0].totalVolume : 0;
    const buyVolume = transactionStats.length > 0 ? transactionStats[0].buyVolume : 0;
    const sellVolume = transactionStats.length > 0 ? transactionStats[0].sellVolume : 0;

    // 3. User Cash Distribution
    const cashStats = await User.aggregate([
      {
        $group: {
          _id: null,
          totalCash: { $sum: '$balance' },
          avgCash: { $avg: '$balance' },
        },
      },
    ]);

    const totalCash = cashStats.length > 0 ? cashStats[0].totalCash : 0;
    const avgCash = cashStats.length > 0 ? cashStats[0].avgCash : 0;

    // 4. Fetch list of users for administration (exclude passwords)
    const usersList = await User.find({}).select('-password').sort({ createdAt: -1 });

    // 5. Fetch recent transactions with user/stock info
    const recentTransactions = await Transaction.find({})
      .populate('user', 'username email')
      .populate('stock', 'symbol name price')
      .sort({ createdAt: -1 })
      .limit(10);

    // 6. Aggregate stock distribution in portfolios
    const stockDistribution = await Portfolio.aggregate([
      {
        $group: {
          _id: '$stock',
          totalSharesOwned: { $sum: '$quantity' },
          holdersCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'stocks',
          localField: '_id',
          foreignField: '_id',
          as: 'stockInfo',
        },
      },
      {
        $unwind: '$stockInfo',
      },
      {
        $project: {
          _id: 1,
          symbol: '$stockInfo.symbol',
          name: '$stockInfo.name',
          price: '$stockInfo.price',
          totalSharesOwned: 1,
          holdersCount: 1,
          totalValue: { $multiply: ['$totalSharesOwned', '$stockInfo.price'] },
        },
      },
      {
        $sort: { totalValue: -1 },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        counters: {
          totalUsers,
          totalAdmins,
          totalStocks,
          totalTransactions,
        },
        volume: {
          totalVolume: Number(totalVolume.toFixed(2)),
          buyVolume: Number(buyVolume.toFixed(2)),
          sellVolume: Number(sellVolume.toFixed(2)),
        },
        balances: {
          totalCashSystem: Number(totalCash.toFixed(2)),
          averageCashPerUser: Number(avgCash.toFixed(2)),
        },
        users: usersList,
        stockHoldingsDistribution: stockDistribution,
        recentTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminStats,
};
