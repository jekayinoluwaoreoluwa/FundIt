// ==========================================
// FUNDIT FRONTEND - BACKEND INTEGRATION
// ==========================================

const API = 'https://fundit-backend-k65e.onrender.com/api';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const money = value => new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 2
}).format(Number(value) || 0);

const initials = name => (name || 'FU')
  .trim().split(/\s+/).slice(0, 2)
  .map(x => x[0]?.toUpperCase() || '').join('');

let state = {
  user: null,
  balance: 0,
  received: 0,
  sent: 0,
  account: '',
  transactions: [],
  bvnVerified: false
};

let pendingTransfer = null;
let balanceVisible = true;
let activeFilter = 'all';

// ==========================================
// API CONNECTION
// ==========================================

function getToken() {
  return localStorage.getItem('funditToken');
}

async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('funditToken');
    }

    throw new Error(data.message || 'Request failed.');
  }

  return data;
}

// ==========================================
// GENERAL FUNCTIONS
// ==========================================

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3000);
}

function refreshIcons() {
  if (window.lucide) lucide.createIcons();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function dateText(date) {
  return new Date(date).toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ==========================================
// AUTHENTICATION SCREENS
// ==========================================

function showAuth(tab = 'login') {
  $('#auth-screen').classList.remove('hidden');
  $('#app').classList.add('hidden');
  setAuthTab(tab);
  refreshIcons();
}

function setAuthTab(tab) {
  $$('.auth-tab').forEach(button => {
    button.classList.toggle('active', button.dataset.auth === tab);
  });

  $('#login-form-wrap').classList.toggle('hidden', tab !== 'login');
  $('#register-form-wrap').classList.toggle('hidden', tab !== 'register');
}

function showApp() {
  if (!state.user) {
    showAuth();
    return;
  }

  $('#auth-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');

  updateUserUI();
  renderDashboard();
  goPage('dashboard');
  refreshIcons();
}

// ==========================================
// LOAD USER DATA FROM BACKEND
// ==========================================

async function loadAccountData() {
  const [wallet, transactionData] = await Promise.all([
    apiRequest('/wallet'),
    apiRequest('/wallet/transactions')
  ]);

  state.balance = wallet.balance;
  state.received = wallet.totalReceived;
  state.sent = wallet.totalSent;
  state.account = wallet.accountNumber;

  state.user = {
    ...state.user,
    name: wallet.accountName,
    accountNumber: wallet.accountNumber
  };

  state.bvnVerified = Boolean(wallet.demoBvnVerified);

  state.transactions = (transactionData.transactions || []).map(tx => {
    const incoming = tx.type === 'received' || tx.type === 'funding';

    const otherPerson = incoming
      ? tx.sender?.name
      : tx.recipient?.name;

    let title;

    if (tx.type === 'received') {
      title = `Money received from ${otherPerson || 'FundIt user'}`;
    } else if (tx.type === 'sent') {
      title = `Sent to ${otherPerson || 'FundIt user'}`;
    } else if (tx.type === 'funding') {
      title = 'Wallet funding';
    } else {
      title = 'Wallet withdrawal';
    }

    return {
      id: tx.reference,
      type: tx.type,
      title,
      name: otherPerson || '',
      amount: tx.amount,
      date: new Date(tx.createdAt).getTime(),
      status: tx.status || 'successful'
    };
  });

  saveLocalUser();
  updateUserUI();
  renderDashboard();
}

// ==========================================
// LOCAL SESSION DATA
// ==========================================

function saveLocalUser() {
  localStorage.setItem('funditUser', JSON.stringify(state.user));
}

function clearSession() {
  localStorage.removeItem('funditToken');
  localStorage.removeItem('funditUser');
  state.user = null;
  showAuth();
}

function logout() {
  clearSession();
  toast('You have logged out.');
}

// ==========================================
// LOGIN
// ==========================================

$('#login-form').addEventListener('submit', async e => {
  e.preventDefault();

  const button = e.currentTarget.querySelector('button[type="submit"]');
  const originalHTML = button.innerHTML;

  const email = $('#login-email').value.trim();
  const password = $('#login-password').value;

  try {
    // Show loading state
    button.disabled = true;
    button.innerHTML = 'Logging in...';

    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem('funditToken', data.token);
    state.user = data.user;

    await loadAccountData();

    showApp();
    toast('Welcome back to FundIt!');

  } catch (error) {
    toast(error.message);

  } finally {
    // Restore button
    button.disabled = false;
    button.innerHTML = originalHTML;
  }
});

// ==========================================
// REGISTRATION
// ==========================================

$('#register-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const name = $('#register-name').value.trim();
  const email = $('#register-email').value.trim();
  const phone = $('#register-phone').value.trim();
  const password = $('#register-password').value;

  const button = e.currentTarget.querySelector('button[type="submit"]');
  const originalHTML = button.innerHTML;

  button.disabled = true;
  button.innerHTML = 'Creating account...';

  try {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, phone, password })
    });

    localStorage.setItem('funditToken', data.token);
    state.user = data.user;

    await loadAccountData();

    showApp();
    toast('Your FundIt account has been created!');

  } catch (error) {
    toast(error.message);

  } finally {
    button.disabled = false;
    button.innerHTML = originalHTML;
  }
});

