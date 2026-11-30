let refCategoryChart = null;
let activeMonthKey = getInitialMonthKey();
let editExpensesActive = false;

const REF_CATEGORY_CONFIG = [
    { key: "Housing", color: "#2563eb", bg: "#eff6ff", fg: "#2563eb", icon: "fa-house"},
    { key: "Food", color: "#ec4899", bg: "#fdf2f8", fg: "#db2777", icon: "fa-utensils"},
    { key: "Transportation", color: "#8b5cf6", bg: "#f5f3ff", fg: "#7c3aed", icon: "fa-car"},
    { key: "Shopping", color: "#f59e0b", bg: "#fffbeb", fg: "#d97706", icon: "fa-bag-shopping"},
    { key: "Entertainment", color: "#14b8a6", bg: "#f0fdfa", fg: "#0d9488", icon: "fa-film"}
];

function getInitialMonthkey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function stepMonthKey(monthKey, offset) {
    const [y, m] = monthKey.split("-");
    const d = new Date(Number(y), Number(m) - 1 + offset, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthTitle(monthKey) {
    const [y, m] = monthKey.split("-");
    const d = new Date(Number(y), Number(m) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function formatRefMoney(amount, currency) {
    if (typeof formatMoney === "function") {
        return formatMoney(amount, currency);
    }
    const n = Number(amount || 0).toLocaleString("en-Us", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    return `$${n}`;
}

function findCategoryConfig(name) {
    return (
        REF_CATEGORY_CONFIG.find((c) => c.key.toLowerCase() === String(name || "").toLowerCase()) || {
            key: name || "Shopping",
            color: "#64748b",
            bg: "#f1f5f9",
            fg: "#334155",
            icon: "fa-receipt"
        }
    );
}

function getSelectedBudget(state, monthKey) {
    const currentKey = getInitialMonthKey();
    const mapVal = 
        state.monthlyBudgets && typeof state.monthlyBudgets[monthKey] === "number"
            ? Number(state.monthlyBudgets[monthKey] || 0)
            : null;

    if (monthKey === currentKey && typeof state.monthlyBudget === "number") {
        return Number(state.monthlyBudget || 0);
    }
    if (mapVal !== null) {
        return mapVal;
    }
    return Number(state.monthlyBudget || 0);
}

function setSelectedBudget(monthKey, value) {
    const clean = Math.max(0, Number(value) || 0);
    const state = loadState();
    state.monthlyBudgets = state.monthlyBudgets || {};
    state.monthlyBudgets[monthKey] = clean;
    state.monthlyBudget = clean;
    saveState(state);
}

function addBudgetExpense({ title, category, amount, date }) {
    const cleanAmount = Number(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return;

    const state = loadState();
    state.transactions = Array.isArray(state.transactions) ? state.transactions : [];
    state.transactions.unshift({
        id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(title || "Expense").trim(),
        category: String(category || "Shopping").trim(),
        amount: cleanAmount,
        type: "expense",
        date: date || `${activeMonthKey}-01`
    });
    saveState(state);
}

function deleteBudgetExpense(txId) {
    const state = loadState();
    state.transactions = (state.transactions || []).filter((t) => t.id !== txId);
    saveState(state);
}

function drawCategoryDonut(totals, currency) {
    const canvas = document.getElementById("ref-category-chart");
    if (!canvas || typeof Chart === "undefined") return;

    const populated = REF_CATEGORY_CONFIG.filter((c) => (totals[c.key] || 0) > 0);
    const labels = populated.length ? populated.map((c) => c.key) : ["No Expenses"];
    const values = populated.length ? populated.map((c) => totals[c.key]) : [1];
    const colors = populated.length ? populated.map((c) => c.color) : ["#e2e8f0"];

    if (refCategoryChart) {
        refCategoryChart.destroy();
    }

    refCategoryChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels,
            datasets: [
                {
                    data: values,
                    backgroundColor: colors,
                    borderWidth: 0,
                    hoverOffset: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "74%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: populated.length > 0,
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${formatRefMoney(ctx.parsed, currency)}`
                    }
                }
            }
        }
    });
}

function renderRefBudgetPage() {
    if (typeof loadState !== "function") return;

    const state = loadState();
    const currency = state.currency || "XCD";
    const allTransactions = Array.isArray(state.transactions) ? state.transactions : [];

    const monthExpenses = allTransactions.filter((tx) => {
        const isExpense = (tx.type || "expense") === "expense";
        const txMonth =  String(tx.date || "").slice(0, 7) || getInitialMonthKey();
        return isExpense && txMonth === activeMonthKey;
    });

    const budgetLimit = getSelectedBudget(state, activeMonthKey);
    const totalSpent = monthExpenses.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    const remaining = budgetLimit - totalSpent;
    const pctUsed = budgetLimit > 0 ? Math.min(100, Math.round((totalSpent / budgetLimit) * 100)) : 0;

    const titleEl = document.getElementById("ref-month-title");
    const tagEl = document.getElementById("ref-month-tag");
    if (titleEl) titleEl.textContent = formatMonthTitle(activeMonthKey);
    if (tagEl) tagEl.textContent = activeMonthKey === getInitialMonthKey() ? "This Month" : "Selected Month";

    const remEl = document.getElementById("ref-remaining-label");
    const spentEl = document.getElementById("ref-spent-value");
    const budgetEl = document.getElementById("ref-budget-value");
    const barEl = document.getElementById("ref-bar-fill");
    const capInput = document.getElementById("budget-cap-input");

    if (remEl) {
        remEl.textContent = 
        remaining >= 0
            ? `${formatRefMoney(remaining, currency)} remaining`
            : `${formatRefMoney(Math.abs(remaining), currency)} over budget`;
        remEl.style.color = remaining < 0 ? "#dc2626" : "#64748b";
    }
    if (spentEl) spentEl.textContent = formatRefMoney(totalSpent, currency);
    if (budgetEl) budgetEl.textContent = formatRefMoney(budgetLimit, currency);
    if (barEl) {
        barEl.style.width = `${pctUsed}%`;
        barEl.style.background = remaining < 0 ? "#ef4444" : "#22c55e";
    }
    if (capInput) capInput.value = budgetLimit > 0 ? budgetLimit : "";

    const categoryTotals = {};
    REF_CATEGORY_CONFIG.forEach((c) => {
        categoryTotals[c.key] = 0;
    });
    monthExpenses.forEach((tx) => {
        const cfg = findCategoryConfig(tx.category);
        categoryTotals[cfg.key] = (categoryTotals[cfg.key] || 0) + Number(tx.amount || 0);
    });

    drawCategoryDonut(categoryTotals, currency);

    const legendEl = document.getElementById("ref-category-rows");
    if (legendEl) {
        legendEl.innerHTML = REF_CATEGORY_CONFIG.map((cfg) => {
            const val = categoryTotals[cfg.key] || 0;
            return `
                <div class="ref-category-row">
                    <span class="ref-cat-name-wrap">
                        <span class="ref-cat-dot" style="background:${cfg.color};"></span>
                            <span>${cfg.key}</span>
                    </span>
                    <strong class="ref-cat-amount">${formatRefMoney(val, currency)}</strong>
                </div>
            `;
        }).join("")
    }

    const editTextEl = document.getElementById("edit-expenses-text");
    if (editTextEl) {
        editTextEl.textContent = editExpensesActive ? "Done editing" : "Edit or delete expenses";
    }

    const listEl = document.getElementById("ref-breakdown-list");
    if (!listEl) return;

    if (monthExpenses.length === 0) {
        listEl.innerHTML = `<div class="ref-empty-msg">No expenses yet for ${formatMonthTitle(activeMonthKey)}.</div>`;
        return;
    }

    listEl.innerHTML = monthExpenses
        .map((tx) => {
            const cfg = findCategoryConfig(tx.category);
            return `
                <div class="ref-breakdown-item">
                    <div class="ref-item-left">
                        <div class="ref-item-icon" style="background:${cfg.bg}; color:${cfg.fg};">
                            <i class="fa-solid ${cfg.icon}"></i>
                        </div>
                        <div>
                            <div class="ref-item-title">${tx.title}</div>
                            <div class="ref-item-sub">${cfg.key}</div>
                        </div>
                    </div>

                    <div class="ref-item-right">
                        <strong class="ref-item-amount">${formatRefMoney(tx.amount, currency)}</strong>
                        ${
                            editExpensesActive
                                ? `<button type="button" class="ref-deleted-btn" data-remove-expense="${tx.id}" title="Delete expense">
                                    <i class="fa-solid fa-trash"></i>
                                   </button>`
                                : ""
                        }
                    </div>
                </div>
            `;
        })
        .join("");
}

function openExpenseModal(show) {
    const modal = document.getElementById("add-expense-modal");
    if (!modal) return;
    modal.style.display = show ? "flex" : "none";
    if (show) {
        const dateEl = document.getElementById("expense-date-input");
        if (dateEl && !dateEl.value) {
            dateEl.value = `${activeMonthKey}-01`;
        }
        document.getElementById("expense-title-input")?.focus();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    renderRefBudgetPage();

    document.getElementById("prev-month-btn")?.addEventListener("click", () => {
        activeMonthKey = stepMonthKey(activeMonthKey, -1);
        renderRefBudgetPage();
    });

    document.getElementById("next-month-btn")?.addEventListener("click", () => {
        activeMonthKey = stepMonthKey(activeMonthKey, 1);
        renderRefBudgetPage();
    });

    document.getElementById("edit-budget-btn")?.addEventListener("click", () => {
        const form = document.getElementById("budget-cap-form");
        if (!form) return;
        form.style.display = form.style.display === "none" ? "flex" : "none";
    });

    document.getElementById("budget-cap-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = document.getElementById("budget-cap-input")?.value;
        setSelectedBudget(activeMonthKey, val);
        e.currentTarget.style.display = "none";
        renderRefBudgetPage();
    });

    document.getElementById("open-add-expense-btn")?.addEventListener("click", () => {
        openExpenseModal(true);
    });

    ["close-expense-modal-btn", "cancel-expense-modal-btn"].forEach((id) => {
        document.getElementById(id)?.addEventListener("click", () => openExpenseModal(false));
    });

    document.getElementById("add-expense-modal")?.addEventListener("click", (e) => {
        if (e.target === e.currentTarget) openExpenseModal(false);
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") openExpenseModal(false);
    });

    document.getElementById("toggle-edit-expenses-btn")?.addEventListener("click", () => {
        editExpensesActive = !editExpensesActive;
        renderRefBudgetPage();
    });

    document.getElementById("ref-breakdown-list")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-remove-expense]");
        if (!btn) return;
        deleteBudgetExpenses(btn.getAttribute("data-remove-expense"));
        renderRefBudgetPage();
    });

    document.getElementById("add-expense-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        addBudgetExpense({
            title: document.getElementById("expense-title-input")?.value,
            category: document.getElementById("expense-category-input")?.value,
            amount: document.getElementById("expense-amount-input")?.value,
            date: document.getElementById("expense-date-input")?.value
        });
        e.currentTarget.reset();
        openExpenseModal(false);
        renderRefBudgetPage();
    });
});