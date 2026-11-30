let calMonthKey = getCalCurrentMonthKey();

function getCalCurrentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function shiftCalMonth(monthKey, delta) {
    const [y, m] = monthKey.split("-");
    const d = new Date(Number(y), Number(m) - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatCalMonthTitle(monthKey) {
    const [y, m] = monthKey.split("-");
    const d = new Date(Number(y), Number(m) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function formatShortDayMoney(amount, currency) {
    if (typeof formatMoney === "function") {
        return formatMoney(amount, currency).replace(/\.00$/, "");
    }
    const num = Number(amount || 0);
    return Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`;
}

function renderMonthlyCalendar() {
    if (typeof loadState !== "function") return;

    const state = loadState();
    const currency = state.currency || "XCD";
    const transactions = Array.isArray(state.transactions) ? state.transactions : [];
    const deposits = Array.isArray(state.savingsDeposits) ? state.savingsDeposits : [];

    const [yearStr, monthStr] = calMonthKey.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;

    const headingEl = document.getElementById("cal-month-heading");
    if (headingEl) {
        headingEl.textContent = formatCalMonthTitle(calMonthKey);
    }

    const spentByDay = {};
    transactions.forEach((tx) => {
        if ((tx.type || "expense") !== "expense") return;
        const dateStr = String(tx.date || "");
        if (!dateStr.startsWith(calMonthKey)) return;
        const dayNum = Number(dateStr.split("-")[2]);
        if (!dayNum) return;
        spentByDay[dayNum] = (spentByDay[dayNum] || 0) + Number(tx.amount || 0);
    });

    const savedByDay = {};
    deposits.forEach((dep) => {
        const dateStr = String(dep.date || "");
        if (!dateStr.startsWith(calMonthKey)) return;
        const dayNum = Number(dateStr.split("-")[2]);
        if (!dayNum) return;
        savedByDay[dayNum] = (savedByDay[dayNum] || 0) + Number(dep.amount || 0);
    });

    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const gridEl = document.getElementById("cal-days-grid");
    if (!gridEl) return;

    const cells = [];

    for (let i = 0; i < firstWeekday; i++) {
        cells.push(`<div class="cal-day-cell cal-day-empty" aria-hidden="true"></div>`);
    }

    for (let day = 1; day <= totalDays; day++) {
        const daySpent = Number(spentByDay[day] || 0);
        const daySaved = Number(savedByDay[day] || 0);

        let toneClass = "cal-tone-neutral";
        if (daySaved > daySpent) {
            toneClass = "cal-tone-saved";
        } else if (daySpent > daySaved) {
            toneClass = "cal-tone-spent";
        }

        cells.push(`
            <div class="cal-day-cell" title="Spent: ${formatShortDayMoney(daySpent, currency)} | Saved: ${formatShortDayMoney(daySaved, currency)}">
                <span class="cal-day-num">${day}</span>
                <strong class="cal-day-val ${toneClass}">${formatShortDayMoney(daySpent, currency)}</strong>
            </div>
        `)
    }
    
    gridEl.innerHTML = cells.join("");
}

    document.addEventListener("DOMContentLoaded", () => {
        renderMonthlyCalendar();

    
    document.getElementById("cal-prev-btn")?.addEventListener("click", () => {
        calMonthKey = shiftCalMonth(calMonthKey, -1);
        renderMonthlyCalendar();
    });

    document.getElementById("cal-next-btn")?.addEventListener("click", () => {
        calMonthKey = shiftCalMonth(calMonthKey, 1);
        renderMonthlyCalendar();
    });
}); 