// ==========================================
// USER PROFILE DISPLAY
// ==========================================

function updateUserUI() {
  if (!state.user) return;

  const u = state.user;
  const first = (u.name || 'Friend').split(' ')[0];

  $('#greeting-name').textContent = first;
  $('#top-name').textContent = u.name;
  $('#top-avatar').textContent = initials(u.name);

  $('#profile-avatar').textContent = initials(u.name);
  $('#profile-name').textContent = u.name;
  $('#profile-email').textContent = u.email;
  $('#profile-phone').textContent = u.phone || 'Not provided';
  $('#profile-account').textContent = state.account;

  $('#account-name').textContent = u.name;
  $('#account-number').textContent = state.account;
  $('#account-last4').textContent = state.account.slice(-4);

  $('#receive-name').textContent = u.name;
  $('#receive-account-number').textContent = state.account;

  $('#edit-name').value = u.name;
  $('#edit-phone').value = u.phone || '';

  $('#profile-bvn').textContent = state.bvnVerified
    ? 'Demo verified' : 'Not verified';

  $('#bvn-status-inline').textContent = state.bvnVerified
    ? 'Demo verified' : 'Not verified';

  $('#bvn-status-inline').className = state.bvnVerified
    ? 'positive' : 'status-pending';
}

// ==========================================
// DASHBOARD
// ==========================================

