let savingsRingChart = null;

const GOAL_PALETTE = [
    "#a3e635",
    "#fb7185",
    "#fde047",
    "#a5b4fc",
    "#38bdf8",
    "#34d399"
];

function getGoalIcon(category = "") {
    const key = category.toLowerCase();
    if (key.includes("gift") || key.includes("present")) return "fa-gift";
    if (key.includes("travel") || key.includes("trip")) return "fa-umbrella-beach";
    if (key.includes("educ") || key.includes("school") || key.includes("book")) return "fa-graduation-cap";
    if (key.includes("emerg") || key.includes("health")) return "fa-shield-heart";
    if (key.includes("tech") || key.includes("laptop")) return "fa-laptop";
    return "fa-piggy-bank";
}

function formatShortDueDate(dateStr){
    if (!dateStr) return "No due date";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(dateObj.getTime())) return dateStr;
    const day = String(dateObj.getDate()).padStart(2, "0");
    const month = dateObj.toLocaleString("en-US", { month: "short" });
    return `Due ${day} ${month}`;
}

function formatSavingsMoney(value, currency) {
    if (typeof formatMoney === "function") {
        return formatMoney(value, currency);
    }
    const safeNum = Number(value || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    return `$${safeNum}`;
}

function renderSavingsRingChart(goals, currency) {
    const canvas = document.getElementById("savings-ring-chart");
    if (!canvas || typeof Chart === "undefined") return;

    const activeGoals = goals.filter((g) => Number(g.currentAmount || 0) > 0);
    const labels = activeGoals.length
        ? activeGoals.map((g) => g.name)
        : ["No Savings Yet"];
    const dataValues = activeGoals.length
        ? activeGoals.map((g) => Number(g.currentAmount || 0))
        : [1];
    const colors = activeGoals.length
        ? activeGoals.map((_, i) => GOAL_PALETTE[i % GOAL_PALETTE.length])
        : ["#e2e8f0"];

    if (savingsRingChart) {
        savingsRingChart.destroy();
    }

    savingsRingChart = new Chart(canvas, {
        type: "doughtnut",
        data: {
            labels,
            datasets: [
                {
                    data: dataValues,
                    backgroundColor: colors,
                    borderColor: "#ffffff",
                    borderWidth: activeGoals.length > 1 ? 6 : 0,
                    borderRadius: 20,
                    spacing: activeGoals.length > 1 ? 6 : 0,
                    hoverOffset: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "78%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    enabled: activeGoals.length > 0,
                    callbacks: {
                        label: (ctx) => ` ${ctx.label}: ${formatSavingsMoney(ctx.parsed, currency)}`
                    }
                }
            }
        }
    });
}

function renderSavingsPage() {
    if (typeof loadState !== "function") return;

    const state = loadState();
    const currency = state.currency || "XCD";
    const goals = state.savingsGoals || [];

    const totalSaved = goals.reduc((sum, g) => sum + Number(g.currentAmount || 0), 0);

    const centerTotalEl = document.getElementsById("ring-total-savings");
    const centerDeltaEl = document.getElementsById("ring-delta-text");
    const listEl = document.getElementById("saving-plans-list");

    if (centerTotalEl) {
        centerTotalEl.textcontent = formatSavingsMoney(totalSaved, currency);
    }

    if (centerDeltaEl) {
        const totalTarget = goals.reduce((sum, g) => sum + Number(g.targetAmount || 0), 0);
        const pct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
        centerDeltaEl.textContent = goals.length ? `${pct}% of goals  ` : "0% saved";
    }

    renderSavingsRingChart(goals, currency);

    if (!listEl) return;

    if (goals.length === 0) {
        listEl.innerHTML = `
            <div class="saving-plan-empty">
                No saving plans yet. Tap <strong>+ New Saving Plans</strong> below to create one.
            </div>
        `;
        return;
    }

    listEl.innerHTML = goals
        .map((goal, idx) => {
            const current = Number(goal.currentAmount || 0);
            const target = Math.max(Number(goal.targetAmount || 0), 0.01);
            const pct = Math.min(100, Math.round((current / target) * 100));
            const barColor = GOAL_PALETTE[idx % GOAL_PALETTE.length];
            const iconClass = getGoalIcon(goal.category);

            return `
                <div class="saving-plan-card">
                    <div class="saving-plan-top">
                        <div class="saving-plan-left">
                            <div class="saving-plan-icon">
                                <i class="fa-solid ${iconClass}"></i>
                            </div>
                            <div>
                                <div class="saving-plan-title">${goal.name}</div>
                                <div class="saving-plan-category">${goal.category || "General"}</div>
                            </div>
                        </div>

                        <div> class="saving-plan-right">
                            <div class="saving-plan-amount">${formatSavingsMoney(goal.targetAmount, currency)}</div>
                            <div class="saving-plan-due">${formatShortDueDate(goal.dueDate)}</div>
                        </div>
                    </div>

                    <div class="saving-plan-track">
                        <div class="saving-plan-fill" style="width: ${pct}%; background: ${barColor};"></div>
                    </div>

                    <div class="saving-plan-footer">
                        <span class="saving-plan-pct">${pct}% progress (${formatSavingsMoney(current, currency)})</span>
                        <div class="saving-plan-actions">
                            <input
                                type="number"
                                id="deposit-input-${goal.id}"
                                min="0.01"
                                step="0.01"
                                placeholder="+ Amount"
                                class="saving-deposit-input"
                            />
                            <button
                                type="button"
                                onclick="onDepositSavingsGoal('${goal.id}')"
                                class="saving-deposit-btn"
                            >

                                Add
                            </button>
                            <button
                                type="button"
                                onclick="onDeleteSavingsGoal('${goal.id}')"
                                class="saving-delete-btn"
                                title="Delete plan"
                            >
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        })
        .join("");
}

function toggleNewPlanModal(show) {
    const modal = document.getElementById("new-plan-model");
    if (!modal) return;
    modal.style.display = show ? "flex" : "none";
    if (show) {
        const nameInput = document.getElementById("goal-name");
        if (nameInput) nameInput.focus();
    }
}

function onDepositSavingsGoal(goalId) {
    const input = document.getElementById(`deposit-input-${goalId}`);
    if (!input) return;
    const amount = Number(input.value);
    if (!amount || amount <= 0) return;

    depositToSavingsGoal(goalId, amount);
    input.value = "";
    renderSavingsPage();
}

function onDeleteSavingsGoal(goalId) {
    deleteSavingsGoal(goalId);
    renderSavingsPage();
}

documet.addEventListener("DOMContentLoaded", () => {
    renderSavingsPage();

    const openBtn = document.getElementById("open-new-plan-btn");
    const closeBtn = document.getElementById("close-plan-modal-btn");
    const modal = document.getElementById("new-plan-modal");
    const goalForm = document.getElementById("savings-goal-form");

    if (openBtn) {
        openBtn.addEventListener("click", () => toggleNewPlanModal(true));
    }
    if (closeBtn) {
        closeBtn.addEventListener("click", () => toggleNewPlanModal(false));
    }
    if (modal) {
        modal.addEventListener("click", (e) => {
            if (e.taret === modal) toggleNewPlanModal(false)
        });
    }

    if (goalForm) {
        goalForm.addEventListener("submit", (e) => {
            e.preventDefault();
            addSavingsGoal({
                name: document.getElementById("goal-name").value,
                category: document.getElementById("goal-category").value,
                targetAmount: document.getElementById("goal-target").value,
                currentAmount: document.getElementById("goal-initial").value,
                dueDate: document.getElementById("goal-date").value,
            });
            goalForm.reset();
            toggleNewPlanModal(false);
            renderSavingsPage();
        });
    }
});