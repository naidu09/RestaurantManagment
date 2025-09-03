const db = require('./db');

// Global state management
const state = {
    menuSelectionCart: [],
    staffCart: [],
    staffSelectedTable: '',
    cart: [],
    selectedTable: '',
    currentUserRole: null
};

// Utility functions
window.logout = function() {
    // Reset all state
    state.menuSelectionCart = [];
    state.staffCart = [];
    state.staffSelectedTable = '';
    state.cart = [];
    state.selectedTable = '';
    state.currentUserRole = null;

    // Reset UI
    document.getElementById('login-container').style.display = 'block';
    document.getElementById('app').style.display = 'none';
    document.getElementById('cashier').style.display = 'none';
    document.getElementById('login-error').innerText = '';
    document.getElementById('login-form').reset();
};

// Initialize application
document.addEventListener('DOMContentLoaded', initializeApp);

function initializeApp() {
    initializeDatabase();
    setupEventListeners();
}

function setupEventListeners() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
}

function initializeDatabase() {
    db.serialize(() => {
        // Create users table if not exists
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE,
                password TEXT,
                role TEXT
            )
        `);

        // Create menu table if not exists
        db.run(`
            CREATE TABLE IF NOT EXISTS menu (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                price REAL,
                category TEXT
            )
        `);

        // Create orders table if not exists
        db.run(`
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                table_number TEXT,
                items TEXT,
                status TEXT,
                timestamp TEXT
            )
        `);

        // Check if admin user exists, if not create one
        ensureAdminExists();
    });
}

function ensureAdminExists() {
    db.get("SELECT * FROM users WHERE username = 'admin'", (err, row) => {
        if (err) {
            console.error('Database error:', err);
            return;
        }
        
        if (!row) {
            db.run(
                "INSERT INTO users (username, password, role) VALUES (?, ?, ?)",
                ['admin', 'admin123', 'admin'],
                (err) => {
                    if (err) {
                        console.error('Error creating admin user:', err);
                    } else {
                        console.log('Default admin user created');
                    }
                }
            );
        }
    });
}

async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const loginType = document.querySelector('input[name="login-type"]:checked').value;
    const errorElement = document.getElementById('login-error');
    
    // Input validation
    if (!username || !password) {
        errorElement.innerText = 'Please enter both username and password';
        return;
    }
    
    // Clear previous error
    errorElement.innerText = '';
    
    try {
        const user = await queryUser(username, password);
        
        if (!user) {
            errorElement.innerText = 'Invalid username or password';
            return;
        }
        
        if (user.role !== loginType) {
            errorElement.innerText = `Please login as ${user.role}`;
            return;
        }
        
        // Login successful
        state.currentUserRole = user.role;
        showDashboard(user.role);
        
    } catch (error) {
        console.error('Login error:', error);
        errorElement.innerText = 'An error occurred during login';
    }
}

function queryUser(username, password) {
    return new Promise((resolve, reject) => {
        db.get(
            "SELECT * FROM users WHERE username = ? AND password = ?",
            [username, password],
            (err, row) => {
                if (err) reject(err);
                else resolve(row);
            }
        );
    });
}

function showStaffCartUI() {
  document.getElementById('login-container').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'block';
  document.getElementById('cashier').style.display = 'none';
  
  // Set up the staff dashboard structure
  app.innerHTML = `
    <div class="dashboard-container">
      <div class="sidebar">
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="color: #fff; margin: 0;">Staff Panel</h2>
          <p style="color: #aaa; margin: 10px 0;">Restaurant Management</p>
        </div>
        <button id="view-menu-btn" class="sidebar-btn">
          <i class="fas fa-utensils"></i> View Menu
        </button>
        <button id="order-history-btn" class="sidebar-btn">
          <i class="fas fa-history"></i> Order History
        </button>
        <button class="sidebar-btn logout-btn" onclick="window.logout()">
          <i class="fas fa-sign-out-alt"></i> Logout
        </button>
      </div>
      <div class="main-content">
        <div id="staff-menu"></div>
      </div>
    </div>`;

  // Set up event listeners
  document.getElementById('view-menu-btn').onclick = loadStaffMenu;
  document.getElementById('order-history-btn').onclick = showStaffOrderList;
  
  // Initialize cart
  staffCart = [];
  staffSelectedTable = '';
  
  // Load menu immediately
  loadStaffMenu();
}

// UI Component creation functions
function createSidebarButton(id, icon, text, onClick) {
    const button = document.createElement('button');
    button.id = id;
    button.className = 'sidebar-btn';
    button.innerHTML = `<i class="fas fa-${icon}"></i> ${text}`;
    
    if (onClick === 'logout') {
        button.className += ' logout-btn';
        button.onclick = window.logout;
    } else {
        button.onclick = onClick;
    }
    
    return button;
}

function createDashboardHeader(title, subtitle) {
    const header = document.createElement('div');
    header.className = 'dashboard-header';
    
    const titleDiv = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.style.margin = '0';
    h2.textContent = title;
    
    const p = document.createElement('p');
    p.style.margin = '5px 0';
    p.style.color = '#666';
    p.textContent = subtitle;
    
    titleDiv.appendChild(h2);
    titleDiv.appendChild(p);
    
    const dateTime = document.createElement('div');
    dateTime.id = 'date-time';
    dateTime.className = 'date-time';
    
    header.appendChild(titleDiv);
    header.appendChild(dateTime);
    
    return header;
}

function showDashboard(role) {
    // Hide login and show app
    document.getElementById('login-container').style.display = 'none';
    document.getElementById('cashier').style.display = 'none';
    
    const app = document.getElementById('app');
    app.style.display = 'block';
    app.innerHTML = ''; // Clear previous content
    
    if (role === 'admin') {
        showAdminDashboard(app);
    } else {
        showStaffDashboard(app);
    }
    
    // Start date-time updates
    updateDateTime();
}

function createSidebarHeader(title, subtitle) {
    const header = document.createElement('div');
    header.style.textAlign = 'center';
    header.style.marginBottom = '30px';
    
    const h2 = document.createElement('h2');
    h2.style.color = '#fff';
    h2.style.margin = '0';
    h2.textContent = title;
    
    const p = document.createElement('p');
    p.style.color = '#aaa';
    p.style.margin = '10px 0';
    p.textContent = subtitle;
    
    header.appendChild(h2);
    header.appendChild(p);
    return header;
}

function showAdminDashboard(app) {
    // Create main container
    const container = document.createElement('div');
    container.className = 'dashboard-container';

    // Create sidebar
    const sidebar = document.createElement('div');
    sidebar.className = 'sidebar';

    // Add sidebar header
    const sidebarHeader = createSidebarHeader('Admin Panel', 'Restaurant Management');
    sidebar.appendChild(sidebarHeader);

    // Define admin sidebar buttons
    const adminButtons = [
        { id: 'add-staff-btn', icon: 'user-plus', text: 'Add Staff', onClick: showAddStaffForm },
        { id: 'view-staff-btn', icon: 'users', text: 'View Staff', onClick: showStaffList },
        { id: 'add-item-btn', icon: 'plus-circle', text: 'Add Menu Item', onClick: showAddMenuItemForm },
        { id: 'view-menu-btn', icon: 'utensils', text: 'View Menu', onClick: showMenu },
        { id: 'cashier-btn', icon: 'cash-register', text: 'Cashier', onClick: showCashierTab },
        { id: 'order-history-btn', icon: 'history', text: 'Order History', onClick: showAdminOrderHistory },
        { id: 'logout-btn', icon: 'sign-out-alt', text: 'Logout', onClick: 'logout' }
    ];

    // Add buttons to sidebar
    adminButtons.forEach(btn => {
        sidebar.appendChild(createSidebarButton(btn.id, btn.icon, btn.text, btn.onClick));
    });

    // Create main content area
    const mainContent = document.createElement('div');
    mainContent.className = 'main-content';

    // Add header to main content
    const header = createDashboardHeader('Welcome, Admin', 'Manage your restaurant efficiently');
    mainContent.appendChild(header);

    // Add content containers
    const contentDiv = document.createElement('div');
    contentDiv.id = 'admin-content';
    contentDiv.className = 'dashboard-content';

    const orderHistoryDiv = document.createElement('div');
    orderHistoryDiv.id = 'admin-order-history';

    mainContent.appendChild(contentDiv);
    mainContent.appendChild(orderHistoryDiv);

    // Assemble the dashboard
    container.appendChild(sidebar);
    container.appendChild(mainContent);
    
    // Clear and update the app container
    app.innerHTML = '';
    app.appendChild(container);

  // Set up event listeners
  document.getElementById('add-staff-btn').onclick = showAddStaffForm;
  document.getElementById('view-staff-btn').onclick = showStaffList;
  document.getElementById('add-item-btn').onclick = showAddMenuItemForm;
  document.getElementById('view-menu-btn').onclick = showMenu;
  document.getElementById('cashier-btn').onclick = showCashierTab;
  document.getElementById('order-history-btn').onclick = showAdminOrderHistory;
}
    app.innerHTML = `
    <div class="dashboard-container">
      <div class="sidebar">
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="color: #fff; margin: 0;">Admin Panel</h2>
          <p style="color: #aaa; margin: 10px 0;">Restaurant Management</p>
        </div>`;
  document.getElementById('login-container').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'block';
  document.getElementById('cashier').style.display = 'none';
  
  // Set up the staff dashboard structure
  app.innerHTML = `
    <div class="dashboard-container">
      <div class="sidebar">
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="color: #fff; margin: 0;">Staff Panel</h2>
          <p style="color: #aaa; margin: 10px 0;">Restaurant Management</p>
        </div>
        <button id='view-menu-btn' class="sidebar-btn">
          <i class="fas fa-utensils"></i> View Menu
        </button>
        <button id='order-history-btn' class="sidebar-btn">
          <i class="fas fa-history"></i> Order History
        </button>
        <button class='sidebar-btn logout-btn' onclick='window.logout()'>
          <i class="fas fa-sign-out-alt"></i> Logout
        </button>
      </div>
      <div class="main-content">
        <div id="staff-menu"></div>
      </div>
    </div>`;

  staffCart = [];
  staffSelectedTable = '';
  
  // Set up event listeners
  document.getElementById('view-menu-btn').onclick = loadStaffMenu;
  document.getElementById('order-history-btn').onclick = showStaffOrderList;
  
  // Load menu immediately
  loadStaffMenu();
}

// Function to show cart summary
function showStaffCartSummary() {
  const menuDiv = document.getElementById('staff-menu');
  menuDiv.innerHTML = `
    <div class="dashboard-header">
      <div>
        <h3>Order Summary</h3>
        <p style="margin: 5px 0; color: #666;">Review your order before placing</p>
      </div>
      <button onclick="loadStaffMenu()">
        <i class="fas fa-arrow-left"></i> Back to Menu
      </button>
    </div>
    <div id='staff-cart-summary' class="cart-summary"></div>
    <div class="order-form" style="margin-top: 20px;">
      <div class="form-group">
        <label>Table Number:</label>
        <input type='text' id='staff-table-id' placeholder="Enter table number" required>
      </div>
      <div class="button-group" style="margin-top: 20px;">
        <button onclick='window.staffPlaceOrder()' class="btn-primary">
          <i class="fas fa-check"></i> Place Order & Print
        </button>
        <button onclick='window.staffClearCart()' style="background: #dc3545;">
          <i class="fas fa-trash"></i> Clear Cart
        </button>
      </div>
    </div>`;
    
  updateStaffCartSummary();
}       <h2 style="color: #fff; margin: 0;">Admin Panel</h2>
          <p style="color: #aaa; margin: 10px 0;">Restaurant Management</p>
        </div>
        <div>
          <button id='add-staff-btn' class="sidebar-btn">
            <i class="fas fa-user-plus"></i> Add Staff
          </button>
          <button id='view-staff-btn' class="sidebar-btn">
            <i class="fas fa-users"></i> View Staff
          </button>
          <button id='add-item-btn' class="sidebar-btn">
            <i class="fas fa-plus-circle"></i> Add Menu Item
          </button>
          <button id='view-menu-btn' class="sidebar-btn">
            <i class="fas fa-utensils"></i> View Menu
          </button>
          <button id='cashier-btn' class="sidebar-btn">
            <i class="fas fa-cash-register"></i> Cashier
          </button>
          <button id='order-history-btn' class="sidebar-btn">
            <i class="fas fa-history"></i> Order History
          </button>
          <button class='sidebar-btn logout-btn' onclick='window.logout()'>
            <i class="fas fa-sign-out-alt"></i> Logout
          </button>
        </div>
      </div>
      <div class="main-content">
        <div class="dashboard-header">
          <div>
            <h2 style="margin: 0;">Welcome, Admin</h2>
            <p style="margin: 5px 0; color: #666;">Manage your restaurant efficiently</p>
          </div>
          <div id="date-time" class="date-time"></div>
        </div>
        <div id='admin-content' class="dashboard-content"></div>
        <div id='admin-order-history'></div>
      </div>
    </div>`;
    document.getElementById('add-staff-btn').onclick = showAddStaffForm;
    document.getElementById('view-staff-btn').onclick = showStaffList;
    document.getElementById('add-item-btn').onclick = showAddMenuItemForm;
    document.getElementById('view-menu-btn').onclick = showMenu;
    document.getElementById('cashier-btn').onclick = showCashierTab;
    document.getElementById('order-history-btn').onclick = showAdminOrderHistory;
  } else {
    app.innerHTML = `
    <div class="dashboard-container">
      <div class="sidebar">
        <div style="text-align: center; margin-bottom: 30px;">
          <h2 style="color: #fff; margin: 0;">Staff Panel</h2>
          <p style="color: #aaa; margin: 10px 0;">Restaurant Management</p>
        </div>
        <button id='view-menu-btn' class="sidebar-btn">
          <i class="fas fa-utensils"></i> View Menu
        </button>
        <button id='cashier-btn' class="sidebar-btn">
          <i class="fas fa-cash-register"></i> Cashier
        </button>
        <button id='order-history-btn' class="sidebar-btn">
          <i class="fas fa-history"></i> Order History
        </button>
        <button class='sidebar-btn logout-btn' onclick='window.logout()'>
          <i class="fas fa-sign-out-alt"></i> Logout
        </button>
      </div>
      <div class="main-content">
        <div class="dashboard-header">
          <div>
            <h2 style="margin: 0;">Welcome, Staff</h2>
            <p style="margin: 5px 0; color: #666;">Manage orders and menu</p>
          </div>
          <div id="date-time" class="date-time"></div>
        </div>
        <div id='staff-content' class="dashboard-content"></div>
        <div id='staff-order-history'></div>
      </div>
    </div>`;
    document.getElementById('view-menu-btn').onclick = showMenu;
    document.getElementById('cashier-btn').onclick = showCashierTab;
    document.getElementById('order-history-btn').onclick = showStaffOrderHistoryTab;
  }
}

