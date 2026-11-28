import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { calculateTotals, formatCurrency, initMenuApp } from '../static/js/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MENU_JSON_PATH = path.resolve(__dirname, '../data/menu.json');

class MockClassList {
  constructor(initial = []) {
    this.set = new Set(initial);
  }
  add(...names) {
    for (const n of names) this.set.add(n);
  }
  remove(...names) {
    for (const n of names) this.set.delete(n);
  }
  toggle(name, force) {
    if (force === undefined) {
      if (this.set.has(name)) {
        this.set.delete(name);
        return false;
      }
      this.set.add(name);
      return true;
    }
    if (force) {
      this.set.add(name);
      return true;
    }
    this.set.delete(name);
    return false;
  }
  contains(name) {
    return this.set.has(name);
  }
}

class MockElement {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.attrs = new Map(Object.entries(attrs));
    this.classList = new MockClassList(
      attrs.class ? attrs.class.split(/\s+/).filter(Boolean) : []
    );
    this.children = [];
    this.listeners = new Map();
    this.hidden = Boolean(attrs.hidden);
    this.textContent = '';
    this.src = attrs.src || '';
    this.alt = attrs.alt || '';
    this.type = attrs.type || '';
  }

  set className(value) {
    this.classList = new MockClassList(String(value).split(/\s+/).filter(Boolean));
  }
  get className() {
    return Array.from(this.classList.set).join(' ');
  }

  set innerHTML(val) {
    if (val === '') {
      this.children = [];
      this.textContent = '';
    }
  }

  setAttribute(k, v) {
    this.attrs.set(k, String(v));
  }
  getAttribute(k) {
    return this.attrs.has(k) ? this.attrs.get(k) : null;
  }

  append(...nodes) {
    for (const n of nodes) {
      this.children.push(n);
    }
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  click() {
    for (const fn of this.listeners.get('click') || []) {
      fn({ target: this, currentTarget: this });
    }
  }

  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (matchesSelector(child, selector)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function matchesSelector(el, selector) {
  const exactAttr = selector.match(/^\[([a-zA-Z0-9_-]+)="([^"]+)"\]$/);
  if (exactAttr) {
    return el.getAttribute(exactAttr[1]) === exactAttr[2];
  }
  const hasAttr = selector.match(/^\[([a-zA-Z0-9_-]+)\]$/);
  if (hasAttr) {
    return el.getAttribute(hasAttr[1]) !== null;
  }
  return false;
}

function createMockDocument(menuPayload) {
  const root = new MockElement('div');
  const byId = new Map();

  const register = (id, el) => {
    el.setAttribute('id', id);
    byId.set(id, el);
    root.append(el);
    return el;
  };

  const menuScript = register('menu-data', new MockElement('script', { type: 'application/json' }));
  menuScript.textContent = JSON.stringify(menuPayload);

  menuPayload.categories.forEach((cat, idx) => {
    const btn = new MockElement('button', {
      'data-category-btn': cat.id,
      'aria-selected': idx === 0 ? 'true' : 'false',
      class: idx === 0 ? 'category-btn is-active' : 'category-btn',
    });
    root.append(btn);

    const panel = new MockElement('section', {
      'data-category-panel': cat.id,
      hidden: idx !== 0,
    });
    root.append(panel);

    for (const item of cat.items) {
      const card = new MockElement('article', { 'data-item-id': item.id });
      const badge = new MockElement('div', { 'data-item-qty-badge': item.id, hidden: true });
      const addBtn = new MockElement('button', { 'data-add-item': item.id });
      card.append(badge, addBtn);
      panel.append(card);
    }
  });

  register('order-panel', new MockElement('aside', { class: 'order-aside' }));
  register('order-close-btn', new MockElement('button'));
  register('order-item-count', new MockElement('p'));
  register('order-empty-state', new MockElement('div'));
  register('order-confirmation', new MockElement('div', { hidden: true }));
  register('order-items-list', new MockElement('div', { hidden: true }));
  register('order-footer', new MockElement('div', { hidden: true }));
  register('order-subtotal', new MockElement('span'));
  register('order-tax', new MockElement('span'));
  register('order-total', new MockElement('span'));
  register('place-order-btn', new MockElement('button'));
  register('clear-order-btn', new MockElement('button'));
  register('mobile-cart-toggle', new MockElement('button'));
  register('mobile-cart-badge', new MockElement('span', { hidden: true }));
  register('mobile-order-backdrop', new MockElement('div', { hidden: true }));

  return {
    getElementById: (id) => byId.get(id) || null,
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    querySelector: (sel) => root.querySelector(sel),
    createElement: (tag) => new MockElement(tag),
  };
}

test('calculateTotals and formatCurrency match original 8% tax math', () => {
  assert.equal(formatCurrency(14.99), '$14.99');
  const totals = calculateTotals(
    [
      { item: { price: 14.99 }, quantity: 2 },
      { item: { price: 12.99 }, quantity: 1 },
    ],
    0.08
  );
  assert.equal(totals.totalItems, 3);
  assert.ok(Math.abs(totals.subtotal - 42.97) < 1e-9);
  assert.ok(Math.abs(totals.tax - 42.97 * 0.08) < 1e-9);
  assert.ok(Math.abs(totals.total - 42.97 * 1.08) < 1e-9);
  assert.equal(formatCurrency(totals.subtotal), '$42.97');
  assert.equal(formatCurrency(totals.tax), '$3.44');
  assert.equal(formatCurrency(totals.total), '$46.41');
});

test('category switching, order builder, +/- controls, clear, place order, and mobile drawer', () => {
  const menuPayload = JSON.parse(fs.readFileSync(MENU_JSON_PATH, 'utf-8'));
  const doc = createMockDocument(menuPayload);
  const api = initMenuApp(doc);

  // Initial state: appetizers visible, others hidden, empty order
  assert.equal(doc.querySelector('[data-category-panel="appetizers"]').hidden, false);
  assert.equal(doc.querySelector('[data-category-panel="pizza"]').hidden, true);
  assert.equal(doc.getElementById('order-item-count').textContent, '0 items');
  assert.equal(doc.getElementById('order-empty-state').hidden, false);
  assert.equal(doc.getElementById('order-footer').hidden, true);

  // Click Pizza category tab
  doc.querySelector('[data-category-btn="pizza"]').click();
  assert.equal(doc.querySelector('[data-category-panel="appetizers"]').hidden, true);
  assert.equal(doc.querySelector('[data-category-panel="pizza"]').hidden, false);
  assert.equal(
    doc.querySelector('[data-category-btn="pizza"]').getAttribute('aria-selected'),
    'true'
  );

  // Add Margherita ($16.99) twice via card button
  const addPizzaBtn = doc.querySelector('[data-add-item="pizza-1"]');
  addPizzaBtn.click();
  addPizzaBtn.click();

  assert.equal(doc.getElementById('order-item-count').textContent, '2 items');
  assert.equal(doc.getElementById('order-empty-state').hidden, true);
  assert.equal(doc.getElementById('order-footer').hidden, false);
  assert.equal(doc.getElementById('order-subtotal').textContent, '$33.98');
  assert.equal(doc.getElementById('order-tax').textContent, '$2.72');
  assert.equal(doc.getElementById('order-total').textContent, '$36.70');

  const pizzaCard = doc.querySelector('[data-item-id="pizza-1"]');
  assert.equal(pizzaCard.classList.contains('is-selected'), true);
  assert.equal(doc.querySelector('[data-item-qty-badge="pizza-1"]').textContent, '2');
  assert.equal(doc.querySelector('[data-item-qty-badge="pizza-1"]').hidden, false);
  assert.equal(doc.getElementById('mobile-cart-badge').textContent, '2');
  assert.equal(doc.getElementById('mobile-cart-badge').hidden, false);

  // Increment via + button in order panel
  doc.querySelector('[data-qty-inc="pizza-1"]').click();
  assert.equal(doc.getElementById('order-item-count').textContent, '3 items');
  assert.equal(doc.getElementById('order-subtotal').textContent, '$50.97');

  // Decrement down to 0 removes item cleanly
  doc.querySelector('[data-qty-dec="pizza-1"]').click();
  doc.querySelector('[data-qty-dec="pizza-1"]').click();
  doc.querySelector('[data-qty-dec="pizza-1"]').click();
  assert.equal(api.getOrders().length, 0);
  assert.equal(doc.getElementById('order-empty-state').hidden, false);
  assert.equal(pizzaCard.classList.contains('is-selected'), false);
  assert.equal(doc.querySelector('[data-item-qty-badge="pizza-1"]').hidden, true);

  // Add Crispy Calamari ($14.99) and test Clear Order
  doc.querySelector('[data-add-item="app-1"]').click();
  assert.equal(doc.getElementById('order-item-count').textContent, '1 item');
  doc.getElementById('clear-order-btn').click();
  assert.equal(doc.getElementById('order-item-count').textContent, '0 items');
  assert.equal(doc.getElementById('order-empty-state').hidden, false);

  // Add item and Place Order
  doc.querySelector('[data-add-item="app-1"]').click();
  doc.getElementById('place-order-btn').click();
  assert.equal(api.getOrders().length, 0);
  assert.equal(doc.getElementById('order-confirmation').hidden, false);
  assert.match(doc.getElementById('order-confirmation').textContent, /Order placed! 1 item confirmed for \$16\.19\./);

  // Mobile drawer toggle & close
  doc.getElementById('mobile-cart-toggle').click();
  assert.equal(doc.getElementById('order-panel').classList.contains('is-open'), true);
  assert.equal(doc.getElementById('mobile-order-backdrop').hidden, false);
  doc.getElementById('order-close-btn').click();
  assert.equal(doc.getElementById('order-panel').classList.contains('is-open'), false);
  assert.equal(doc.getElementById('mobile-order-backdrop').hidden, true);
});
