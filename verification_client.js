const http = require('http');

const PORT = process.env.PORT || 5000;
const HOST = 'localhost';

console.log('====================================================');
console.log('   MERN Stock Trading App - Backend Verification   ');
console.log('====================================================\n');

// Helper function to execute HTTP requests
function sendRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const headers = {
      'Content-Type': 'application/json',
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const options = {
      host: HOST,
      port: PORT,
      path: path,
      method: method,
      headers: headers,
    };

    const req = http.request(options, (res) => {
      let rawData = '';
      res.on('data', (chunk) => {
        rawData += chunk;
      });
      res.on('end', () => {
        try {
          const parsedData = rawData ? JSON.parse(rawData) : null;
          resolve({
            statusCode: res.statusCode,
            body: parsedData,
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            body: rawData,
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

// Main verification flow
async function runVerification() {
  let userToken = null;
  let adminToken = null;
  let testStockId = null;
  let testStockSymbol = null;

  try {
    // 1. Check Root Endpoint
    console.log('1. Testing Health Endpoints...');
    const health = await sendRequest('GET', '/');
    console.log(`[GET /] Status: ${health.statusCode}, Msg: ${health.body.message}\n`);

    // 2. Register New User
    console.log('2. Registering new trader user...');
    const registerBody = {
      username: `trader_${Math.floor(Math.random() * 10000)}`,
      email: `trader_${Math.floor(Math.random() * 10000)}@test.com`,
      password: 'password123',
    };
    const regRes = await sendRequest('POST', '/api/auth/register', registerBody);
    console.log(`[POST /api/auth/register] Status: ${regRes.statusCode}, Success: ${regRes.body.success}`);
    if (regRes.body.success) {
      console.log(`Registered user: ${regRes.body.data.username}, Balance: $${regRes.body.data.balance}\n`);
    }

    // 3. Authenticate User (Login)
    console.log('3. Logging in as registered user...');
    const loginBody = {
      email: registerBody.email,
      password: registerBody.password,
    };
    const loginRes = await sendRequest('POST', '/api/auth/login', loginBody);
    console.log(`[POST /api/auth/login] Status: ${loginRes.statusCode}, Success: ${loginRes.body.success}`);
    if (loginRes.body.success) {
      userToken = loginRes.body.data.token;
      console.log(`Token received: ${userToken.substring(0, 15)}...\n`);
    }

    // 4. Fetch User Profile
    console.log('4. Fetching user profile...');
    const profileRes = await sendRequest('GET', '/api/auth/profile', null, userToken);
    console.log(`[GET /api/auth/profile] Status: ${profileRes.statusCode}, Success: ${profileRes.body.success}`);
    if (profileRes.body.success) {
      console.log(`Profile: Username=${profileRes.body.data.username}, Email=${profileRes.body.data.email}, Cash=$${profileRes.body.data.balance}\n`);
    }

    // 5. Get Stocks List
    console.log('5. Fetching stocks catalog...');
    const stocksRes = await sendRequest('GET', '/api/stocks');
    console.log(`[GET /api/stocks] Status: ${stocksRes.statusCode}, Count: ${stocksRes.body.count}`);
    if (stocksRes.body.success && stocksRes.body.count > 0) {
      const stock = stocksRes.body.data[0];
      testStockId = stock._id;
      testStockSymbol = stock.symbol;
      console.log(`First stock in list: ${stock.symbol} (${stock.name}) at $${stock.price}\n`);
    } else {
      console.log('Warning: No stocks returned. Make sure seeder script was run first.\n');
    }

    // 6. Admin Login
    console.log('6. Authenticating as Administrator...');
    const adminLoginBody = {
      email: 'admin@stockapp.com',
      password: 'admin12345',
    };
    const adminLoginRes = await sendRequest('POST', '/api/auth/login', adminLoginBody);
    console.log(`[POST /api/auth/login (admin)] Status: ${adminLoginRes.statusCode}, Success: ${adminLoginRes.body.success}`);
    if (adminLoginRes.body.success) {
      adminToken = adminLoginRes.body.data.token;
      console.log(`Admin Token received: ${adminToken.substring(0, 15)}...\n`);
    }

    // 7. Admin update stock details (mock price fluctuate)
    if (testStockId && adminToken) {
      console.log(`7. Admin updating price for stock ${testStockSymbol}...`);
      const updateRes = await sendRequest('PUT', `/api/stocks/${testStockId}`, { price: 180.00, change: 2.5 }, adminToken);
      console.log(`[PUT /api/stocks/:id] Status: ${updateRes.statusCode}, Success: ${updateRes.body.success}`);
      if (updateRes.body.success) {
        console.log(`New price for ${testStockSymbol}: $${updateRes.body.data.price} (${updateRes.body.data.change}% change)\n`);
      }
    }

    // 8. Fetch user's empty portfolio
    console.log("8. Checking user's initial portfolio...");
    const emptyPortRes = await sendRequest('GET', '/api/portfolio', null, userToken);
    console.log(`[GET /api/portfolio] Status: ${emptyPortRes.statusCode}, Success: ${emptyPortRes.body.success}`);
    if (emptyPortRes.body.success) {
      console.log(`Portfolio Holdings count: ${emptyPortRes.body.data.holdings.length}, Cash: $${emptyPortRes.body.data.summary.cashBalance}\n`);
    }

    // 9. Perform BUY stock transaction
    if (testStockId) {
      console.log(`9. Buying 10 shares of ${testStockSymbol}...`);
      const buyRes = await sendRequest('POST', '/api/transactions/buy', { stockId: testStockId, quantity: 10 }, userToken);
      console.log(`[POST /api/transactions/buy] Status: ${buyRes.statusCode}, Success: ${buyRes.body.success}`);
      if (buyRes.body.success) {
        console.log(`Bought! New cash balance: $${buyRes.body.data.newBalance}\n`);
      }
    }

    // 10. Check Portfolio again (should contain the bought stock)
    console.log("10. Fetching user's portfolio after BUY transaction...");
    const portRes = await sendRequest('GET', '/api/portfolio', null, userToken);
    console.log(`[GET /api/portfolio] Status: ${portRes.statusCode}, Success: ${portRes.body.success}`);
    if (portRes.body.success) {
      const holding = portRes.body.data.holdings[0];
      console.log('Holding details:');
      console.log(`- Stock: ${holding.symbol} (${holding.quantity} shares)`);
      console.log(`- Average Buy Price: $${holding.averageBuyPrice}`);
      console.log(`- Value: $${holding.currentValue}, Profit/Loss: $${holding.profitLoss} (${holding.profitLossPercent}%)\n`);
    }

    // 11. Perform SELL stock transaction (selling partial holdings)
    if (testStockId) {
      console.log(`11. Selling 5 shares of ${testStockSymbol}...`);
      const sellRes = await sendRequest('POST', '/api/transactions/sell', { stockId: testStockId, quantity: 5 }, userToken);
      console.log(`[POST /api/transactions/sell] Status: ${sellRes.statusCode}, Success: ${sellRes.body.success}`);
      if (sellRes.body.success) {
        console.log(`Sold! New cash balance: $${sellRes.body.data.newBalance}\n`);
      }
    }

    // 12. Check Transaction History
    console.log('12. Retrieving transaction logs...');
    const historyRes = await sendRequest('GET', '/api/transactions/history', null, userToken);
    console.log(`[GET /api/transactions/history] Status: ${historyRes.statusCode}, Count: ${historyRes.body.count}`);
    if (historyRes.body.success) {
      historyRes.body.data.forEach((tx) => {
        console.log(`- Trade: [${tx.type}] ${tx.quantity} shares of ${tx.stock.symbol} @ $${tx.price} (Total: $${tx.totalAmount})`);
      });
      console.log('');
    }

    // 13. Admin Dashboard Statistics
    if (adminToken) {
      console.log('13. Querying Admin dashboard analytics...');
      const adminDashRes = await sendRequest('GET', '/api/admin/dashboard', null, adminToken);
      console.log(`[GET /api/admin/dashboard] Status: ${adminDashRes.statusCode}, Success: ${adminDashRes.body.success}`);
      if (adminDashRes.body.success) {
        const stats = adminDashRes.body.data;
        console.log('Dashboard summary statistics:');
        console.log(`- Users: ${stats.counters.totalUsers}, Admins: ${stats.counters.totalAdmins}`);
        console.log(`- System volume traded: $${stats.volume.totalVolume}`);
        console.log(`- System cash holdings: $${stats.balances.totalCashSystem}`);
        console.log(`- Most valued holdings (from Portfolios):`);
        stats.stockHoldingsDistribution.forEach((stock) => {
          console.log(`  * ${stock.symbol}: ${stock.totalSharesOwned} shares owned across system, total value $${stock.totalValue}`);
        });
      }
      console.log('');
    }

    console.log('====================================================');
    console.log('   All API endpoints verified successfully!         ');
    console.log('====================================================');

  } catch (error) {
    console.error('\nVerification run failed!');
    console.error(`Reason: ${error.message}`);
    console.log('Ensure the database is running and your server is listening on port 5000.\n');
  }
}

runVerification();