function showAddStaffForm() {
  const adminContent = document.getElementById('admin-content');
  adminContent.innerHTML = `
    <div class="content-section">
      <div class="section-header">
        <h3>Add New Staff</h3>
        <p>Create login credentials for new staff members</p>
      </div>
      <form id="add-staff-form" class="form-container">
        <div class="form-group">
          <label for="staff-username">Username</label>
          <input type="text" id="staff-username" placeholder="Enter username" required>
        </div>
        <div class="form-group">
          <label for="staff-password">Password</label>
          <input type="password" id="staff-password" placeholder="Enter password" required>
        </div>
        <button type="submit" class="btn-primary">
          <i class="fas fa-user-plus"></i> Add Staff
        </button>
      </form>
      <div id="add-staff-error" class="error-message"></div>
    </div>`;
  const form = document.getElementById('add-staff-form');
  form.onsubmit = function(e) {
    e.preventDefault();
    const username = document.getElementById('staff-username').value;
    const password = document.getElementById('staff-password').value;
    const errorDiv = document.getElementById('add-staff-error');
    
    if (!username || !password) {
      errorDiv.innerText = 'Please fill in all fields';
      return;
    }

    db.run(
      "INSERT INTO users (username, password, role) VALUES (?, ?, ?)", 
      [username, password, 'staff'], 
      function(err) {
        if (err) {
          errorDiv.className = 'error-message error';
          errorDiv.innerText = 'Error: ' + err.message;
        } else {
          errorDiv.className = 'error-message success';
          errorDiv.innerText = 'Staff member added successfully!';
          form.reset();
        }
      }
    );
  };
}

