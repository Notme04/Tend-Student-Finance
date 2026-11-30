const STORAGE_KEY = "tendStudentFinanceState_v1";
let budgetChartInsance = null;

const defaultState = {
    currency: "XCD",
    monthlyBudget: 0,
    categories: [],
    goals: [],
    transactions: [],
};

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
            return structuredClone(defaultState);
        }
        return { ...structuredClone(defaultState), ...JSON.parse(raw) };
    }   catch (err) {
        console.error("Failed to load saved state:", err);
        return structureClone (defaultState);
    }
}

function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatMoney(amount, currency = "XCD") {
    const localeMap = {
        XCD: "en-XC",
        USD: "en-US",
        BBD: "en-BB",
    };
    return new Intl.NumberFormat(localeMap[currency] || "en-US", {
        style: "currency",
        currency: currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(amount) || 0);
}

function getMonthProgress(now = new Date()) {
    const year = now.getFullYear();
    const monthIndex = now.getMonth();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const currentDays = now.getDate();
    const percentComplete = Math.round((currentDay / totalDays) * 100);

    return {
        currentDay,
        totalDays,
        percentComplete
    };
}

function updateTopCards(state) {
    const { currency, monthlyBudget, transactions, goals} = state;

    //1. Savings total from user's "savings" entries
    const totalSavings = transactions
        .filter((t) => t.type === "savings")
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    //2. Expenses total & remaining budget from user's monthly budget
    const totalExpenses = transactions
        .filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const remainingBudget = Number(monthlyBudget || 0) - totalExpenses;

    //3. Goal completion percentage across user's goals
    const totalGoalSaved = goals.reduce((sum, g) => sum + Number(g.saved || 0), 0);
    const totalGoalTarget = goals.reduce((sum, g) => sum + Number(g.target || 0), 0);
    const goalPercent =
        totalGoalTarget > 0
            ? Math.min(100, Math.round((totalGoalSaved / totalGoalTarget) * 100))
            : 0;
        const completedGoals = goals.filter((g) => Number(g.saved) >= Number(g.target)).length;

    //4. Real calendar date progress
    const monthInfo = getMonthProgress(new Date());

    //Apply to DOM
    const savingsEl = document.getElementById("card-savings-value");
    const budgetEl = document.getElementById("card-budget-value");
    const budgetSubEl = document.getElementById("card-budget-sub");
    const infoEl = document.getElementById("card-info-value");
    const infoSubEl = document.getElementById("card-info-sub");
    const monthDayEl = document.getElementById("card-month-day");
    const monthBarEl = document.getElementById("card-month-bar");
    const monthSubEl = document.getElementById("card-month-sub");
    const footerCurrencyEl = document.getElementById("footer-currency");

    if (savingsEl) savingsEl.textContent = formatMoney(totalSavings, currency);
    if (budgetEl) budgetEl.textContent = formatMoney(remainingBudget, currency);
    if (budgetSubEl) {
        budgetSubEl.textContent = 
            monthlyBudget > 0
            ? `${formatMoney(totalExpenses, currency)} spent of ${formatMoney(monthlyBudget, currency)}`
            : "No budget set yet"
    }
    if (infoEl) infoEl.textContent = `${goalPercent}%`;
    if (infoSubEl) {
        infoSubEl.textContent =
            goals.length > 0
                ? `${completedGoals} of ${goals.length} goals reached`
                : "0 active goals"
    }
    if (monthDayEl) {
        monthDayEl.textContent = `Day ${monthInfo.currentDay} of ${monthInfo.totalDays}`;
    }
    if (monthBarEl) monthBarEl.style.width = `${monthInfo.percentComplete}%`;
    if (monthSubEl) {
        monthSubEl.textContent = `Calendar month ${monthInfo.percentComplete}% complete`;
    }
    if (footerCurrencyEl) footerCurrencyEl.textContent = `Currency: ${currency}`;
}

function renderRecentActivity(state) {
    const listEl = document.getElementById("recent-activity-list");
    if (!listEl) return;

    const latest = [...state.transactions]
        .sort((a,b) => new Date(b.date) - new Date(a.date))
        .slice(0, 4)

    if (latest.length === 0) {
        listEl.innerHTML = `
        <li class="activity-item">
            <div>
                <strong>No entries yet</strong>
                <small>Add an expense or savings entry to see activity here</small>
            </div>
        </li>
        `;
        return;
    }

    listEl.innerHTML = latest
        .map((item) => {
            const isIncome = item.type === "savings";
            const sign = isIncome ? "+" : "-";
            const amountClass = isIncome ? "amount-income" : "amount-expense";
            return `
                <li class="activity-item">
                    <div>
                        <strong>${item.title}</strong>
                        <small>${item.catgory} - $${item.date}</small>
                    </div>
                </li>
            `;
        })
        .join("");
}

function renderBudgetChart(state) {
    const canvas = document.getElementById("budgetPierChart");
    if (!canvas || typeof Chart === "undefined") return;

    // Automatically group totals by whatever categories the user has entered
    const categoryTotals = {};
    state.transactions.forEach((t) => {
        const cat = (t.category || "Undergorized").trim();
        categoryTotal[cat] = (categoryTotals[cat] || 0) + Number(t.amount || 0);
    });

    const userLabels = Object.keys(categoryTotals);
    const userValues = Object.values(categoryTotals);
    const hasData = userValues.some((v) => v > 0);

    const palette = [
        "#10b981",
        "#3b82f6",
        "#a855f7",
        "#f97316",
        "#ec4899",
        "#14b8a6",
        "#eab308",
        "#6366f1",
    ];

    const chartLabels = hasData ? userLabels : ["No data entered yet"];
    const chartValues = hasData ? userValues : [1];
    const chartColors = hasData
        ? userLabels.map((_, i) => palette[i % palette.length])
        : ["#e2e8f0"];

    if (budgetChartInstances) {
        budgetChartInstances.destroy();
    }

    budgetChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: chartLabels,
            datasets: [
                {
                    data: chartValues,
                    backgroundColor: chartColors,
                    borderWidth: 2,
                    borderColor: "#ffffff"
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: falce,
            plugins: {
                legend: {
                    position: "right",
                    labels: {
                        boxWidth: 12,
                        padding: 16,
                        font: { family: "Inter", size: 13}
                    }
                },
                tooltip: {
                    enabled: hasData
                }
            }
        }
    });
}

