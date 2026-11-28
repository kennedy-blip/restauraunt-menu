/**
 * Savory Spoon interactive menu & order builder (vanilla JS).
 * Pure client-side behavior paired with Python/Jinja2 static HTML & JSON.
 */

export function formatCurrency(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

export function calculateTotals(orders, taxRate = 0.08) {
  const totalItems = orders.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotal = orders.reduce(
    (sum, entry) => sum + entry.item.price * entry.quantity,
    0
  );
  const tax = subtotal * taxRate;
  const total = subtotal + tax;
  return { totalItems, subtotal, tax, total };
}

export function initMenuApp(doc = document) {
  const dataScript = doc.getElementById('menu-data');
  if (!dataScript) {
    throw new Error('Missing embedded #menu-data JSON payload');
  }

  const menuData = JSON.parse(dataScript.textContent || '{}');
  const taxRate = menuData?.restaurant?.taxRate ?? 0.08;

  const itemsById = new Map();
  for (const category of menuData.categories || []) {
    for (const item of category.items || []) {
      itemsById.set(item.id, item);
    }
  }

  /** @type {Array<{ item: any, quantity: number }>} */
  let orders = [];
  let isDrawerOpen = false;
  let lastOrderSummary = null;

  const categoryButtons = Array.from(doc.querySelectorAll('[data-category-btn]'));
  const categoryPanels = Array.from(doc.querySelectorAll('[data-category-panel]'));
  const orderPanel = doc.getElementById('order-panel');
  const orderCloseBtn = doc.getElementById('order-close-btn');
  const orderItemCount = doc.getElementById('order-item-count');
  const orderEmptyState = doc.getElementById('order-empty-state');
  const orderConfirmation = doc.getElementById('order-confirmation');
  const orderItemsList = doc.getElementById('order-items-list');
  const orderFooter = doc.getElementById('order-footer');
  const orderSubtotal = doc.getElementById('order-subtotal');
  const orderTax = doc.getElementById('order-tax');
  const orderTotal = doc.getElementById('order-total');
  const placeOrderBtn = doc.getElementById('place-order-btn');
  const clearOrderBtn = doc.getElementById('clear-order-btn');
  const mobileCartToggle = doc.getElementById('mobile-cart-toggle');
  const mobileCartBadge = doc.getElementById('mobile-cart-badge');
  const mobileBackdrop = doc.getElementById('mobile-order-backdrop');

  function setActiveCategory(categoryId) {
    for (const btn of categoryButtons) {
      const isMatch = btn.getAttribute('data-category-btn') === categoryId;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    }
    for (const panel of categoryPanels) {
      const isMatch = panel.getAttribute('data-category-panel') === categoryId;
      panel.hidden = !isMatch;
    }
  }

  function setDrawerOpen(open) {
    isDrawerOpen = Boolean(open);
    if (orderPanel) {
      orderPanel.classList.toggle('is-open', isDrawerOpen);
    }
    if (mobileBackdrop) {
      mobileBackdrop.hidden = !isDrawerOpen;
    }
    if (mobileCartToggle) {
      mobileCartToggle.setAttribute('aria-expanded', isDrawerOpen ? 'true' : 'false');
    }
  }

  function addToOrder(itemId) {
    const item = itemsById.get(itemId);
    if (!item) return;

    lastOrderSummary = null;
    const existing = orders.find((entry) => entry.item.id === itemId);
    if (existing) {
      existing.quantity += 1;
    } else {
      orders.push({ item, quantity: 1 });
    }
    renderOrders();
  }

  function updateQuantity(itemId, delta) {
    orders = orders
      .map((entry) =>
        entry.item.id === itemId
          ? { ...entry, quantity: entry.quantity + delta }
          : entry
      )
      .filter((entry) => entry.quantity > 0);
    renderOrders();
  }

  function clearOrder() {
    orders = [];
    lastOrderSummary = null;
    renderOrders();
  }

  function placeOrder() {
    if (orders.length === 0) return;
    const { totalItems, total } = calculateTotals(orders, taxRate);
    lastOrderSummary = { totalItems, total };
    orders = [];
    renderOrders();
  }

  function syncCardBadges() {
    const quantityById = new Map(orders.map((entry) => [entry.item.id, entry.quantity]));
    const cards = doc.querySelectorAll('[data-item-id]');
    for (const card of cards) {
      const itemId = card.getAttribute('data-item-id');
      const qty = quantityById.get(itemId) || 0;
      card.classList.toggle('is-selected', qty > 0);
      const badge = card.querySelector(`[data-item-qty-badge="${itemId}"]`);
      if (badge) {
        badge.textContent = String(qty);
        badge.hidden = qty === 0;
      }
    }
  }

  function renderOrders() {
    const { totalItems, subtotal, tax, total } = calculateTotals(orders, taxRate);

    if (orderItemCount) {
      orderItemCount.textContent = `${totalItems} item${totalItems !== 1 ? 's' : ''}`;
    }

    if (mobileCartBadge && mobileCartToggle) {
      mobileCartBadge.textContent = String(totalItems);
      mobileCartBadge.hidden = totalItems === 0;
      mobileCartToggle.classList.toggle('has-items', totalItems > 0);
    }

    if (orderConfirmation) {
      if (lastOrderSummary) {
        orderConfirmation.hidden = false;
        orderConfirmation.textContent = `Order placed! ${lastOrderSummary.totalItems} item${
          lastOrderSummary.totalItems !== 1 ? 's' : ''
        } confirmed for ${formatCurrency(lastOrderSummary.total)}.`;
      } else {
        orderConfirmation.hidden = true;
        orderConfirmation.textContent = '';
      }
    }

    const isEmpty = orders.length === 0;
    if (orderEmptyState) {
      orderEmptyState.hidden = !isEmpty || Boolean(lastOrderSummary);
    }
    if (orderItemsList) {
      orderItemsList.hidden = isEmpty;
      orderItemsList.innerHTML = '';

      for (const entry of orders) {
        const row = doc.createElement('div');
        row.className = 'order-item-row';
        row.setAttribute('data-order-item-id', entry.item.id);

        const img = doc.createElement('img');
        img.src = entry.item.image;
        img.alt = entry.item.name;
        img.className = 'order-item-img';

        const meta = doc.createElement('div');
        meta.className = 'order-item-meta';

        const title = doc.createElement('h4');
        title.className = 'order-item-name';
        title.textContent = entry.item.name;

        const price = doc.createElement('p');
        price.className = 'order-item-price';
        price.textContent = formatCurrency(entry.item.price * entry.quantity);

        meta.append(title, price);

        const controls = doc.createElement('div');
        controls.className = 'order-qty-controls';

        const decBtn = doc.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'qty-btn qty-btn--dec';
        decBtn.setAttribute('aria-label', `Decrease quantity of ${entry.item.name}`);
        decBtn.setAttribute('data-qty-dec', entry.item.id);
        decBtn.textContent = '−';
        decBtn.addEventListener('click', () => updateQuantity(entry.item.id, -1));

        const qtySpan = doc.createElement('span');
        qtySpan.className = 'qty-value';
        qtySpan.setAttribute('data-order-qty', entry.item.id);
        qtySpan.textContent = String(entry.quantity);

        const incBtn = doc.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'qty-btn qty-btn--inc';
        incBtn.setAttribute('aria-label', `Increase quantity of ${entry.item.name}`);
        incBtn.setAttribute('data-qty-inc', entry.item.id);
        incBtn.textContent = '+';
        incBtn.addEventListener('click', () => updateQuantity(entry.item.id, 1));

        controls.append(decBtn, qtySpan, incBtn);
        row.append(img, meta, controls);
        orderItemsList.append(row);
      }
    }

    if (orderFooter) {
      orderFooter.hidden = isEmpty;
    }
    if (orderSubtotal) orderSubtotal.textContent = formatCurrency(subtotal);
    if (orderTax) orderTax.textContent = formatCurrency(tax);
    if (orderTotal) orderTotal.textContent = formatCurrency(total);

    syncCardBadges();
  }

  for (const btn of categoryButtons) {
    btn.addEventListener('click', () => {
      const catId = btn.getAttribute('data-category-btn');
      if (catId) setActiveCategory(catId);
    });
  }

  for (const addBtn of doc.querySelectorAll('[data-add-item]')) {
    addBtn.addEventListener('click', () => {
      const itemId = addBtn.getAttribute('data-add-item');
      if (itemId) addToOrder(itemId);
    });
  }

  if (clearOrderBtn) {
    clearOrderBtn.addEventListener('click', clearOrder);
  }
  if (placeOrderBtn) {
    placeOrderBtn.addEventListener('click', placeOrder);
  }
  if (mobileCartToggle) {
    mobileCartToggle.addEventListener('click', () => setDrawerOpen(!isDrawerOpen));
  }
  if (orderCloseBtn) {
    orderCloseBtn.addEventListener('click', () => setDrawerOpen(false));
  }
  if (mobileBackdrop) {
    mobileBackdrop.addEventListener('click', () => setDrawerOpen(false));
  }

  renderOrders();

  return {
    setActiveCategory,
    addToOrder,
    updateQuantity,
    clearOrder,
    placeOrder,
    setDrawerOpen,
    getOrders: () => orders.map((entry) => ({ ...entry })),
  };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initMenuApp(document));
  } else {
    initMenuApp(document);
  }
}
