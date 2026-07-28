/* =========================================================
   কফি খাতা — app.js
   সম্পূর্ণ ক্লায়েন্ট-সাইড ডেটা লেয়ার (localStorage ভিত্তিক)
   ========================================================= */

const STORAGE_KEYS = {
  products: 'ck_products',
  sales: 'ck_sales',
  expenses: 'ck_expenses',
  settings: 'ck_settings',
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtMoney = (n) => {
  const cur = App.settings.currency || '৳';
  const v = Number(n || 0);
  return cur + v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: v % 1 === 0 ? 0 : 2 });
};
const fmtDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', year: 'numeric' });
};
const fmtTime = (iso) => new Date(iso).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });

function seedProducts() {
  return [
    { id: uid(), name: 'এসপ্রেসো', category: 'কফি', cost: 25, price: 90, stock: 100 },
    { id: uid(), name: 'ল্যাটে', category: 'কফি', cost: 40, price: 150, stock: 100 },
    { id: uid(), name: 'ক্যাপুচিনো', category: 'কফি', cost: 40, price: 160, stock: 100 },
    { id: uid(), name: 'কোল্ড ব্রু', category: 'কোল্ড ড্রিংকস', cost: 45, price: 180, stock: 60 },
    { id: uid(), name: 'ক্রোয়াসোঁ', category: 'পেস্ট্রি ও বেকারি', cost: 60, price: 140, stock: 30 },
    { id: uid(), name: 'চিজ স্যান্ডউইচ', category: 'খাবার', cost: 80, price: 190, stock: 25 },
    { id: uid(), name: 'মাসালা চা', category: 'চা', cost: 15, price: 60, stock: 100 },
  ];
}