function showAddMenuItemForm() {
  const adminContent = document.getElementById('admin-content');
  adminContent.innerHTML = `
    <div class="content-section">
      <div class="section-header">
        <h3>Add Menu Item</h3>
        <p>Add new items to your restaurant menu</p>
      </div>
      <form id="add-item-form" class="form-container">
        <div class="form-group">
          <label for="item-name">Item Name</label>
          <input type="text" id="item-name" placeholder="Enter item name" required>
        </div>
        <div class="form-group">
          <label for="item-price">Price (₹)</label>
          <input type="number" id="item-price" placeholder="Enter price" required step="0.01" min="0">
        </div>
        <div class="form-group">
          <label for="item-category">Category</label>
          <select id="item-category" required>
            <option value="">Select a category</option>
            <option value="Food">Food</option>
            <option value="Snack">Snack</option>
            <option value="Beverages">Beverages</option>
            <option value="Dessert">Dessert</option>
          </select>
        </div>
        <button type="submit" class="btn-primary">
          <i class="fas fa-plus-circle"></i> Add Item
        </button>
      </form>
      <div id="add-item-error" class="error-message"></div>
    </div>`;
  const form = document.getElementById('add-item-form');
  form.onsubmit = function(e) {
    e.preventDefault();
    const name = document.getElementById('item-name').value.trim();
    const price = parseFloat(document.getElementById('item-price').value);
    const category = document.getElementById('item-category').value;
    const errorDiv = document.getElementById('add-item-error');

    // Validation
    if (!name) {
      errorDiv.className = 'error-message error';
      errorDiv.innerText = 'Please enter an item name';
      return;
    }
    if (isNaN(price) || price < 0) {
      errorDiv.className = 'error-message error';
      errorDiv.innerText = 'Please enter a valid price';
      return;
    }
    if (!category) {
      errorDiv.className = 'error-message error';
      errorDiv.innerText = 'Please select a category';
      return;
    }

    // Insert into database
    db.run(
      "INSERT INTO menu (name, price, category) VALUES (?, ?, ?)",
      [name, price, category],
      function(err) {
        if (err) {
          errorDiv.className = 'error-message error';
          errorDiv.innerText = 'Error: ' + err.message;
        } else {
          errorDiv.className = 'error-message success';
          errorDiv.innerText = 'Item added successfully!';
          form.reset();
        }
      }
    );
  };
}

