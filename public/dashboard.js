function renderAnalyticsReport(target, history, database = {}) {
    if (!target) return;

    if (!history.length && !database.leadCount) {
        target.innerHTML = '<div class="empty slim">No analytics yet. Scrape leads once to build the report.</div>';
        return;
    }

    const byBusiness = new Map();
    const byCity = new Map();
    let bestSearch = null;
    let totalDuration = 0;
    let durationCount = 0;

    history.forEach(item => {
        const count = Number(item.count || 0);
        const business = item.business || "Unknown";
        const city = item.city || "Unknown";
        byBusiness.set(business, (byBusiness.get(business) || 0) + count);
        byCity.set(city, (byCity.get(city) || 0) + count);
        if (!bestSearch || count > Number(bestSearch.count || 0)) bestSearch = item;
        if (Number(item.durationMs || 0) > 0) {
            totalDuration += Number(item.durationMs);
            durationCount += 1;
        }
    });

    const topFromMap = map => {
        const top = [...map.entries()].sort((a, b) => b[1] - a[1])[0];
        return top ? { label: top[0], count: top[1] } : { label: "No data", count: 0 };
    };
    const topBusiness = topFromMap(byBusiness);
    const topCity = topFromMap(byCity);
    const averageLeads = history.length
        ? Math.round(history.reduce((sum, item) => sum + Number(item.count || 0), 0) / history.length)
        : Number(database.leadCount || 0);
    const averageDuration = durationCount ? Math.round(totalDuration / durationCount / 1000) + "s" : "Fast";
    const bestSearchLabel = bestSearch
        ? bestSearch.business + " in " + bestSearch.city
        : "No search";

    target.innerHTML = [
        ["Top Performing Category", topBusiness.label, topBusiness.count + " leads generated"],
        ["Highest Yield City", topCity.label, topCity.count + " leads collected"],
        ["Average Yield / Search", averageLeads, "leads per executed scrape"],
        ["Top Search Record", bestSearchLabel, (bestSearch ? Number(bestSearch.count || 0) : 0) + " leads saved"],
        ["Average Crawl Speed", averageDuration, "per completed session"],
        ["Database Indexed Total", Number(database.leadCount || 0), "verified business records"]
    ].map(([label, value, note]) => (
        '<article class="analytics-card">' +
            '<span>' + escapeHtml(label) + '</span>' +
            '<strong>' + escapeHtml(value) + '</strong>' +
            '<small>' + escapeHtml(note) + '</small>' +
        '</article>'
    )).join("");
}

function setupDashboardSearchChips() {
    const businessInput = document.getElementById("dashBusinessInput");
    const cityInput = document.getElementById("dashCityInput");
    const form = document.getElementById("dashboardSearchForm");

    document.querySelectorAll("[data-preset-business]").forEach(button => {
        button.addEventListener("click", () => {
            if (businessInput) {
                businessInput.value = button.dataset.presetBusiness;
                if (cityInput && !cityInput.value.trim()) {
                    cityInput.focus();
                } else {
                    businessInput.focus();
                }
            }
        });
    });

    if (form) {
        form.addEventListener("submit", event => {
            const rawBusiness = (businessInput?.value || "").trim();
            const rawCity = (cityInput?.value || "").trim();

            if (rawBusiness && !rawCity) {
                const match = rawBusiness.match(/^(.*?)\s+(?:in|near|at|around)\s+([a-zA-Z0-9\s,.-]+)$/i);
                if (match && match[1].trim() && match[2].trim()) {
                    businessInput.value = match[1].trim();
                    cityInput.value = match[2].trim();
                }
            }
        });
    }
}

async function setupDashboardPage() {
    setupDashboardSearchChips();

    const history = await loadSearchHistory();
    const filesData = await loadSavedFiles();
    const cities = new Set(history.map(item => String(item.city || "").toLowerCase()).filter(Boolean));

    const totalLeadsEl = document.getElementById("totalLeads");
    const excelFilesEl = document.getElementById("excelFiles");
    const citiesSearchedEl = document.getElementById("citiesSearched");
    const recentSearchesEl = document.getElementById("recentSearches");

    if (totalLeadsEl) totalLeadsEl.textContent = history.reduce((sum, item) => sum + Number(item.count || 0), 0);
    if (excelFilesEl) excelFilesEl.textContent = filesData.files.length;
    if (citiesSearchedEl) citiesSearchedEl.textContent = cities.size;
    if (recentSearchesEl) recentSearchesEl.textContent = history.length;

    if (filesData.database) {
        if (totalLeadsEl) totalLeadsEl.textContent = filesData.database.leadCount || 0;
        if (citiesSearchedEl) citiesSearchedEl.textContent = filesData.database.cityCount || cities.size;
        if (recentSearchesEl) recentSearchesEl.textContent = filesData.database.searchCount || history.length;
    }

    renderAnalyticsReport(document.getElementById("analyticsReport"), history, filesData.database || {});

    const historyTarget = document.getElementById("historyTable");
    if (historyTarget) renderHistoryTable(historyTarget, history.slice(0, 6));
}

setupDashboardPage();