//Functions our upcoming forms will call when the user submits info
function setUserBudget(amount, currency) {
    const state = loadState();
    state.monthlyBudget = Number(amount) || 0;
    if (currency) state.currency = currency;
    saveState(state);
    refreshDashboard(state);
}

function addEntry(entry) {
    const state = loadState();
    const categoryName = (entry.category || "General").trim();

    if (!state.categories.includes(categoryName)) {
        state.categories.push(categoryName);
    }

    state.transactions.push({
        id: `t_${Date.now()}`,
        title: entry.title, //expense or savings
        category: categoryName,
        amount: Number(entry.amount) || 0,
        date: entry.date || new Date().toISOString().slice(0, 10)
    });

    saveState(state);
    refreshDashboard(state);
}

function addGoal(goal) {
    const state = loadState();
    state.goals.push({
        id: `g_${Date.now()}`,
        title: goal.title,
        saved: Number(goal.saved) || 0,
        target: Number(goal.target) || 0
    });
    saveState(state);
    refreshDashboard(state);
}

function refreshDashboard() {
    if (typeof loadState !== "function") return;

    const state = loadState();
    const currency = state.currency || "XCD";
    const goals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];

    const fmt = (val) =>
        typeof formatMoney === "function"
        ? formatMoney(val, currency)
        : `${currency} $${Number(val || 0).toFixed(2)}`;

    //1. Update Savings Card from state.savingsGoals
    const totalSaved = goals.reduce((sum, g) => sum + Number(g.currentAmount || 0), 0);
    const totalTarget = goals.reduce((sum, g) => sum + Number(g.targetAmount || 0), 0);

    const savingsValEl = document.getElementById("card-savings-value");
    const savingsSubEl = document.getElementById("card-savings-sub");

    if (savingsValEl) savingsValEl.textContent = fmt(totalSaved);
    
    if (savingsSubEl) {
        savingsSubEl.textContent =
            goals.length > 0
            ? `${goals.length} plan${goals.length === 1 ? "" : "s"} of ${fmt(totalTarget)}`
            : "0 saving plans";
    }

    //2. Update Budgeting card 
    const monthlyBudget = Number(state.monthlyBudget || 0);
    const transactions = Array.isArray(state.transactions) ? state.transactions : [];
    const totalExpenses = transactions
        .filter((t) => (t.type || "expense") === "expense")
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const totalIncome = transactions
        .filter((t) => t.type === "income")
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const remainingBudget = monthlyBudget + totalIncome - totalExpenses;

    const budgetValEl = document.getElementById("card-budget-value");
    const budgetSubEl = document.getElementById("card-budget-sub");

    if (budgetValEl) budgetValEl.textContent = fmt(remainingBudget);
    if (budgetSubEl) budgetSubEl.textContent = `Remaining of ${fmt(monthlyBudget)} budget`;
    

   // 3. Update Month Card dynamically
    const now = new Date();
    const dayOfMonth = now.getDate();
    const totalDaysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthPct = Math.min(100, Math.round((dayOfMonth / totalDaysInMonth) * 100));

    const monthDayEl = document.getElementById("card-month-day");
    const monthBarEl = document.getElementById("card-month-bar");
    const monthSubEl = document.getElementById("card-month-sub");

    if (monthDayEl) monthDayEl.textContent = `Day ${dayOfMonth} of ${totalDaysInMonth}`;
    if (monthBarEl) monthBarEl.style.width = `${monthPct}%`;
    if (monthSubEl) monthSubEl.textContent = `Calendar month ${monthPct}% complete`;

    //4. Render Saving plans in bottom dashboard
    const bottomGoalsEl = document.getElementById("dashboard-goals-list");
    if (bottomGoalsEl) {
        if (goals.length === 0) {
            bottomGoalsEl.innerHTML = `<p style="color: #64748b; font-size: 14px;">No savings plan yet. Add one in the Savings tab.</p>`;
        } else {
            bottomGoalsEl.innerHTML = goals
            .map((goal) => {
                const current = Number(goal.currentAmount || 0);
                const target = Math.max(Number(goal.targetAmount || 0), 0.01);
                const pct = Math.min(100, Math.round((current / target) * 100));
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #e2e8f0;">
                        <div>
                            <strong style="display:block; color:#0f172a;">${goal.name}</strong>
                            <small style="color:#64748b;">${fmt(current)} / ${fmt(goal.targetAmount)}</small>
                        </div>
                        <span style="font-weight:600; color:#4d7c0f;">${pct}%</span>
                    </div>
                `;   
            }) 
            .join("");  
        }
    }

    // 5. Render recent transactions if #dashboard-activity-list exists
    const bottomActivityEl = document.getElementById("dashboard-activity-list");
    if (bottomActivityEl) {
        if (transactions.length === 0) {
            bottomActivityEl.innerHTML = `<p style="color: #64748b; font-size: 14px;">No recent activity yet.</p>`;
        }   else {
            bottomActivityEl.innerHTML = transactions
                .slice(0, 5)
                .map((tx) => {
                    const isIncome = tx.type === "income";
                    const sign = isIncome ? "+" : "-";
                    const color = isIncome ? "#16a34a" : "#dc2626";
                    return `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid #e2e8f0;">
                        <div>
                            <strong style="display:block; color:#0f172a;">${tx.title}</strong>
                            <small style="color:#64748b;">${tx.category || "General"} &bull; ${tx.date || ""}</small>
                        </div>
                        <strong style="color:${color};">${sign}${fmt(tx.amount)}</strong>
                        </div>
                    `;
                })
                .join("");
        }
    }

    renderDashboardBottom(state);
}


function initNavigationHelpers() {
    const currentFile = window.location.pathname.split("/").pop() || "index.html";
    const currentHash = window.location.hash;

    document.querySelectorAll(".sidebar .nav-item").forEach((link) => {
        const href = link.getAttribute("href") || "";
        const [hrefPath, hrefHash] = href.split("#");
        const hrefFile = (hrefPath || "").split("/").pop();

        link.classList.remove("active");

        const fileMatches = hrefFile === currentFile;
        const hashMatches = currentHash ? `#${hrefHash}` === currentHash : !hrefHash;

        if (fileMatches && hashMatches) {
            link.classList.add("active");
        }
    });

    if (currentHash) {
        const targetEl = document.querySelector(currentHash);
        if (targetEl) {
            setTimeout(() => {
                targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 120);
        }
    }
}

function addSavingsGoal({ name, category = "General", targetAmount, currentAmount = 0, dueDate = "" }) {
  const state = loadState();
  state.savingsGoals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];
  state.savingsGoals.push({
    id: `goal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(name || "").trim(),
    category: String(category || "General").trim(),
    targetAmount: Number(targetAmount) || 0,
    currentAmount: Number(currentAmount) || 0,
    dueDate: dueDate || ""
  });
  saveState(state);
}

function depositToSavingsGoal(goalId, amount) {
  const deposit = Number(amount);
  if (!Number.isFinite(deposit) || deposit <= 0) return;

  const state = loadState();
  state.savingsGoals = (state.savingsGoals || []).map((goal) => {
    if (goal.id !== goalId) return goal;
    return {
      ...goal,
      currentAmount: Number(goal.currentAmount || 0) + deposit
    };
  });
  saveState(state);
}

function deleteSavingsGoal(goalId) {
    const state = loadState();
    state.savingsGoals = (state.savingsGoals || []).filter((g) => g.id !== goalId);
    saveState(state);
}

function triggerDashboardRefresh() {
  if (typeof refreshDashboard === "function") {
    refreshDashboard();
  }
}

document.addEventListener("DOMContentLoaded", triggerDashboardRefresh);
window.addEventListener("focus", triggerDashboardRefresh);
window.addEventListener("pageshow", triggerDashboardRefresh);


function setMonthlyBudget(amount) {
    const state = loadState();
    state.monthlyBudget = Math.max(0, Number(amount) || 0);
    saveState(state);
}

function addTransaction({ title, amount, type = "expense", category = "General", date = ""}) {
    const cleanAmount = Number(amount);
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) return; 

    const state = loadState();
    state.transactions = Array.isArray(state.transactions) ? state.transactions : [];
    state.transactions.unshift({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: String(title || "Untitled").trim(),
        amount: cleanAmount,
        type: type === "income" ? "income" : "expense",
        category: String(category || "General").trim(),
        date: date || new Date().toISOString().split("T")[0]
    });
    saveState(state);
}

function deleteTransaction(txId) {
    const state = loadState();
    state.transactions = (state.transactions || []).filter((tx) => tx.id !== txId);
    saveState(state);
}

function syncCurrencyFooter() {
    if (typeof loadState !== "function") return;
    const state = loadState();
    const currency = state.currency || "XCD";
    document.querySelectorAll("#footer-currency, .footer-currency").forEach((el) => {
        el.textContent = `Currency: ${currency}`;
    });
}

function updateCurrencyFooter() {
    if (typeof loadState !== "function") return;
    const state = loadState();
    const currency = state.currency || "XCD";
    const footerCurrencyEl = document.getElementById("footer-currency");
    if (footerCurrencyEl) {
        footerCurrencyEl.textContent = `Currency: ${currency}`;
    }
}

document.addEventListener("DOMContentLoaded", updateCurrencyFooter);

function recordSavingsDeposit(goalId, amount, dateStr = "") {
    const clean = Number(amount);
    if (!Number.isFinite(clean) || clean <= 0) return;

    const state = loadState();
    state.savingsDeposits = Array.isArray(state.savingsDeposits) ? state.savingsDeposits : [];
    state.savingsDeposits.push({
        id: `dep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        goalId,
        amount: clean,
        date: dateStr || new Date().toISOString().split("T")[0]
    });
    saveState(state);
}

let dashboardPieChart = null;

function renderDashboardBottom(state) {
  const currency = state.currency || "XCD";
  const fmt = (val) =>
    typeof formatMoney === "function"
      ? formatMoney(val, currency)
      : `$${Number(val || 0).toFixed(2)}`;

  const transactions = Array.isArray(state.transactions) ? state.transactions : [];
  const goals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];

  // 1. Render Spending Breakdown Doughnut Chart into #budgetPieChart
  const canvas = document.getElementById("budgetPieChart");
  if (canvas && typeof Chart !== "undefined") {
    const categoryTotals = {};
    transactions
      .filter((t) => (t.type || "expense") === "expense")
      .forEach((t) => {
        const cat = (t.category || "General").trim();
        categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(t.amount || 0);
      });

    const labels = Object.keys(categoryTotals);
    const values = Object.values(categoryTotals);
    const hasData = values.some((v) => v > 0);
    const palette = ["#2563eb", "#ec4899", "#8b5cf6", "#f59e0b", "#14b8a6", "#64748b"];

    if (dashboardPieChart) {
      dashboardPieChart.destroy();
    }

    dashboardPieChart = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: hasData ? labels : ["No expenses yet"],
        datasets: [
          {
            data: hasData ? values : [1],
            backgroundColor: hasData
              ? labels.map((_, i) => palette[i % palette.length])
              : ["#e2e8f0"],
            borderColor: "#ffffff",
            borderWidth: hasData && labels.length > 1 ? 6 : 0,
            borderRadius: hasData ? 20 : 0,
            spacing: hasData && labels.length > 1 ? 6 : 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "76%",
        plugins: {
          legend: {
            position: "right",
            labels: {
              boxWidth: 12,
              padding: 16
            }
          },
          tooltip: {
            enabled: hasData,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${fmt(ctx.parsed)}`
            }
          }
        }
      }
    });
  }

  // 2. Render Recent Activity & Goals into #recent-activity-list
  const listEl = document.getElementById("recent-activity-list");
  if (!listEl) return;

  const txItems = [...transactions]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 4)
    .map((tx) => {
      const isIncome = tx.type === "income";
      return `
        <li class="activity-item" style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <strong>${tx.title}</strong>
            <small>${tx.category || "General"} &bull; ${tx.date || ""}</small>
          </div>
          <strong style="color:${isIncome ? "#16a34a" : "#dc2626"};">
            ${isIncome ? "+" : "-"}${fmt(tx.amount)}
          </strong>
        </li>
      `;
    });

  const goalItems = goals.slice(0, 3).map((g) => {
    const current = Number(g.currentAmount || 0);
    const target = Math.max(Number(g.targetAmount || 0), 0.01);
    const pct = Math.min(100, Math.round((current / target) * 100));
    return `
      <li class="activity-item" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong>${g.name}</strong>
          <small>Savings Goal &bull; ${fmt(current)} of ${fmt(g.targetAmount)}</small>
        </div>
        <strong style="color:#16a34a;">${pct}%</strong>
      </li>
    `;
  });

  const allItems = [...txItems, ...goalItems];

  if (allItems.length === 0) {
    listEl.innerHTML = `
      <li class="activity-item">
        <div>
          <strong>No entries yet</strong>
          <small>Add an expense or savings entry to see activity here</small>
        </div>
      </li>
    `;
  } else {
    listEl.innerHTML = allItems.join("");
  }
}