function showStaffList() {
  const adminContent = document.getElementById('admin-content');
  db.all("SELECT username FROM users WHERE role = 'staff'", [], (err, rows) => {
    if (err) {
      adminContent.innerHTML = '<p>Error loading staff list.</p>';
      return;
    }
    let html = '<h3>Staff List</h3>';
    if (rows.length === 0) {
      html += '<p>No staff added yet.</p>';
    } else {
      html += '<ul>';
      rows.forEach(staff => {
        html += `<li>${staff.username}</li>`;
      });
      html += '</ul>';
    }
    adminContent.innerHTML = html;
  });
}

let menuSelectionCart = [];
let staffCart = [];
let staffSelectedTable = '';

function updateStaffCartItemQuantity(itemId, newQuantity) {
  if (newQuantity < 0) return;
  const idx = staffCart.findIndex(item => item.id === itemId);
  if (idx !== -1) {
    if (newQuantity === 0) {
      staffCart.splice(idx, 1);
    } else {
      staffCart[idx].quantity = newQuantity;
    }
    updateStaffCartSummary();
  }
}

function updateStaffCartSummary() {
  const cartDiv = document.getElementById('staff-cart-summary');
  if (!cartDiv) return;

  if (staffCart.length === 0) {
    cartDiv.innerHTML = '<p class="empty-cart">Cart is empty</p>';
    return;
  }

  let total = 0;
  const summary = staffCart.reduce((acc, item) => {
    total += item.price * item.quantity;
    return acc + `
      <div class="cart-item">
        <div class="item-details">
          <h4>${item.name}</h4>
          <p>₹${item.price} x ${item.quantity}</p>
        </div>
        <div class="item-controls">
          <p>₹${(item.price * item.quantity).toFixed(2)}</p>
          <button onclick="updateStaffCartItemQuantity('${item.id}', ${item.quantity - 1})">
            <i class="fas fa-minus"></i>
          </button>
          <button onclick="updateStaffCartItemQuantity('${item.id}', ${item.quantity + 1})">
            <i class="fas fa-plus"></i>
          </button>
        </div>
      </div>`;
  }, '');

  cartDiv.innerHTML = `
    <div class="cart-items">${summary}</div>
    <div class="cart-total">
      <h3>Total Amount:</h3>
      <h3>₹${total.toFixed(2)}</h3>
    </div>`;
}

function showMenu() {
  db.all("SELECT * FROM menu", [], (err, rows) => {
    const content = document.getElementById('admin-content') || document.getElementById('staff-content');
    if (err) {
      content.innerHTML = '<p>Error loading menu.</p>';
      return;
    }
    menuSelectionCart = [];
    const categories = ['Food', 'Snack', 'Beverages'];
    let html = '<h3>Menu</h3>';
    const isAdmin = !!document.getElementById('admin-content');
    categories.forEach(cat => {
      const items = rows.filter(item => item.category === cat);
      if (items.length) {
        html += `<h4>${cat}</h4><ul>`;
        items.forEach(item => {
          if (!isAdmin) {
            html += `<li>${item.name} - ₹${item.price} <span style='color:gray'>(ID: ${item.id})</span> <button class='btn-primary' onclick='window.addMenuItemToSelection(${item.id}, "${item.name}", ${item.price}, "${item.category}")'>Add</button></li>`;
          } else {
            html += `<li>${item.name} - ₹${item.price} <span style='color:gray'>(ID: ${item.id})</span></li>`;
          }
        });
        html += '</ul>';
      }
    });
    if (!isAdmin) {
      html += `<div style='margin-top:24px;text-align:center;'><button class='btn-primary' onclick='window.goToCashierWithSelection()'>Add to Cart & Go to Cashier</button></div>`;
    }
    content.innerHTML = html;
  });
}

// Cart management functions
window.staffPlaceOrder = function() {
  if (staffCart.length === 0) {
    alert('Cart is empty!');
    return;
  }

  const tableId = document.getElementById('staff-table-id').value;
  if (!tableId) {
    alert('Please enter a table number!');
    return;
  }

  const order = {
    table_number: tableId,
    items: staffCart,
    status: 'pending',
    timestamp: new Date().toISOString()
  };

  db.run(`INSERT INTO orders (table_number, items, status, timestamp) VALUES (?, ?, ?, ?)`,
    [order.table_number, JSON.stringify(order.items), order.status, order.timestamp],
    function(err) {
      if (err) {
        alert('Error placing order: ' + err.message);
      } else {
        alert('Order placed successfully!');
        staffCart = [];
        staffSelectedTable = '';
        loadStaffMenu();
      }
    }
  );
};

function updateStaffCartSummary() {
  const cartDiv = document.getElementById('staff-cart-summary');
  if (!cartDiv) return;

  if (staffCart.length === 0) {
    cartDiv.innerHTML = '<p class="empty-cart">Cart is empty</p>';
    return;
  }

  let total = 0;
  const summary = staffCart.reduce((acc, item) => {
    total += item.price * item.quantity;
    return acc + `
      <div class="cart-item">
        <div class="item-details">
          <h4>${item.name}</h4>
          <p>₹${item.price} x ${item.quantity}</p>
        </div>
        <div class="item-controls">
          <p>₹${(item.price * item.quantity).toFixed(2)}</p>
          <button onclick="window.updateStaffCartItemQuantity('${item.id}', ${item.quantity - 1})">
            <i class="fas fa-minus"></i>
          </button>
          <button onclick="window.updateStaffCartItemQuantity('${item.id}', ${item.quantity + 1})">
            <i class="fas fa-plus"></i>
          </button>
        </div>
      </div>`;
  }, '');

  cartDiv.innerHTML = `
    <div class="cart-items">${summary}</div>
    <div class="cart-total">
      <h3>Total Amount:</h3>
      <h3>₹${total.toFixed(2)}</h3>
    </div>`;
}

function showStaffCartSummary() {
  const menuDiv = document.getElementById('staff-menu');
  menuDiv.innerHTML = `
    <div class="dashboard-header">
      <div>
        <h3>Order Summary</h3>
        <p style="margin: 5px 0; color: #666;">Review your order before placing</p>
      </div>
      <button onclick="loadStaffMenu()">
        <i class="fas fa-arrow-left"></i> Back to Menu
      </button>
    </div>
    <div id='staff-cart-summary' class="cart-summary"></div>
    <div class="order-form" style="margin-top: 20px;">
      <div class="form-group">
        <label>Table Number:</label>
        <input type='text' id='staff-table-id' placeholder="Enter table number" required>
      </div>
      <div class="button-group" style="margin-top: 20px;">
        <button onclick='window.staffPlaceOrder()' class="btn-primary">
          <i class="fas fa-check"></i> Place Order & Print
        </button>
        <button onclick='window.staffClearCart()' style="background: #dc3545;">
          <i class="fas fa-trash"></i> Clear Cart
        </button>
      </div>
    </div>`;
    
  updateStaffCartSummary();
}

