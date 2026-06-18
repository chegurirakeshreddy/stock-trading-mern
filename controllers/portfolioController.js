const Portfolio = require('../models/Portfolio');
const User = require('../models/User');

// @desc    Get user portfolio with real-time value and profit/loss calculations
// @route   GET /api/portfolio
// @access  Private
const getPortfolio = async (req, res, next) => {
  try {
    const portfolioItems = await Portfolio.find({ user: req.user._id })
      .populate('stock', 'symbol name price change category');

    const user = await User.findById(req.user._id);

    let totalCostBasis = 0;
    let totalCurrentPortfolioValue = 0;

    const holdings = portfolioItems.map((item) => {
      // If stock has been deleted or is missing, handle fallback values
      const stockPrice = item.stock ? item.stock.price : item.averagePrice;
      const symbol = item.stock ? item.stock.symbol : 'UNKNOWN';
      const name = item.stock ? item.stock.name : 'Unknown Stock';
      const change = item.stock ? item.stock.change : 0;
      const category = item.stock ? item.stock.category : 'N/A';

      const costBasis = item.quantity * item.averagePrice;
      const currentValue = item.quantity * stockPrice;
      const profitLoss = currentValue - costBasis;
      const profitLossPercent = costBasis > 0 ? (profitLoss / costBasis) * 100 : 0;

      totalCostBasis += costBasis;
      totalCurrentPortfolioValue += currentValue;

      return {
        stockId: item.stock ? item.stock._id : null,
        symbol,
        name,
        category,
        quantity: item.quantity,
        averageBuyPrice: item.averagePrice,
        currentPrice: stockPrice,
        priceChangePercent: change,
        costBasis: Number(costBasis.toFixed(2)),
        currentValue: Number(currentValue.toFixed(2)),
        profitLoss: Number(profitLoss.toFixed(2)),
        profitLossPercent: Number(profitLossPercent.toFixed(2)),
      };
    });

    const totalProfitLoss = totalCurrentPortfolioValue - totalCostBasis;
    const totalProfitLossPercent = totalCostBasis > 0 ? (totalProfitLoss / totalCostBasis) * 100 : 0;
    const netAssetValue = totalCurrentPortfolioValue + user.balance;

    res.status(200).json({
      success: true,
      data: {
        holdings,
        summary: {
          cashBalance: Number(user.balance.toFixed(2)),
          portfolioValue: Number(totalCurrentPortfolioValue.toFixed(2)),
          netAssetValue: Number(netAssetValue.toFixed(2)),
          totalCostBasis: Number(totalCostBasis.toFixed(2)),
          totalProfitLoss: Number(totalProfitLoss.toFixed(2)),
          totalProfitLossPercent: Number(totalProfitLossPercent.toFixed(2)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPortfolio,
};