const App = {
  products: [],
  sales: [],
  expenses: [],
  settings: { shopName: '', currency: '৳' },
  cart: [],
  currentPage: 'dashboard',
  trendChart: null,
  topProductsChart: null,
  expenseSplitChart: null,
  reportRange: 'today',

  /* ---------- Boot ---------- */
  init() {
    this.load();
    document.getElementById('yearNow').textContent = new Date().getFullYear();

    if (this.settings.shopName) {
      this.enterApp();
    } else {
      document.getElementById('loginScreen').style.display = 'flex';
    }

    // nav wiring
    document.querySelectorAll('.nav__item, [data-page]').forEach(el => {
      el.addEventListener('click', () => this.goTo(el.dataset.page));
    });
    document.getElementById('reportTabs').addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') {
        document.querySelectorAll('#reportTabs button').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.reportRange = e.target.dataset.range;
        this.renderReports();
      }
    });
    document.getElementById('expenseDate').value = todayISO();
  },

  load() {
    this.products = JSON.parse(localStorage.getItem(STORAGE_KEYS.products) || 'null') || seedProducts();
    this.sales = JSON.parse(localStorage.getItem(STORAGE_KEYS.sales) || '[]');
    this.expenses = JSON.parse(localStorage.getItem(STORAGE_KEYS.expenses) || '[]');
    this.settings = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || 'null') || { shopName: '', currency: '৳' };
    this.persistProducts(); // ensure seeded products saved
  },

  persistProducts() { localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(this.products)); },
  persistSales() { localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify(this.sales)); },
  persistExpenses() { localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(this.expenses)); },
  persistSettings() { localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(this.settings)); },

  startShop() {
    const name = document.getElementById('shopNameInput').value.trim();
    if (!name) { this.toast('দোকানের নাম লিখুন'); return; }
    this.settings.shopName = name;
    this.persistSettings();
    this.enterApp();
  },

  enterApp() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appShell').style.display = 'grid';
    document.getElementById('shopNameDisplay').textContent = this.settings.shopName || 'কফি খাতা';
    document.getElementById('settingsShopName').value = this.settings.shopName || '';
    document.getElementById('settingsCurrency').value = this.settings.currency || '৳';
    this.renderAll();
  },

  toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarBackdrop').classList.toggle('show');
  },

  goTo(page) {
    if (!page) return;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');
    document.querySelectorAll('.nav__item').forEach(n => n.classList.toggle('active', n.dataset.page === page));
    this.currentPage = page;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('show');
    if (page === 'dashboard') this.renderDashboard();
    if (page === 'sales') this.renderSalePicker();
    if (page === 'salesHistory') this.renderSalesHistory();
    if (page === 'products') this.renderProducts();
    if (page === 'expenses') this.renderExpenses();
    if (page === 'reports') this.renderReports();
    window.scrollTo(0, 0);
  },

  renderAll() {
    this.renderDashboard();
    this.renderSalePicker();
    this.renderSalesHistory();
    this.renderProducts();
    this.renderExpenses();
    this.renderReports();
  },

  toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  },

  /* ---------- helpers over data ---------- */
  salesInRange(startISO, endISO) {
    return this.sales.filter(s => s.date >= startISO && s.date <= endISO);
  },
  expensesInRange(startISO, endISO) {
    return this.expenses.filter(e => e.date >= startISO && e.date <= endISO);
  },
  sumSales(list) { return list.reduce((a, s) => a + s.total, 0); },
  sumCost(list) { return list.reduce((a, s) => a + s.totalCost, 0); },
  sumExpenses(list) { return list.reduce((a, e) => a + Number(e.amount), 0); },

  /* ================= DASHBOARD ================= */
  renderDashboard() {
    const today = todayISO();
    document.getElementById('todayDateText').textContent =
      new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const todaySales = this.sales.filter(s => s.date.slice(0, 10) === today);
    const todayExp = this.expenses.filter(e => e.date === today);
    const revenue = this.sumSales(todaySales);
    const cogs = this.sumCost(todaySales);
    const expenseTotal = this.sumExpenses(todayExp);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - expenseTotal;

    // yesterday for delta
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yISO = y.toISOString().slice(0, 10);
    const ySales = this.sales.filter(s => s.date.slice(0, 10) === yISO);
    const yRevenue = this.sumSales(ySales);
    const delta = yRevenue === 0 ? (revenue > 0 ? 100 : 0) : (((revenue - yRevenue) / yRevenue) * 100);

    const lowStock = this.products.filter(p => p.stock <= 10).length;

    const cards = [
      { label: 'আজকের বিক্রয়', value: fmtMoney(revenue), icon: '🧾', bg: 'var(--gold-100)', delta: `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(0)}% গতকালের তুলনায়`, cls: delta >= 0 ? 'up' : 'down' },
      { label: 'আজকের খরচ', value: fmtMoney(expenseTotal), icon: '💸', bg: 'var(--brick-100)', delta: `${todayExp.length} টি এন্ট্রি`, cls: '' },
      { label: 'আজকের নিট লাভ', value: fmtMoney(netProfit), icon: netProfit >= 0 ? '📈' : '📉', bg: netProfit >= 0 ? 'var(--sage-100)' : 'var(--brick-100)', delta: netProfit >= 0 ? 'লাভে আছেন' : 'ক্ষতিতে আছেন', cls: netProfit >= 0 ? 'up' : 'down' },
      { label: 'স্টক সতর্কতা', value: lowStock, icon: '📦', bg: 'var(--gold-100)', delta: lowStock > 0 ? 'কম স্টকে থাকা পণ্য' : 'সব ঠিক আছে', cls: lowStock > 0 ? 'down' : 'up' },
    ];
    document.getElementById('statCards').innerHTML = cards.map(c => `
      <div class="card">
        <div class="card__label"><span class="stat-icon" style="background:${c.bg}">${c.icon}</span> ${c.label}</div>
        <div class="card__value">${c.value}</div>
        <div class="card__delta ${c.cls}">${c.delta}</div>
      </div>`).join('');

    // today's receipt
    const rEl = document.getElementById('todayReceipt');
    rEl.innerHTML = `
      <div class="receipt__title">🧾 আজকের রসিদ সারাংশ</div>
      <div class="receipt__row"><span>মোট বিক্রয় সংখ্যা</span><b>${todaySales.length}</b></div>
      <div class="receipt__row"><span>মোট আয়</span><b>${fmtMoney(revenue)}</b></div>
      <div class="receipt__row"><span>পণ্যের খরচ (COGS)</span><b>-${fmtMoney(cogs)}</b></div>
      <div class="receipt__row"><span>পরিচালন খরচ</span><b>-${fmtMoney(expenseTotal)}</b></div>
      <div class="receipt__total"><span>নিট লাভ</span><span>${fmtMoney(netProfit)}</span></div>
      <div class="receipt__foot">— ধন্যবাদ, ব্যবসা ভালো হোক ☕ —</div>
    `;

    // recent transactions (merge sales + expenses)
    const merged = [
      ...todaySales.slice(-5).map(s => ({ time: s.date, type: 'বিক্রয়', desc: s.items.map(i => i.name).join(', '), amt: s.total, positive: true })),
      ...todayExp.slice(-5).map(e => ({ time: e.date + 'T00:00', type: 'খরচ', desc: e.note || e.category, amt: -e.amount, positive: false })),
    ].sort((a, b) => (a.time < b.time ? 1 : -1)).slice(0, 8);

    const body = document.getElementById('recentTxBody');
    body.innerHTML = merged.length ? merged.map(m => `
      <tr>
        <td class="num">${m.time.includes('T') && m.time.length > 10 ? fmtTime(m.time) : '—'}</td>
        <td><span class="pill ${m.positive ? 'pill-sage' : 'pill-brick'}">${m.type}</span></td>
        <td>${m.desc}</td>
        <td class="num" style="text-align:right; color:${m.positive ? 'var(--sage-600)' : 'var(--brick-600)'}">${m.positive ? '+' : ''}${fmtMoney(m.amt)}</td>
      </tr>`).join('') : `<tr class="empty-row"><td colspan="4">আজ এখনও কোনো লেনদেন হয়নি</td></tr>`;

    this.renderTrendChart();
  },

  renderTrendChart() {
    const labels = [], revenueData = [], expenseData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      labels.push(d.toLocaleDateString('bn-BD', { weekday: 'short' }));
      revenueData.push(this.sumSales(this.sales.filter(s => s.date.slice(0, 10) === iso)));
      expenseData.push(this.sumExpenses(this.expenses.filter(e => e.date === iso)) + this.sumCost(this.sales.filter(s => s.date.slice(0, 10) === iso)));
    }
    const ctx = document.getElementById('trendChart');
    if (!this.chartsReady()) { this.chartFallback(ctx); return; }
    if (this.trendChart) this.trendChart.destroy();
    this.trendChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'আয়', data: revenueData, borderColor: '#c9973a', backgroundColor: 'rgba(201,151,58,.15)', fill: true, tension: .35, pointRadius: 3 },
          { label: 'খরচ', data: expenseData, borderColor: '#a8432f', backgroundColor: 'rgba(168,67,47,.1)', fill: true, tension: .35, pointRadius: 3 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { family: 'Hind Siliguri' } } } },
        scales: { y: { beginAtZero: true, ticks: { font: { family: 'IBM Plex Mono' }, callback: v => fmtMoney(v) } }, x: { ticks: { font: { family: 'Hind Siliguri' } } } },
      },
    });
  },

  /* Chart.js loads from a CDN — if it's blocked (offline, ad-blocker, firewall),
     this keeps every OTHER feature (sales, products, expenses, reports numbers)
     working perfectly instead of crashing the whole app. */
  chartsReady() { return typeof Chart !== 'undefined'; },
  chartFallback(canvasEl) {
    if (!canvasEl || !canvasEl.parentElement) return;
    canvasEl.parentElement.innerHTML = '<p class="helper" style="text-align:center;padding-top:90px">চার্ট লোড করা যায়নি (ইন্টারনেট/CDN সমস্যা) — বাকি সব ফিচার স্বাভাবিকভাবে কাজ করছে।</p>';
  },

  /* ================= PRODUCTS ================= */
  renderProducts() {
    const body = document.getElementById('productsBody');
    body.innerHTML = this.products.length ? this.products.map(p => `
      <tr>
        <td><b>${p.name}</b></td>
        <td><span class="pill pill-gold">${p.category}</span></td>
        <td class="num" style="text-align:right">${fmtMoney(p.cost)}</td>
        <td class="num" style="text-align:right">${fmtMoney(p.price)}</td>
        <td class="num" style="text-align:right">${p.stock <= 10 ? `<span style="color:var(--brick-600); font-weight:700">${p.stock}</span>` : p.stock}</td>
        <td class="row-actions">
          <button class="btn btn-outline btn-icon" onclick="App.openProductModal('${p.id}')">✏️</button>
          <button class="btn btn-danger btn-icon" onclick="App.deleteProduct('${p.id}')">🗑️</button>
        </td>
      </tr>`).join('') : `<tr class="empty-row"><td colspan="6">এখনও কোনো পণ্য নেই — "নতুন পণ্য" চেপে যোগ করো</td></tr>`;
  },

  openProductModal(id) {
    document.getElementById('productModal').classList.add('show');
    if (id) {
      const p = this.products.find(x => x.id === id);
      document.getElementById('productModalTitle').textContent = 'পণ্য সম্পাদনা';
      document.getElementById('productId').value = p.id;
      document.getElementById('productName').value = p.name;
      document.getElementById('productCategory').value = p.category;
      document.getElementById('productCost').value = p.cost;
      document.getElementById('productPrice').value = p.price;
      document.getElementById('productStock').value = p.stock;
    } else {
      document.getElementById('productModalTitle').textContent = 'নতুন পণ্য';
      ['productId', 'productName', 'productCost', 'productPrice'].forEach(id2 => document.getElementById(id2).value = '');
      document.getElementById('productCategory').value = 'কফি';
      document.getElementById('productStock').value = 50;
    }
  },

  saveProduct() {
    const id = document.getElementById('productId').value;
    const name = document.getElementById('productName').value.trim();
    const category = document.getElementById('productCategory').value;
    const cost = parseFloat(document.getElementById('productCost').value);
    const price = parseFloat(document.getElementById('productPrice').value);
    const stock = parseInt(document.getElementById('productStock').value || '0');

    if (!name || isNaN(cost) || isNaN(price)) { this.toast('অনুগ্রহ করে সব প্রয়োজনীয় ঘর পূরণ করুন'); return; }

    if (id) {
      const p = this.products.find(x => x.id === id);
      Object.assign(p, { name, category, cost, price, stock });
    } else {
      this.products.push({ id: uid(), name, category, cost, price, stock });
    }
    this.persistProducts();
    this.closeModal('productModal');
    this.renderProducts();
    this.renderSalePicker();
    this.toast('পণ্য সংরক্ষিত হয়েছে ✅');
  },

  deleteProduct(id) {
    if (!confirm('এই পণ্যটি মুছে ফেলতে চান?')) return;
    this.products = this.products.filter(p => p.id !== id);
    this.persistProducts();
    this.renderProducts();
    this.renderSalePicker();
    this.toast('পণ্য মুছে ফেলা হয়েছে');
  },

  /* ================= SALES (POS) ================= */
  renderSalePicker() {
    const grid = document.getElementById('salePickGrid');
    grid.innerHTML = this.products.map(p => `
      <button class="product-card" onclick="App.addToCart('${p.id}')">
        <div class="product-card__name">${p.name}</div>
        <div class="product-card__price">${fmtMoney(p.price)}</div>
        <div class="product-card__stock">স্টক: ${p.stock}</div>
      </button>`).join('') || `<p class="helper">প্রথমে "মেনু ও পণ্য" থেকে পণ্য যোগ করুন</p>`;
    this.renderCart();
  },

  addToCart(productId) {
    const p = this.products.find(x => x.id === productId);
    if (!p) return;
    if (p.stock <= 0) { this.toast('স্টকে নেই!'); return; }
    const item = this.cart.find(c => c.productId === productId);
    if (item) {
      if (item.qty >= p.stock) { this.toast('পর্যাপ্ত স্টক নেই'); return; }
      item.qty++;
    } else {
      this.cart.push({ productId, name: p.name, qty: 1, unitPrice: p.price, unitCost: p.cost });
    }
    this.renderCart();
  },

  changeQty(productId, delta) {
    const item = this.cart.find(c => c.productId === productId);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) this.cart = this.cart.filter(c => c.productId !== productId);
    this.renderCart();
  },

  clearCart() { this.cart = []; this.renderCart(); },

  renderCart() {
    const list = document.getElementById('cartList');
    if (!this.cart.length) {
      list.innerHTML = `<p class="helper">কার্ট খালি — বামপাশ থেকে পণ্য বাছাই করুন</p>`;
    } else {
      list.innerHTML = this.cart.map(c => `
        <div class="cart-item">
          <div>${c.name}<br><span class="helper">${fmtMoney(c.unitPrice)} × ${c.qty}</span></div>
          <div class="qty-ctrl">
            <button onclick="App.changeQty('${c.productId}',-1)">−</button>
            <span class="num">${c.qty}</span>
            <button onclick="App.changeQty('${c.productId}',1)">+</button>
          </div>
        </div>`).join('');
    }
    const total = this.cart.reduce((a, c) => a + c.qty * c.unitPrice, 0);
    document.getElementById('cartTotal').textContent = fmtMoney(total);
  },

  completeSale() {
    if (!this.cart.length) { this.toast('কার্টে কিছু যোগ করুন'); return; }
    const total = this.cart.reduce((a, c) => a + c.qty * c.unitPrice, 0);
    const totalCost = this.cart.reduce((a, c) => a + c.qty * c.unitCost, 0);
    const sale = {
      id: uid(),
      date: new Date().toISOString(),
      items: this.cart.map(c => ({ productId: c.productId, name: c.name, qty: c.qty, unitPrice: c.unitPrice, unitCost: c.unitCost })),
      total, totalCost, profit: total - totalCost,
      paymentMethod: document.getElementById('paymentMethod').value,
    };
    this.sales.push(sale);
    // deduct stock
    this.cart.forEach(c => {
      const p = this.products.find(x => x.id === c.productId);
      if (p) p.stock = Math.max(0, p.stock - c.qty);
    });
    this.persistSales();
    this.persistProducts();
    this.cart = [];
    this.renderCart();
    this.renderSalePicker();
    this.toast('বিক্রয় সম্পন্ন হয়েছে ✅');
    this.goTo('dashboard');
  },

  renderSalesHistory() {
    const body = document.getElementById('salesHistoryBody');
    const sorted = [...this.sales].sort((a, b) => b.date.localeCompare(a.date));
    body.innerHTML = sorted.length ? sorted.map(s => `
      <tr>
        <td class="num">${fmtDate(s.date)} ${fmtTime(s.date)}</td>
        <td>${s.items.map(i => `${i.name} ×${i.qty}`).join(', ')}</td>
        <td><span class="pill pill-gold">${s.paymentMethod || '—'}</span></td>
        <td class="num" style="text-align:right; color:var(--sage-600)">${fmtMoney(s.profit)}</td>
        <td class="num" style="text-align:right"><b>${fmtMoney(s.total)}</b></td>
        <td class="row-actions"><button class="btn btn-danger btn-icon" onclick="App.deleteSale('${s.id}')">🗑️</button></td>
      </tr>`).join('') : `<tr class="empty-row"><td colspan="6">এখনও কোনো বিক্রয় নেই</td></tr>`;
  },

  deleteSale(id) {
    if (!confirm('এই বিক্রয় এন্ট্রিটি মুছে ফেলতে চান? (স্টক ফেরত আসবে না)')) return;
    this.sales = this.sales.filter(s => s.id !== id);
    this.persistSales();
    this.renderSalesHistory();
    this.renderDashboard();
    this.toast('বিক্রয় মুছে ফেলা হয়েছে');
  },

  /* ================= EXPENSES ================= */
  openExpenseModal() {
    document.getElementById('expenseModal').classList.add('show');
    document.getElementById('expenseDate').value = todayISO();
    document.getElementById('expenseAmount').value = '';
    document.getElementById('expenseNote').value = '';
    document.getElementById('expenseCategory').value = 'কাঁচামাল';
  },

  saveExpense() {
    const date = document.getElementById('expenseDate').value || todayISO();
    const category = document.getElementById('expenseCategory').value;
    const amount = parseFloat(document.getElementById('expenseAmount').value);
    const note = document.getElementById('expenseNote').value.trim();
    if (isNaN(amount) || amount <= 0) { this.toast('সঠিক পরিমাণ লিখুন'); return; }
    this.expenses.push({ id: uid(), date, category, amount, note });
    this.persistExpenses();
    this.closeModal('expenseModal');
    this.renderExpenses();
    this.renderDashboard();
    this.toast('খরচ যোগ হয়েছে ✅');
  },

  renderExpenses() {
    const body = document.getElementById('expensesBody');
    const sorted = [...this.expenses].sort((a, b) => b.date.localeCompare(a.date));
    body.innerHTML = sorted.length ? sorted.map(e => `
      <tr>
        <td class="num">${fmtDate(e.date)}</td>
        <td><span class="pill pill-brick">${e.category}</span></td>
        <td>${e.note || '—'}</td>
        <td class="num" style="text-align:right"><b>${fmtMoney(e.amount)}</b></td>
        <td class="row-actions"><button class="btn btn-danger btn-icon" onclick="App.deleteExpense('${e.id}')">🗑️</button></td>
      </tr>`).join('') : `<tr class="empty-row"><td colspan="5">এখনও কোনো খরচ যোগ করা হয়নি</td></tr>`;
  },

  deleteExpense(id) {
    if (!confirm('এই খরচ এন্ট্রিটি মুছে ফেলতে চান?')) return;
    this.expenses = this.expenses.filter(e => e.id !== id);
    this.persistExpenses();
    this.renderExpenses();
    this.renderDashboard();
    this.toast('খরচ মুছে ফেলা হয়েছে');
  },

  /* ================= REPORTS ================= */
  getRangeDates() {
    const now = new Date();
    let start;
    if (this.reportRange === 'today') start = todayISO();
    else if (this.reportRange === 'week') { const d = new Date(); d.setDate(d.getDate() - 6); start = d.toISOString().slice(0, 10); }
    else if (this.reportRange === 'month') { start = now.toISOString().slice(0, 8) + '01'; }
    else start = '0000-01-01';
    return { start, end: '9999-12-31' };
  },

  renderReports() {
    const { start, end } = this.getRangeDates();
    const salesInR = this.sales.filter(s => s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end);
    const expInR = this.expenses.filter(e => e.date >= start && e.date <= end);

    const revenue = this.sumSales(salesInR);
    const cogs = this.sumCost(salesInR);
    const opExpense = this.sumExpenses(expInR);
    const totalExpense = cogs + opExpense;
    const netProfit = revenue - totalExpense;

    document.getElementById('repRevenue').textContent = fmtMoney(revenue);
    document.getElementById('repExpense').textContent = fmtMoney(totalExpense);
    const profitEl = document.getElementById('repProfit');
    profitEl.textContent = fmtMoney(netProfit);
    profitEl.style.color = netProfit >= 0 ? 'var(--sage-600)' : 'var(--brick-600)';

    // top products
    const productTally = {};
    salesInR.forEach(s => s.items.forEach(i => {
      productTally[i.name] = (productTally[i.name] || 0) + i.qty;
    }));
    const topEntries = Object.entries(productTally).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const tpCtx = document.getElementById('topProductsChart');
    if (!this.chartsReady()) { this.chartFallback(tpCtx); } else {
    if (this.topProductsChart) this.topProductsChart.destroy();
    this.topProductsChart = new Chart(tpCtx, {
      type: 'bar',
      data: {
        labels: topEntries.map(e => e[0]),
        datasets: [{ label: 'বিক্রিত সংখ্যা', data: topEntries.map(e => e[1]), backgroundColor: '#c9973a', borderRadius: 6 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: { x: { beginAtZero: true, ticks: { font: { family: 'IBM Plex Mono' } } }, y: { ticks: { font: { family: 'Hind Siliguri' } } } },
      },
    });
    }

    // expense split
    const catTally = {};
    expInR.forEach(e => { catTally[e.category] = (catTally[e.category] || 0) + Number(e.amount); });
    const catEntries = Object.entries(catTally);
    const esCtx = document.getElementById('expenseSplitChart');
    if (!this.chartsReady()) { this.chartFallback(esCtx); return; }
    if (this.expenseSplitChart) this.expenseSplitChart.destroy();
    this.expenseSplitChart = new Chart(esCtx, {
      type: 'doughnut',
      data: {
        labels: catEntries.map(e => e[0]),
        datasets: [{ data: catEntries.map(e => e[1]), backgroundColor: ['#c9973a', '#a8432f', '#4f7a5c', '#8a7a6e', '#3d2318', '#e2b95c', '#7a5c4f'] }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { font: { family: 'Hind Siliguri' }, boxWidth: 12 } } },
      },
    });
  },

  exportCSV() {
    const { start, end } = this.getRangeDates();
    const salesInR = this.sales.filter(s => s.date.slice(0, 10) >= start && s.date.slice(0, 10) <= end);
    let csv = 'তারিখ,ধরন,বিবরণ,আয়,খরচ,লাভ\n';
    salesInR.forEach(s => {
      csv += `${s.date},বিক্রয়,"${s.items.map(i => i.name + ' x' + i.qty).join('; ')}",${s.total},${s.totalCost},${s.profit}\n`;
    });
    const expInR = this.expenses.filter(e => e.date >= start && e.date <= end);
    expInR.forEach(e => {
      csv += `${e.date},খরচ,"${e.category}: ${e.note || ''}",0,${e.amount},-${e.amount}\n`;
    });
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `coffee-report-${this.reportRange}-${todayISO()}.csv`;
    link.click();
    this.toast('CSV ডাউনলোড হচ্ছে...');
  },

  /* ================= SETTINGS ================= */
  saveSettings() {
    this.settings.shopName = document.getElementById('settingsShopName').value.trim() || 'কফি খাতা';
    this.settings.currency = document.getElementById('settingsCurrency').value;
    this.persistSettings();
    document.getElementById('shopNameDisplay').textContent = this.settings.shopName;
    this.renderAll();
    this.toast('সেটিংস সংরক্ষিত হয়েছে ✅');
  },

  backupData() {
    const data = { products: this.products, sales: this.sales, expenses: this.expenses, settings: this.settings, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `coffee-khata-backup-${todayISO()}.json`;
    link.click();
    this.toast('ব্যাকআপ ডাউনলোড হচ্ছে...');
  },

  restoreData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!confirm('বর্তমান সব তথ্য প্রতিস্থাপিত হবে। এগিয়ে যেতে চান?')) return;
        this.products = data.products || [];
        this.sales = data.sales || [];
        this.expenses = data.expenses || [];
        this.settings = data.settings || this.settings;
        this.persistProducts(); this.persistSales(); this.persistExpenses(); this.persistSettings();
        this.enterApp();
        this.toast('ডেটা পুনরুদ্ধার সম্পন্ন হয়েছে ✅');
      } catch (err) {
        this.toast('ফাইলটি সঠিক নয়');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  },

  resetAllData() {
    if (!confirm('⚠️ এটি সব পণ্য, বিক্রয় ও খরচের তথ্য স্থায়ীভাবে মুছে ফেলবে। নিশ্চিত?')) return;
    localStorage.removeItem(STORAGE_KEYS.products);
    localStorage.removeItem(STORAGE_KEYS.sales);
    localStorage.removeItem(STORAGE_KEYS.expenses);
    this.products = seedProducts();
    this.sales = [];
    this.expenses = [];
    this.persistProducts(); this.persistSales(); this.persistExpenses();
    this.renderAll();
    this.toast('সব তথ্য মুছে ফেলা হয়েছে');
  },

  closeModal(id) { document.getElementById(id).classList.remove('show'); },
};

document.addEventListener('DOMContentLoaded', () => App.init());
document.querySelectorAll('.modal-backdrop').forEach(m => {
  m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('show'); });
});