function renderDashboard() {
  if (!state.user) return;

  $('#balance-value').textContent = balanceVisible
    ? money(state.balance) : '••••••••';

  $('#total-received').textContent = money(state.received);
  $('#total-sent').textContent = money(state.sent);

  $('#today-date').textContent = new Date().toLocaleDateString(
    'en-NG',
    { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
  );

  const recent = [...state.transactions]
    .sort((a, b) => b.date - a.date)
    .slice(0, 4);

  $('#recent-list').innerHTML = recent.length
    ? recent.map(transactionRow).join('')
    : '<div class="empty-state"><strong>No activity yet</strong><span>Your transactions will appear here.</span></div>';

  refreshIcons();
}

function transactionRow(tx) {
  const incoming = tx.type === 'received' || tx.type === 'funding';
  const outgoing = tx.type === 'sent' || tx.type === 'withdrawal';

  const cls = incoming ? 'in' : outgoing ? 'out' : 'other';
  const icon = incoming ? 'arrow-down-left' : outgoing ? 'arrow-up-right' : 'wallet';
  const sign = incoming ? '+' : outgoing ? '−' : '';

  return `
    <div class="transaction-row">
      <span class="tx-icon ${cls}">
        <i data-lucide="${icon}"></i>
      </span>
      <div class="tx-main">
        <strong>${escapeHtml(tx.title)}</strong>
        <small>${dateText(tx.date)}</small>
      </div>
      <strong class="tx-amount ${cls}">
        ${sign}${money(tx.amount)}
      </strong>
    </div>
  `;
}

// ==========================================
// NAVIGATION
// ==========================================

function goPage(page) {
  const valid = ['dashboard', 'send', 'receive', 'transactions', 'bvn', 'profile'];

  if (!valid.includes(page)) page = 'dashboard';

  $$('.page').forEach(p => {
    p.classList.toggle('active', p.id === `page-${page}`);
  });

  $$('[data-page]').forEach(button => {
    button.classList.toggle('active', button.dataset.page === page);
  });

  $('#breadcrumb-page').textContent =
    page === 'bvn' ? 'BVN verification' :
    page.charAt(0).toUpperCase() + page.slice(1);

  $('#sidebar').classList.remove('open');

  if (page === 'transactions') renderTransactions();
  if (page === 'dashboard') renderDashboard();

  refreshIcons();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// TRANSACTIONS
// ==========================================

function renderTransactions() {
  const query = ($('#transaction-search')?.value || '').toLowerCase();

  const rows = [...state.transactions]
    .sort((a, b) => b.date - a.date)
    .filter(tx => {
      const matchesFilter =
        activeFilter === 'all' ||
        (activeFilter === 'received' && ['received', 'funding'].includes(tx.type)) ||
        (activeFilter === 'sent' && ['sent', 'withdrawal'].includes(tx.type)) ||
        (activeFilter === 'other' && !['sent', 'received', 'funding', 'withdrawal'].includes(tx.type));

      const matchesSearch =
  [tx.title, tx.id, tx.name, tx.description]
    .join(' ')
    .toLowerCase()
    .includes(query);

      return matchesFilter && matchesSearch;
    });

  $('#transaction-table').innerHTML = rows.map(tx => {
    const incoming = tx.type === 'received' || tx.type === 'funding';
    const outgoing = tx.type === 'sent' || tx.type === 'withdrawal';

    return `
      <tr>
        <td>${escapeHtml(tx.description || tx.title || tx.type)}</td>
        <td>${dateText(tx.date)}</td>
        <td>${escapeHtml(tx.id)}</td>
        <td>
          <span class="table-amount ${incoming ? 'in' : outgoing ? 'out' : ''}">
            ${incoming ? '+' : outgoing ? '−' : ''}${money(tx.amount)}
          </span>
        </td>
        <td><span class="status-pill">${escapeHtml(tx.status)}</span></td>
      </tr>
    `;
  }).join('');

  $('#empty-transactions').classList.toggle('hidden', rows.length > 0);
  refreshIcons();
}

// ==========================================
// RECIPIENT LOOKUP
// ==========================================

async function lookupRecipient() {
  const account = $('#recipient-account').value.trim();
  const box = $('#recipient-result');

  if (!/^\d{10}$/.test(account)) {
    box.classList.add('hidden');
    toast('Enter a valid 10-digit account number.');
    return false;
  }

  try {
    const data = await apiRequest(
      `/wallet/recipients/${encodeURIComponent(account)}`
    );

    const recipient = data.recipient;

    $('#recipient-name').textContent = recipient.name;
    box.querySelector('.avatar').textContent = initials(recipient.name);
    box.classList.remove('hidden');

    return true;

  } catch (error) {
    box.classList.add('hidden');
    toast(error.message);
    return false;
  }
}

// ==========================================
// TRANSFER MONEY
// ==========================================

async function openTransferModal() {
  const account = $('#recipient-account').value.trim();
  const amount = Number($('#transfer-amount').value);

  if (!Number.isFinite(amount) || amount <= 0) {
    toast('Enter a valid amount.');
    return;
  }

  const found = await lookupRecipient();
  if (!found) return;

  if (amount > state.balance) {
    toast('Insufficient balance.');
    return;
  }

  const name = $('#recipient-name').textContent;
  const note = $('#transfer-note').value.trim() || 'FundIt demo transfer';

  pendingTransfer = { account, amount, name, note };

  $('#modal-amount').textContent = money(amount);
  $('#modal-recipient').textContent = name;
  $('#modal-account').textContent = account;
  $('#modal-note').textContent = note;

  $('#confirm-modal').classList.remove('hidden');
  refreshIcons();
}

async function completeTransfer() {
  if (!pendingTransfer) return;

  const button = $('#confirm-transfer');
  button.disabled = true;
  button.innerHTML = 'please wait.......'

  try {
    const data = await apiRequest('/wallet/transfer', {
      method: 'POST',
      body: JSON.stringify({
        accountNumber: pendingTransfer.account,
        amount: pendingTransfer.amount,
        description: pendingTransfer.note
      })
    });

    $('#confirm-modal').classList.add('hidden');
    $('#transfer-form').reset();
    $('#recipient-result').classList.add('hidden');

    pendingTransfer = null;

    await loadAccountData();
    renderDashboard();

    toast(data.message || 'Transfer successful!');
    goPage('dashboard');

  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
}

// ==========================================
// FUND WALLET / WITHDRAW
// ==========================================

async function simulateWalletAction(kind) {
  const raw = prompt(
    kind === 'add'
      ? 'Enter demo amount to fund your wallet (₦):'
      : 'Enter demo amount to withdraw (₦):'
  );

  if (raw === null) return;

  const amount = Number(raw);

  if (!Number.isFinite(amount) || amount <= 0) {
    toast('Enter a valid amount.');
    return;
  }

  try {
    const endpoint = kind === 'add' ? '/wallet/fund' : '/wallet/withdraw';

    const data = await apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify({ amount })
    });

    await loadAccountData();

    toast(data.message || 'Wallet updated successfully.');

  } catch (error) {
    toast(error.message);
  }
}

// ==========================================
// BVN DEMO VERIFICATION
// ==========================================

$('#bvn-form').addEventListener('submit', async e => {
  e.preventDefault();

  const fictionalBvn = $('#bvn-input').value.trim();

  if (!/^\d{11}$/.test(fictionalBvn)) {
    toast('Enter exactly 11 digits.');
    return;
  }

  try {
    const data = await apiRequest('/wallet/demo-bvn', {
      method: 'POST',
      body: JSON.stringify({ fictionalBvn })
    });

    state.bvnVerified = true;

    $('#bvn-result').classList.remove('hidden');
    $('#bvn-result').textContent = data.message + ' ' + data.masked;

    updateUserUI();

    toast('Demo verification completed.');

  } catch (error) {
    toast(error.message);
  }
});

// ==========================================
// UPDATE PROFILE
// ==========================================

$('#profile-form').addEventListener('submit', async e => {
  e.preventDefault();

  const name = $('#edit-name').value.trim();
  const phone = $('#edit-phone').value.trim();

  try {
    const data = await apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ name, phone })
    });

    state.user = data.user;

    saveLocalUser();
    updateUserUI();

    toast('Profile updated successfully.');

  } catch (error) {
    toast(error.message);
  }
});