window.updateStaffCartItemQuantity = function(itemId, newQuantity) {
  if (newQuantity < 0) return;
  const idx = staffCart.findIndex(item => item.id === itemId);
  if (idx !== -1) {
    if (newQuantity === 0) {
      staffCart.splice(idx, 1);
    } else {
      staffCart[idx].quantity = newQuantity;
    }
    updateStaffCartSummary();
  }
};

window.staffClearCart = function() {
  staffCart = [];
  staffSelectedTable = '';
  updateStaffCartSummary();
};

function loadStaffMenu() {
  db.all("SELECT * FROM menu", [], (err, rows) => {
    const menuDiv = document.getElementById('staff-menu');
    if (err) {
      menuDiv.innerHTML = '<p>Error loading menu.</p>';
      return;
    }
    
    const categories = ['Food', 'Snack', 'Beverages', 'Dessert'];
    let html = `
      <div class="dashboard-header">
        <div>
          <h3>Menu</h3>
          <p style="margin: 5px 0; color: #666;">Select items to add to cart</p>
        </div>
        <button onclick="showStaffCartSummary()">
          View Cart <i class="fas fa-shopping-cart"></i>
          <span id="cart-count">${staffCart.length ? `(${staffCart.length})` : ''}</span>
        </button>
      </div>
      <div class="menu-grid">`;
    
    categories.forEach(cat => {
      const items = rows.filter(item => item.category === cat);
      if (items.length) {
        html += `
          <div class="menu-category">
            <h4>${cat}</h4>
            <div class="menu-items">`;
        
        items.forEach(item => {
          const inCart = staffCart.find(cartItem => cartItem.id === item.id);
          html += `
            <div class="menu-item">
              <div class="item-info">
                <h5>${item.name}</h5>
                <p class="price">₹${item.price}</p>
              </div>
              <div class="item-actions">
                ${inCart ? `
                  <div class="quantity-controls">
                    <button onclick="updateStaffCartItemQuantity('${item.id}', ${inCart.quantity - 1})">
                      <i class="fas fa-minus"></i>
                    </button>
                    <span>${inCart.quantity}</span>
                    <button onclick="updateStaffCartItemQuantity('${item.id}', ${inCart.quantity + 1})">
                      <i class="fas fa-plus"></i>
                    </button>
                  </div>
                ` : `
                  <button onclick="addItemToStaffCart('${item.id}', '${item.name}', ${item.price}, '${item.category}')">
                    <i class="fas fa-plus"></i> Add
                  </button>
                `}
              </div>
            </div>`;
        });
        
        html += `</div></div>`;
      }
    });
    
    html += `</div>`;
    menuDiv.innerHTML = html;
  });
}

window.addItemToStaffCart = function(id, name, price, category) {
  const existingItem = staffCart.find(item => item.id === id);
  if (existingItem) {
    existingItem.quantity++;
  } else {
    staffCart.push({ id, name, price, category, quantity: 1 });
  }
  loadStaffMenu(); // Refresh to update quantities
};

window.addMenuItemToSelection = function(id, name, price, category) {
  menuSelectionCart.push({ id, name, price, category });
};

window.goToCashierWithSelection = function() {
  if (menuSelectionCart.length === 0) {
    alert('No items selected!');
    return;
  }
  cart = menuSelectionCart.slice();
  menuSelectionCart = [];
  showCashierTab();
};

// Staff cart management
let staffCart = [];
let staffSelectedTable = '';

function updateStaffCartItemQuantity(itemId, newQuantity) {
  if (newQuantity < 0) return;
  const idx = staffCart.findIndex(item => item.id === itemId);
  if (idx !== -1) {
    if (newQuantity === 0) {
      staffCart.splice(idx, 1);
    } else {
      staffCart[idx].quantity = newQuantity;
    }
    updateStaffCartSummary();
  }
}

function updateStaffCartSummary() {
  const cartDiv = document.getElementById('staff-cart-summary');
  if (!cartDiv) return;

  if (staffCart.length === 0) {
    cartDiv.innerHTML = '<p class="empty-cart">Cart is empty</p>';
    return;
  }

  let total = 0;
  const summary = staffCart.reduce((acc, item) => {
    total += item.price * item.quantity;
    return acc + `
      <div class="cart-item">
        <div class="item-details">
          <h4>${item.name}</h4>
          <p>₹${item.price} x ${item.quantity}</p>
        </div>
        <div class="item-controls">
          <p>₹${(item.price * item.quantity).toFixed(2)}</p>
          <button onclick="updateStaffCartItemQuantity('${item.id}', ${item.quantity - 1})">
            <i class="fas fa-minus"></i>
          </button>
          <button onclick="updateStaffCartItemQuantity('${item.id}', ${item.quantity + 1})">
            <i class="fas fa-plus"></i>
          </button>
        </div>
      </div>`;
  }, '');

  cartDiv.innerHTML = `
    <div class="cart-items">${summary}</div>
    <div class="cart-total">
      <h3>Total Amount:</h3>
      <h3>₹${total.toFixed(2)}</h3>
    </div>`;
}

// Main cart management
let cart = [];
let selectedTable = '';

function showCashierTab() {
  document.getElementById('app').style.display = 'none';
  const cashier = document.getElementById('cashier');
  cashier.style.display = 'block';
  cashier.innerHTML = `<h2 style='text-align:center;margin-bottom:24px;'>Cashier</h2>
    <div style='margin-bottom:18px;'>
      <input type='text' id='cashier-search' placeholder='Search menu items...' class='search-bar'>
    </div>
    <div id='cashier-menu-list'></div>
    <div class='cart-section'>
      <h3>Cart</h3>
      <div id='cart-summary'></div>
      <button class='btn-primary' style='margin-top:12px;' onclick='window.placeOrder()'>Place & Print</button>
      <button style='margin-top:12px;' onclick='window.clearCart()'>Clear Cart</button>
      <button style='margin-top:12px;' onclick='window.exitCashier()'>Exit</button>
    </div>`; // No order-list here
  updateCartSummary();
  loadCashierMenu();
  document.getElementById('cashier-search').addEventListener('input', function() {
    loadCashierMenu(this.value);
  });
}

