let budgetChartInstance = null;

function renderBudgetChart(labels, values) {
    const canvas = document.getElementById("budgetPieChart");
    if(!canvas) return;

    // Destroys old chart before redrawing with new info

    if(budgetChartInstance) {
        budgetChartInstance.destroy();
    }

    budgetChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: labels,
            datasets: [
                {
                    data: values,
                    backgroundColor: ["#10b981", "#3b82f6", "#a855f7", "#f97316", "#ec4899"],
                    borderWidth: 2,
                    borderColor: "#ffffff",
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: {
                    right: 24
                }
            },
            plugins: {
                legend: {
                    position: "right",
                    labels: {
                        boxWidth: 12,
                        padding: 12,
                        font: { family: "Inter", size: 13 }

                    }
                }
            }
        }
    });
}

document.addEventListener("DOMContentLoaded", () => {
    renderBudgetChart(
        ["Food & Groceries", "Transport", "Books & Supplies", "Rent / Dorm", "Savings"],
        [3600, 1800, 2200, 4000, 9000]
    );
});