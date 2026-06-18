const Stock = require('../models/Stock');

// @desc    Get all stocks
// @route   GET /api/stocks
// @access  Public
const getStocks = async (req, res, next) => {
  try {
    const stocks = await Stock.find({});
    res.status(200).json({
      success: true,
      count: stocks.length,
      data: stocks,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single stock by ID
// @route   GET /api/stocks/:id
// @access  Public
const getStockById = async (req, res, next) => {
  try {
    const stock = await Stock.findById(req.params.id);

    if (!stock) {
      res.status(404);
      throw new Error('Stock not found');
    }

    res.status(200).json({
      success: true,
      data: stock,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new stock
// @route   POST /api/stocks
// @access  Private/Admin
const createStock = async (req, res, next) => {
  try {
    const { symbol, name, price, description, category, change } = req.body;

    if (!symbol || !name || price === undefined) {
      res.status(400);
      throw new Error('Please enter symbol, name, and price');
    }

    const stockExists = await Stock.findOne({ symbol: symbol.toUpperCase() });
    if (stockExists) {
      res.status(400);
      throw new Error(`Stock with symbol ${symbol.toUpperCase()} already exists`);
    }

    const stock = await Stock.create({
      symbol: symbol.toUpperCase(),
      name,
      price,
      description,
      category,
      change: change || 0,
    });

    res.status(201).json({
      success: true,
      data: stock,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a stock
// @route   PUT /api/stocks/:id
// @access  Private/Admin
const updateStock = async (req, res, next) => {
  try {
    const { symbol, name, price, description, category, change } = req.body;

    let stock = await Stock.findById(req.params.id);

    if (!stock) {
      res.status(404);
      throw new Error('Stock not found');
    }

    // Prepare update object
    const updateData = {};
    if (symbol) updateData.symbol = symbol.toUpperCase();
    if (name) updateData.name = name;
    if (price !== undefined) updateData.price = price;
    if (description !== undefined) updateData.description = description;
    if (category) updateData.category = category;
    if (change !== undefined) updateData.change = change;

    // Check if updating to a duplicate symbol
    if (symbol && symbol.toUpperCase() !== stock.symbol) {
      const symbolExists = await Stock.findOne({ symbol: symbol.toUpperCase() });
      if (symbolExists) {
        res.status(400);
        throw new Error(`Stock with symbol ${symbol.toUpperCase()} already exists`);
      }
    }

    stock = await Stock.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: stock,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a stock
// @route   DELETE /api/stocks/:id
// @access  Private/Admin
const deleteStock = async (req, res, next) => {
  try {
    const stock = await Stock.findById(req.params.id);

    if (!stock) {
      res.status(404);
      throw new Error('Stock not found');
    }

    await Stock.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: `Stock ${stock.symbol} deleted successfully`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStocks,
  getStockById,
  createStock,
  updateStock,
  deleteStock,
};