function loadCashierMenu(searchTerm = '') {
  db.all("SELECT * FROM menu", [], (err, menuItems) => {
    const menuDiv = document.getElementById('cashier-menu-list');
    if (err) {
      menuDiv.innerHTML = '<p>Error loading menu.</p>';
      return;
    }
    let filtered = menuItems;
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      filtered = menuItems.filter(item =>
        item.name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term)
      );
    }
    let html = '<h3>Add Items to Cart</h3><ul>';
    if (filtered.length === 0) {
      html += '<li>No items found.</li>';
    } else {
      filtered.forEach(item => {
        html += `<li>${item.name} (${item.category}) - ₹${item.price} <button class='btn-primary' onclick="window.addToCart(${item.id}, '${item.name}', ${item.price}, '${item.category}')">Add</button></li>`;
      });
    }
    html += '</ul>';
    menuDiv.innerHTML = html;
  });
}

window.addToCart = function(id, name, price, category) {
  // Check if item already in cart
  const idx = cart.findIndex(item => item.id === id);
  if (idx !== -1) {
    cart[idx].quantity += 1;
  } else {
    cart.push({ id, name, price, category, quantity: 1 });
  }
  updateCartSummary();
};

function updateCartSummary() {
  const cartDiv = document.getElementById('cart-summary');
  if (!cartDiv) return;
  if (cart.length === 0) {
    cartDiv.innerHTML = '<p>Cart is empty.</p>';
    return;
  }
  let total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let html = '<ul>';
  cart.forEach((item, idx) => {
    html += `<li>${item.name} (${item.category}) x${item.quantity} - ₹${(item.price * item.quantity).toFixed(2)} <button onclick='window.removeFromCart(${idx})'>Remove</button></li>`;
  });
  html += `</ul><p><strong>Total: ₹${total.toFixed(2)}</strong></p>`;
  cartDiv.innerHTML = html;
}

window.removeFromCart = function(idx) {
  if (cart[idx].quantity > 1) {
    cart[idx].quantity -= 1;
  } else {
    cart.splice(idx, 1);
  }
  updateCartSummary();
};

window.clearCart = function() {
  cart = [];
  updateCartSummary();
};

window.exitCashier = function() {
  cart = [];
  selectedTable = '';
  document.getElementById('cashier').style.display = 'none';
  document.getElementById('app').style.display = 'block';
};

window.placeOrder = function() {
  if (cart.length === 0) {
    alert('Cart is empty!');
    return;
  }
  // Items string with quantities and sequence
  let itemsStr = cart.map(item => `${item.name} (${item.category}) x${item.quantity}`).join(', ');
  let total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderTime = new Date().toISOString();
  db.run("INSERT INTO orders (table_id, items, total, status, order_time) VALUES (?, ?, ?, ?, ?)", ["-", itemsStr, total, 'Placed', orderTime], function(err) {
    if (err) {
      alert('Error placing order: ' + err.message);
    } else {
      db.get("SELECT * FROM orders ORDER BY id DESC LIMIT 1", [], (err, order) => {
        if (order) {
          window.printReceipt(order.id);
        }
      });
      cart = [];
      updateCartSummary();
      showOrderList();
    }
  });
};

function showAdminOrderHistory() {
  const historyDiv = document.getElementById('admin-order-history');
  db.all("SELECT * FROM orders ORDER BY order_time DESC", [], (err, orders) => {
    if (err) {
      historyDiv.innerHTML = '<p>Error loading orders.</p>';
      return;
    }
    let html = '<h3>Order History</h3>';
    if (orders.length === 0) {
      html += '<p>No orders found.</p>';
    } else {
      html += '<ul>';
      orders.forEach(order => {
        html += `<li><strong>Order #${order.id}</strong> | Table: ${order.table_id} | Total: ₹${order.total} | Status: ${order.status} | Time: ${order.order_time ? new Date(order.order_time).toLocaleString('en-IN') : ''}
          <button onclick="window.printReceipt(${order.id})">Print Receipt</button></li>`;
      });
      html += '</ul>';
    }
    historyDiv.innerHTML = html;
  });
}

function showStaffOrderHistoryTab() {
  const historyDiv = document.getElementById('staff-order-history');
  db.all("SELECT * FROM orders ORDER BY id DESC", [], (err, orders) => {
    if (err) {
      historyDiv.innerHTML = '<p>Error loading orders.</p>';
      return;
    }
    let html = '<h3>Order History</h3>';
    if (orders.length === 0) {
      html += '<p>No orders found.</p>';
    } else {
      html += '<ul>';
      orders.forEach(order => {
        html += `<li><strong>Order #${order.id}</strong> | Table: ${order.table_id} | Total: ₹${order.total} | Status: ${order.status} | Time: ${order.order_time ? new Date(order.order_time).toLocaleString('en-IN') : ''}
          <button onclick="window.printReceipt(${order.id})">Print Receipt</button></li>`;
      });
      html += '</ul>';
    }
    historyDiv.innerHTML = html;
  });
}

function showOrderList() {
  const orderDiv = document.getElementById('order-list');
  if (!orderDiv) return;
  db.all("SELECT * FROM orders ORDER BY id DESC", [], (err, orders) => {
    if (err) {
      orderDiv.innerHTML = '<p>Error loading orders.</p>';
      return;
    }
    let html = '<h3>Order History</h3>';
    if (orders.length === 0) {
      html += '<p>No orders found.</p>';
    } else {
      html += '<ul>';
      orders.forEach(order => {
        html += `<li><strong>Order #${order.id}</strong> | Table: ${order.table_id} | Total: ₹${order.total} | Status: ${order.status} | Time: ${order.order_time ? new Date(order.order_time).toLocaleString('en-IN') : ''}
          <button onclick="window.printReceipt(${order.id})">Print Receipt</button></li>`;
      });
      html += '</ul>';
    }
    orderDiv.innerHTML = html;
  });
}

function updateDateTime() {
  const dtDiv = document.getElementById('date-time');
  if (!dtDiv) return;
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  dtDiv.textContent = `${dateStr} ${timeStr}`;
}
setInterval(updateDateTime, 1000);
updateDateTime();