// ==========================================
// COPY ACCOUNT DETAILS
// ==========================================

function copyText(value) {
  navigator.clipboard.writeText(value)
    .then(() => toast('Copied successfully.'))
    .catch(() => toast(value));
}

// ==========================================
// EXPORT TRANSACTIONS
// ==========================================

function exportCSV() {
  const rows = [
    ['Transaction', 'Date', 'Reference', 'Amount', 'Type', 'Status'],
    ...state.transactions.map(t => [
      t.title, dateText(t.date), t.id, t.amount, t.type, t.status
    ])
  ];

  const csv = rows.map(row =>
    row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')
  ).join('\n');

  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv' })
  );

  const a = document.createElement('a');
  a.href = url;
  a.download = 'fundit-transactions.csv';
  a.click();

  URL.revokeObjectURL(url);
}

// ==========================================
// EVENT LISTENERS
// ==========================================

$$('.auth-tab').forEach(b => {
  b.addEventListener('click', () => setAuthTab(b.dataset.auth));
});

$$('[data-switch]').forEach(b => {
  b.addEventListener('click', () => setAuthTab(b.dataset.switch));
});

$('#forgot-demo').addEventListener('click', () => {
  toast('Password reset is not available yet.');
});

$('#logout-btn').addEventListener('click', logout);
$('#profile-logout').addEventListener('click', logout);