window.printReceipt = function(orderId) {
  db.get("SELECT * FROM orders WHERE id = ?", [orderId], (err, order) => {
    if (!order) return;
    // Company and GST details
    const companyName = "Indian Restaurant Pvt Ltd";
    const companyAddress = "123 MG Road, Bengaluru, Karnataka";
    const gstin = "29ABCDE1234F1Z5";
    // Always use stored order_time for receipt
    let orderDate = order.order_time ? new Date(order.order_time) : new Date();
    const dateStr = orderDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    const timeStr = orderDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const cgstRate = 0.025, sgstRate = 0.025;
    const cgstAmount = (order.total * cgstRate).toFixed(2);
    const sgstAmount = (order.total * sgstRate).toFixed(2);
    const totalWithGST = (order.total + parseFloat(cgstAmount) + parseFloat(sgstAmount)).toFixed(2);
    let staffName = '';
    if (order.table_id && order.table_id !== '-') {
      db.get("SELECT username FROM users WHERE role = 'staff' ORDER BY rowid DESC LIMIT 1", [], (err, user) => {
        if (user && user.username) staffName = user.username;
        printReceiptHtml();
      });
    } else {
      printReceiptHtml();
    }
    function printReceiptHtml() {
      let receipt = `
        <div style='font-family:Arial;'>
          <div style='display:flex;justify-content:space-between;align-items:center;'>
            <div>
              <h2 style='margin-bottom:0;'>${companyName}</h2>
              <p style='margin:0;'>${companyAddress}</p>
              <p style='margin:0;'>GSTIN: ${gstin}</p>
            </div>
            <div style='text-align:right;font-size:1rem;'>
              <span>${dateStr}</span><br>
              <span>${timeStr}</span>
            </div>
          </div>
          <hr>
          <h3>Receipt - Order #${order.id}</h3>
          ${staffName ? `<p>Staff: <strong>${staffName}</strong></p>` : ''}
          <p>Items:</p>
          <ul style='padding-left:18px;'>${order.items.split(', ').map(it => `<li>${it}</li>`).join('')}</ul>
          <p>Subtotal: ₹${order.total}</p>
          <p>CGST (2.5%): ₹${cgstAmount}</p>
          <p>SGST (2.5%): ₹${sgstAmount}</p>
          <p><strong>Total: ₹${totalWithGST}</strong></p>
          <p>Status: ${order.status}</p>
          <hr>
          <p>Thank you for dining with us!</p>
        </div>
      `;
      const printWindow = window.open('', '', 'width=400,height=600');
      printWindow.document.write(`<html><head><title>Receipt</title></head><body>${receipt}</body></html>`);
      printWindow.document.close();
      printWindow.print();
    }
  });
};

window.onload = function() {
  console.log('Window loaded');
  
  // Initialize database connection check
  db.get("SELECT * FROM users WHERE username = 'admin'", (err, row) => {
    if (err) {
      console.error('Database connection error:', err);
      document.getElementById('login-error').innerText = 'Database connection error. Please restart the app.';
      return;
    }
    console.log('Database connected, admin user exists:', !!row);
  });

  // Login form handler with enhanced validation and debugging
  document.getElementById('login-form').onsubmit = function(e) {
    e.preventDefault();
    console.log('Login form submitted');

    // Get form values
    const loginType = document.querySelector('input[name="login-type"]:checked').value;
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    console.log('Login attempt:', { loginType, username });

    // Input validation
    if (!username || !password) {
      document.getElementById('login-error').innerText = 'Please enter both username and password.';
      return;
    }

    // Clear any previous error
    document.getElementById('login-error').innerText = '';

    // Query database for user
    console.log('Querying database for user...');
    db.get("SELECT * FROM users WHERE username = ? AND password = ?", [username, password], function(err, row) {
      if (err) {
        console.error("Login query error:", err);
        document.getElementById('login-error').innerText = "Error during login, check console for details";
        return;
      }

      console.log('Query result:', row ? 'User found' : 'User not found');

      if (!row) {
        document.getElementById('login-error').innerText = "Invalid username or password";
        return;
      }

      console.log('User role:', row.role, 'Selected type:', loginType);
      
      // Check if selected type matches user's role
      if (loginType !== row.role) {
        document.getElementById('login-error').innerText = `Please login as ${row.role}`;
        return;
      }

      // Save current user role
      currentUserRole = row.role;

      // Proceed with login
      if (row.role === 'admin') {
        console.log('Showing admin dashboard');
        showDashboard('admin');
      } else if (row.role === 'staff') {
        console.log('Showing staff UI');
        showStaffCartUI();
      }
    });
  };
        } else {
          console.log('Role mismatch');
          document.getElementById('login-error').innerText = 'Invalid login type or credentials.';
        }
      } else {
        console.log('Invalid credentials');
        document.getElementById('login-error').innerText = 'Invalid credentials.';
      }
    });
  };
};

function showStaffCartUI() {
  console.log('showStaffCartUI called');
  document.getElementById('login-container').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'block';
  document.getElementById('cashier').style.display = 'none';
  app.innerHTML = `<div style='display:flex;justify-content:space-between;align-items:center;'>
    <h2>Staff Menu & Cart</h2>
    <button class='btn-primary' onclick='window.logout()'>Logout</button>
  </div>
    <div id='staff-menu'></div>
    <h3>Cart</h3>
    <div id='staff-cart-summary'></div>
    <label>Select Table: <input type='text' id='staff-table-id'></label><br>
    <button onclick='window.staffPlaceOrder()'>Place Order</button> <button onclick='window.staffClearCart()'>Clear Cart</button>
    <hr><div id='staff-order-list'></div>`;
  staffCart = [];
  staffSelectedTable = '';
  loadStaffMenu();
  updateStaffCartSummary();
  showStaffOrderList();
}

// Cart management
let staffCart = [];
let staffSelectedTable = '';

function showStaffCartSummary() {
  const menuDiv = document.getElementById('staff-menu');
  menuDiv.innerHTML = `
    <div class="dashboard-header">
      <div>
        <h3>Cart Summary</h3>
        <p>Review your order before placing</p>
      </div>
      <button onclick="loadStaffMenu()">
        <i class="fas fa-arrow-left"></i> Back to Menu
      </button>
    </div>
    <div id="staff-cart-summary" class="cart-summary"></div>
    <div class="order-form">
      <div class="form-group">
        <label>Table Number:</label>
        <input type="text" id="staff-table-id" placeholder="Enter table number" required>
      </div>
      <div class="button-group">
        <button onclick="window.staffPlaceOrder()" class="btn-primary">
          <i class="fas fa-check"></i> Place Order & Print
        </button>
        <button onclick="window.staffClearCart()" style="background: #dc3545;">
          <i class="fas fa-trash"></i> Clear Cart
        </button>
      </div>
    </div>`;
    
  updateStaffCartSummary();
}

function loadStaffMenu() {
  const menuDiv = document.getElementById('staff-menu');
  menuDiv.innerHTML = '<div class="dashboard-header"><h3>Menu Items</h3></div><div class="menu-grid" id="menu-grid"></div>';
  
  // Add floating cart preview if not exists
  let cartPreview = document.getElementById('cart-preview');
  if (!cartPreview) {
    cartPreview = document.createElement('div');
    cartPreview.id = 'cart-preview';
    cartPreview.className = 'cart-preview';
    cartPreview.innerHTML = `
      <span class="cart-badge">0</span>
      <i class="fas fa-shopping-cart"></i>
      <span>View Cart</span>
    `;
    cartPreview.onclick = showStaffCartSummary;
    document.body.appendChild(cartPreview);
  }

  db.all("SELECT * FROM menu", [], (err, menuItems) => {
    const menuGrid = document.getElementById('menu-grid');
    if (err) {
      menuGrid.innerHTML = '<p>Error loading menu.</p>';
      return;
    }
    
    menuItems.forEach(item => {
      const menuItem = document.createElement('div');
      menuItem.className = 'menu-item';
      menuItem.innerHTML = `
        <h4>${item.name}</h4>
        <p><i class="fas fa-tag"></i> ${item.category}</p>
        <p><strong>₹${item.price.toFixed(2)}</strong></p>
        <button onclick="window.staffAddToCart(${item.id}, '${item.name}', ${item.price}, '${item.category}')">
          <i class="fas fa-plus"></i> Add to Cart
        </button>
      `;
      menuGrid.appendChild(menuItem);
    });
  });
}

window.staffAddToCart = function(id, name, price, category) {
  // Check if item already in staffCart
  const idx = staffCart.findIndex(item => item.id === id);
  if (idx !== -1) {
    staffCart[idx].quantity += 1;
  } else {
    staffCart.push({ id, name, price, category, quantity: 1 });
  }
  
  // Update cart badge
  const cartBadge = document.querySelector('.cart-badge');
  if (cartBadge) {
    const totalItems = staffCart.reduce((sum, item) => sum + item.quantity, 0);
    cartBadge.textContent = totalItems;
  }
  
  // Show notification
  const notification = document.createElement('div');
  notification.style.position = 'fixed';
  notification.style.top = '20px';
  notification.style.right = '20px';
  notification.style.background = '#2d6a4f';
  notification.style.color = 'white';
  notification.style.padding = '10px 20px';
  notification.style.borderRadius = '8px';
  notification.style.zIndex = '1000';
  notification.textContent = `${name} added to cart`;
  document.body.appendChild(notification);
  setTimeout(() => notification.remove(), 2000);
};

function updateStaffCartSummary() {
  const cartDiv = document.getElementById('staff-cart-summary');
  if (!cartDiv) return;
  if (staffCart.length === 0) {
    cartDiv.innerHTML = '<p>Cart is empty.</p>';
    return;
  }
  let total = staffCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let html = '<ul>';
  staffCart.forEach((item, idx) => {
    html += `<li>${item.name} (${item.category}) x${item.quantity} - ₹${(item.price * item.quantity).toFixed(2)} <button onclick='window.staffRemoveFromCart(${idx})'>Remove</button></li>`;
  });
  html += `</ul><p><strong>Total: ₹${total.toFixed(2)}</strong></p>`;
  cartDiv.innerHTML = html;
}

window.staffRemoveFromCart = function(idx) {
  if (staffCart[idx].quantity > 1) {
    staffCart[idx].quantity -= 1;
  } else {
    staffCart.splice(idx, 1);
  }
  updateStaffCartSummary();
};

window.staffClearCart = function() {
  staffCart = [];
  updateStaffCartSummary();
};

window.staffPlaceOrder = function() {
  staffSelectedTable = document.getElementById('staff-table-id').value;
  if (!staffSelectedTable) {
    alert('Please enter table number/name.');
    return;
  }
  if (staffCart.length === 0) {
    alert('Cart is empty!');
    return;
  }
  
  let itemsStr = staffCart.map(item => `${item.name} (${item.category}) x${item.quantity}`).join(', ');
  let total = staffCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderTime = new Date().toISOString();
  
  db.run(
    "INSERT INTO orders (table_id, items, total, status, order_time) VALUES (?, ?, ?, ?, ?)", 
    [staffSelectedTable, itemsStr, total, 'Placed', orderTime], 
    function(err) {
      if (err) {
        alert('Error placing order: ' + err.message);
      } else {
        // Get last inserted order and print
        db.get("SELECT * FROM orders ORDER BY id DESC LIMIT 1", [], (err, order) => {
          if (order) {
            window.printReceipt(order.id);
            
            // Show success message and clear cart
            const notification = document.createElement('div');
            notification.style.position = 'fixed';
            notification.style.top = '20px';
            notification.style.right = '20px';
            notification.style.background = '#28a745';
            notification.style.color = 'white';
            notification.style.padding = '15px 25px';
            notification.style.borderRadius = '8px';
            notification.style.zIndex = '1000';
            notification.innerHTML = `
              <i class="fas fa-check-circle"></i>
              Order #${order.id} placed successfully!
            `;
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 3000);
            
            // Clear cart and reload menu
            staffCart = [];
            loadStaffMenu();
          }
        });
      }
    });
};

function showStaffOrderList() {
  const orderDiv = document.getElementById('staff-order-list');
  if (!orderDiv) return;
  db.all("SELECT * FROM orders ORDER BY id DESC", [], (err, orders) => {
    if (err) {
      orderDiv.innerHTML = '<p>Error loading orders.</p>';
      return;
    }
    let html = '<h3>Placed Orders</h3>';
    if (orders.length === 0) {
      html += '<p>No orders found.</p>';
    } else {
      html += '<ul>';
      orders.forEach(order => {
        html += `<li><strong>Order #${order.id}</strong> | Table: ${order.table_id} | Total: ₹${order.total} | Status: ${order.status}
          <button onclick="window.printReceipt(${order.id})">Print Receipt</button></li>`;
      });
      html += '</ul>';
    }
    orderDiv.innerHTML = html;
  });
}

window.logout = function() {
  // Clear all session/cart data
  cart = [];
  menuSelectionCart = [];
  staffCart = [];
  staffSelectedTable = '';
  selectedTable = '';
  document.getElementById('app').style.display = 'none';
  document.getElementById('cashier').style.display = 'none';
  document.getElementById('login-container').style.display = 'block';
};