$$('[data-page]').forEach(b => {
  b.addEventListener('click', () => goPage(b.dataset.page));
});

$$('[data-action]').forEach(b => {
  b.addEventListener('click', () =>
    simulateWalletAction(
      b.dataset.action === 'add-money' ? 'add' : 'withdraw'
    )
  );
});

$('#mobile-menu').addEventListener('click', () => {
  $('#sidebar').classList.toggle('open');
});

$('#toggle-balance').addEventListener('click', () => {
  balanceVisible = !balanceVisible;
  renderDashboard();
});

$('#lookup-recipient').addEventListener('click', lookupRecipient);

const sampleButton = $('#use-sample');

if (sampleButton) {
  sampleButton.addEventListener('click', () => {
    toast('Enter another registered FundIt user’s account number.');
  });
}

$('#transfer-form').addEventListener('submit', async e => {
  e.preventDefault();

  const button = e.currentTarget.querySelector('button[type="submit"]');
  const originalHTML = button.innerHTML;

  try {
    // Show loading state
    button.disabled = true;
    button.innerHTML = 'Processing...';

    // Allow the browser to display the loading message
    await new Promise(resolve => setTimeout(resolve, 250));

    // Open transfer confirmation modal
    openTransferModal();

  } catch (error) {
    console.error('Transfer error:', error);
    toast('Something went wrong. Please try again.');

  } finally {
    // Restore button
    button.disabled = false;
    button.innerHTML = originalHTML;
  }
});

// Confirm transfer button
$('#confirm-transfer').addEventListener('click', completeTransfer);

$('#close-modal').addEventListener('click', () => {
  $('#confirm-modal').classList.add('hidden');
  pendingTransfer = null;
});

$('#confirm-modal').addEventListener('click', e => {
  if (e.target.id === 'confirm-modal') {
    $('#confirm-modal').classList.add('hidden');
    pendingTransfer = null;
  }
});

$$('[data-copy]').forEach(b => {
  b.addEventListener('click', () => {
    copyText(
      b.dataset.copy === 'bank' ? 'FundIt Demo Bank' : state.account
    );
  });
});

$$('.filter-tab').forEach(b => {
  b.addEventListener('click', () => {
    activeFilter = b.dataset.filter;

    $$('.filter-tab').forEach(x => {
      x.classList.toggle('active', x === b);
    });

    renderTransactions();
  });
});

$('#transaction-search').addEventListener('input', renderTransactions);
$('#export-transactions').addEventListener('click', exportCSV);

// ==========================================
// RESTORE LOGIN WHEN PAGE RELOADS
// ==========================================

async function initializeApp() {
  const token = getToken();

  if (!token) {
    showAuth();
    return;
  }

  try {
    const data = await apiRequest('/auth/me');

    state.user = data.user;

    await loadAccountData();

    showApp();

  } catch (error) {
    clearSession();
    toast('Please log in again.');
  }
}

refreshIcons();
initializeApp();

// FUNDIT PASSWORD SHOW/HIDE
document.addEventListener('click', function (event) {
  const button = event.target.closest('.password-toggle');

  if (!button) return;

  event.preventDefault();
  event.stopPropagation();

  const input = document.getElementById(button.dataset.target);

  if (!input) return;

  const icon = button.querySelector('i');

  if (input.type === 'password') {
    input.type = 'text';
    icon.className = 'ri-eye-off-line';
  } else {
    input.type = 'password';
    icon.className = 'ri-eye-line';
  }
});

