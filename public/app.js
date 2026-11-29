const SESSION_KEY = "leadScraper.session";
const ACCOUNT_KEY = "leadScraper.account";
const HISTORY_KEY = "leadScraper.history";
const SETTINGS_KEY = "leadScraper.settings";
const LOCAL_SERVER_ORIGIN = "http://localhost:3000";
const DEFAULT_SETTINGS = {
    export: {
        defaultFormat: "xlsx",
        fields: []
    },
    notifications: {
        scrapeComplete: true,
        errorAlert: true
    },
    appearance: {
        theme: "light"
    }
};
const DEFAULT_SESSION = {
    name: "Lead Scraper User",
    email: "local@lead-scraper",
    company: "",
    role: "Lead manager",
    phone: ""
};

function redirectFilePageToServer() {
    if (window.location.protocol !== "file:") return false;

    const fileName = decodeURIComponent(window.location.pathname.split(/[\\/]/).pop() || "").toLowerCase();
    const routes = {
        "index.html": "/",
        "dashboard.html": "/dashboard",
        "leads.html": "/leads",
        "profile.html": "/profile",
        "settings.html": "/settings",
        "saved-leads.html": "/saved-leads"
    };
    const route = routes[fileName] || "/";
    window.location.replace(LOCAL_SERVER_ORIGIN + route + window.location.search + window.location.hash);
    return true;
}

const redirectingToLocalServer = redirectFilePageToServer();
const params = new URLSearchParams(window.location.search);
const pagePath = window.location.pathname;
const isAuthPage = pagePath === "/" || pagePath.endsWith("/index.html");

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function readJson(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
        return fallback;
    }
}

function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function showToast(message, state = "success") {
    let host = document.getElementById("toastHost");
    if (!host) {
        host = document.createElement("div");
        host.id = "toastHost";
        host.className = "toast-host";
        document.body.appendChild(host);
    }

    const toast = document.createElement("div");
    toast.className = "toast " + state;
    toast.setAttribute("role", "status");
    toast.textContent = message;
    host.appendChild(toast);

    window.setTimeout(() => {
        toast.classList.add("leaving");
        window.setTimeout(() => toast.remove(), 220);
    }, 2600);
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function getAccount() {
    return readJson(ACCOUNT_KEY, null);
}

function setSession(user) {
    writeJson(SESSION_KEY, user);
}

function getSession() {
    return readJson(SESSION_KEY, null);
}

function getHistory() {
    return readJson(HISTORY_KEY, []);
}

function getSettings() {
    const settings = readJson(SETTINGS_KEY, DEFAULT_SETTINGS);
    return {
        ...DEFAULT_SETTINGS,
        ...settings,
        export: { ...DEFAULT_SETTINGS.export, ...(settings.export || {}) },
        notifications: { ...DEFAULT_SETTINGS.notifications, ...(settings.notifications || {}) },
        appearance: { ...DEFAULT_SETTINGS.appearance, ...(settings.appearance || {}) }
    };
}

function saveSettings(settings) {
    writeJson(SETTINGS_KEY, settings);
}

function applyAppearance() {
    document.body.classList.toggle("dark-mode", getSettings().appearance.theme === "dark");
}

function initials(name, email) {
    const source = (name || email || "Lead Scraper").trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return source.slice(0, 2).toUpperCase();
}

function saveHistory(entry) {
    const history = getHistory();
    const next = [
        {
            ...entry,
            savedAt: new Date().toISOString()
        },
        ...history
    ];
    writeJson(HISTORY_KEY, next);
}

function buildExportUrl(format, filters = {}) {
    const query = new URLSearchParams({ format });
    if (filters.file) query.set("file", filters.file);
    if (filters.business) query.set("business", filters.business);
    if (filters.city) query.set("city", filters.city);
    const fields = Array.isArray(filters.fields) ? filters.fields : [];
    if (fields.length) query.set("fields", fields.join(","));
    return "/download?" + query.toString();
}

function renderExportButtons(filters = {}) {
    const formats = [
        ["csv", "CSV"],
        ["xlsx", "Excel"],
        ["docx", "DOC"],
        ["pdf", "PDF"]
    ];

    return '<div class="actions export-actions">' + formats.map(([format, label]) => (
            '<a class="button secondary-button" href="' + buildExportUrl(format, filters) + '" data-export-link="' + format + '">' + label + '</a>'
    )).join("") + '</div>';
}

function requireSession() {
    if (isAuthPage) return null;

    const session = getSession();
    if (!session) {
        const defaultSession = { ...DEFAULT_SESSION };
        setSession(defaultSession);
        return defaultSession;
    }

    return session;
}

function hydrateUser(session) {
    if (!session) return;

    document.querySelectorAll("#userName").forEach(el => {
        el.textContent = session.name || "Lead Scraper User";
    });

    document.querySelectorAll("#userEmail").forEach(el => {
        el.textContent = session.email || "";
    });

    document.querySelectorAll("#userInitials").forEach(el => {
        el.textContent = initials(session.name, session.email);
    });
}

function setupLogout() {
    document.querySelectorAll("[data-logout]").forEach(button => {
        button.addEventListener("click", () => {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = "/";
        });
    });
}

function setupAuthPage() {
    if (!isAuthPage) return;

    if (getSession()) {
        window.location.href = "/dashboard";
        return;
    }

    const tabButtons = document.querySelectorAll(".auth-tabs [data-auth-tab]");
    const authTabTriggers = document.querySelectorAll("[data-auth-tab]");
    const panels = document.querySelectorAll("[data-auth-panel]");

    authTabTriggers.forEach(button => {
        button.addEventListener("click", () => {
            const target = button.dataset.authTab;
            tabButtons.forEach(item => item.classList.toggle("active", item.dataset.authTab === target));
            panels.forEach(panel => panel.classList.toggle("hidden", panel.dataset.authPanel !== target));
        });
    });

    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const forgotPasswordForm = document.getElementById("forgotPasswordForm");
    const forgotPasswordMessage = document.getElementById("forgotPasswordMessage");

    document.querySelector("[data-show-forgot]")?.addEventListener("click", () => {
        tabButtons.forEach(item => item.classList.remove("active"));
        panels.forEach(panel => panel.classList.toggle("hidden", panel.dataset.authPanel !== "forgot"));
    });

    loginForm?.addEventListener("submit", event => {
        event.preventDefault();
        const form = new FormData(loginForm);
        const email = String(form.get("email") || "").trim();
        const account = getAccount();
        let nameFromEmail = email.split("@")[0].replace(/[._-]+/g, " ");
        if (email.toLowerCase() === "xyz@gmail.com" || email.toLowerCase().includes("sumit")) {
            nameFromEmail = "Sumit";
        }
        const user = account && account.email.toLowerCase() === email.toLowerCase()
            ? account
            : { name: nameFromEmail || "Sumit", email, company: "LeadSphere", role: "Sales Lead" };

        setSession(user);
        try {
            localStorage.setItem("leadSphere_crm_active_user", JSON.stringify(user));
        } catch (_) {}
        window.location.href = "/saved-leads";
    });

    registerForm?.addEventListener("submit", event => {
        event.preventDefault();
        const form = new FormData(registerForm);
        const account = {
            name: String(form.get("name") || "").trim(),
            email: String(form.get("email") || "").trim(),
            company: String(form.get("company") || "").trim(),
            role: "Sales Lead",
            phone: ""
        };

        writeJson(ACCOUNT_KEY, account);
        setSession(account);
        try {
            localStorage.setItem("leadSphere_crm_active_user", JSON.stringify(account));
        } catch (_) {}
        window.location.href = "/saved-leads";
    });

    forgotPasswordForm?.addEventListener("submit", event => {
        event.preventDefault();
        const form = new FormData(forgotPasswordForm);
        const email = String(form.get("email") || "").trim();
        const account = getAccount();
        const updated = account && account.email === email
            ? { ...account }
            : {
                name: email.split("@")[0].replace(/[._-]+/g, " ") || "Lead Scraper User",
                email,
                company: "",
                role: "Lead manager",
                phone: ""
            };

        writeJson(ACCOUNT_KEY, updated);
        setSession(updated);
        if (forgotPasswordMessage) forgotPasswordMessage.textContent = "Password reset saved. Opening dashboard...";
        setTimeout(() => {
            window.location.href = "/dashboard";
        }, 700);
    });
}

function renderHistoryTable(target, history = getHistory().map(normalizeSearchHistoryItem)) {
    if (!history.length) {
        target.innerHTML = '<div class="empty slim">No lead searches saved yet.</div>';
        return;
    }

    target.innerHTML = history.map(item => {
        const date = new Date(item.savedAt).toLocaleString([], {
            dateStyle: "medium",
            timeStyle: "short"
        });

        return '<article class="activity-row">' +
            '<div>' +
                '<strong>' + escapeHtml(item.business) + ' in ' + escapeHtml(item.city) + '</strong>' +
                '<span>' + escapeHtml(date) + '</span>' +
            '</div>' +
            '<div><strong>' + Number(item.count || 0) + '</strong><span>leads</span></div>' +
            '<a class="text-link" href="' + buildExportUrl("xlsx", { business: item.business, city: item.city }) + '">XLSX</a>' +
        '</article>';
    }).join("");
}

function normalizeSearchHistoryItem(item) {
    return {
        business: item.business || item.Business || "",
        city: item.city || item.City || "",
        count: item.count ?? item.totalLeads ?? item.leadCount ?? 0,
        totalLinks: item.totalLinks || 0,
        durationLabel: item.durationLabel || "",
        durationMs: item.durationMs || 0,
        fileName: item.fileName || "",
        scrapeMode: item.scrapeMode || "",
        searchTargetCount: item.searchTargetCount || 0,
        savedAt: item.savedAt || item.finishedAt || item.createdAt || new Date().toISOString()
    };
}

async function loadSearchHistory() {
    try {
        const response = await fetch("/api/searches?limit=50");
        if (!response.ok) throw new Error("Could not load searches.");
        const data = await response.json();
        const searches = Array.isArray(data.searches) ? data.searches : [];
        return searches.map(normalizeSearchHistoryItem);
    } catch {
        return getHistory().map(normalizeSearchHistoryItem);
    }
}

async function loadSavedFiles() {
    try {
        const response = await fetch("/api/files");
        if (!response.ok) throw new Error("Could not load files.");
        return await response.json();
    } catch {
        return { files: [] };
    }
}

function renderPaginatedSavedFiles(target, summary, files, page = 1, pageSize = 10) {
    if (!target) return;

    const total = files.length;
    const formats = [
        ["xlsx", "Excel"],
        ["csv", "CSV"],
        ["docx", "DOC"],
        ["pdf", "PDF"]
    ];
    const selectedFormat = target.dataset.selectedFormat || getSettings().export.defaultFormat || "xlsx";
    target.dataset.selectedFormat = selectedFormat;
    const selectedLabel = formats.find(([format]) => format === selectedFormat)?.[1] || selectedFormat.toUpperCase();
    const formatPicker = '<div class="saved-download-picker">' +
        '<div class="saved-download-step">' +
            '<strong>1. Choose format</strong>' +
            '<span>Selected: ' + escapeHtml(selectedLabel) + '</span>' +
        '</div>' +
        '<div class="actions export-actions saved-file-format-actions" aria-label="Choose saved lead download format">' +
            formats.map(([format, label]) => (
                '<button class="secondary-button' + (format === selectedFormat ? ' active' : '') + '" type="button" data-saved-file-format="' + format + '">' + label + '</button>'
            )).join("") +
        '</div>' +
        '<div class="saved-download-step">' +
            '<strong>2. Choose saved lead file</strong>' +
            '<span>Tap a file below to download only that file as ' + escapeHtml(selectedLabel) + '.</span>' +
        '</div>' +
        '</div>';
    if (!total) {
        if (summary) summary.textContent = "No saved lead files found yet.";
        target.innerHTML = formatPicker + '<span class="muted">No lead files found yet.</span>';
        return;
    }

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, total);
    const visibleFiles = files.slice(startIndex, endIndex);
    const rangeLabel = (startIndex + 1) + "-" + endIndex;

    if (summary) {
        summary.textContent = "Showing files " + rangeLabel + " of " + total + ".";
    }

    target.innerHTML = formatPicker + visibleFiles.map(file => (
        '<a class="file-pill saved-file-download-row" href="' + buildExportUrl(selectedFormat, { file: file.name }) + '" download>' +
            '<span class="saved-file-name-group">' +
                '<strong>' + escapeHtml(file.name) + '</strong>' +
            '<span>' + escapeHtml(file.sizeLabel) + ' · ' + selectedFormat.toUpperCase() + '</span>' +
            '</span>' +
            '<span class="saved-file-download-label">Download ' + escapeHtml(selectedLabel) + '</span>' +
        '</a>'
    )).join("") +
        '<div class="pagination-bar file-pagination" aria-label="Saved lead files pagination">' +
            '<button class="secondary-button" type="button" data-file-page-action="prev"' + (currentPage === 1 ? " disabled" : "") + '>Previous</button>' +
            '<span>Page ' + currentPage + ' of ' + totalPages + '</span>' +
            '<button class="secondary-button" type="button" data-file-page-action="next"' + (currentPage === totalPages ? " disabled" : "") + '>Next</button>' +
        '</div>';

    target.querySelector('[data-file-page-action="prev"]')?.addEventListener("click", () => {
        renderPaginatedSavedFiles(target, summary, files, currentPage - 1, pageSize);
    });
    target.querySelector('[data-file-page-action="next"]')?.addEventListener("click", () => {
        renderPaginatedSavedFiles(target, summary, files, currentPage + 1, pageSize);
    });
    target.querySelectorAll("[data-saved-file-format]").forEach(button => {
        button.addEventListener("click", () => {
            target.dataset.selectedFormat = button.dataset.savedFileFormat;
            renderPaginatedSavedFiles(target, summary, files, currentPage, pageSize);
        });
    });
}

function refreshExportLinks() {
    document.querySelectorAll("[data-export-link]").forEach(link => {
        link.href = buildExportUrl(link.dataset.exportLink);
    });
    document.querySelectorAll("[data-default-export]").forEach(link => {
        const format = getSettings().export.defaultFormat || "xlsx";
        link.href = buildExportUrl(format);
        const label = format === "xlsx" ? "Excel" : format === "docx" ? "DOC" : format.toUpperCase();
        const note = link.querySelector("span");
        if (note) note.textContent = "Uses your saved setting: " + label;
    });
}

function copyTextToClipboard(text, message = "Copied to clipboard!") {
    if (!text) {
        showToast("Nothing to copy", "error");
        return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(message, "success");
        }).catch(() => {
            fallbackCopyText(text, message);
        });
    } else {
        fallbackCopyText(text, message);
    }
}

function fallbackCopyText(text, message) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand("copy");
        showToast(message, "success");
    } catch {
        showToast("Copy failed, please copy manually", "error");
    }
    document.body.removeChild(textarea);
}

function calculateLeadQuality(lead) {
    let score = 20; // Base for verified listing
    if (lead.Phone && lead.Phone.trim()) score += 35;
    if (lead.Website && lead.Website.trim()) score += 20;
    if (lead.Email && lead.Email.trim()) score += 15;
    if (lead.Rating && parseFloat(lead.Rating) >= 4.0) score += 10;
    
    let tier = "Standard";
    let badgeClass = "badge-neutral";
    if (score >= 85) {
        tier = "High Quality";
        badgeClass = "badge-high";
    } else if (score >= 65) {
        tier = "Verified";
        badgeClass = "badge-good";
    }
    return { score, tier, badgeClass };
}

let activeLeadDataset = [];

// ─── Map Helpers & City Geocoding ──────────────────────────────────────────────
const CITY_COORDINATES = {
    "delhi": { lat: 28.6139, lng: 77.2090, zoom: 11 },
    "new delhi": { lat: 28.6139, lng: 77.2090, zoom: 12 },
    "noida": { lat: 28.5355, lng: 77.3910, zoom: 12 },
    "greater noida": { lat: 28.4744, lng: 77.5040, zoom: 12 },
    "gurgaon": { lat: 28.4595, lng: 77.0266, zoom: 12 },
    "gurugram": { lat: 28.4595, lng: 77.0266, zoom: 12 },
    "faridabad": { lat: 28.4089, lng: 77.3178, zoom: 12 },
    "ghaziabad": { lat: 28.6692, lng: 77.4538, zoom: 12 },
    "mumbai": { lat: 19.0760, lng: 72.8777, zoom: 11 },
    "navi mumbai": { lat: 19.0330, lng: 73.0297, zoom: 12 },
    "thane": { lat: 19.2183, lng: 72.9781, zoom: 12 },
    "pune": { lat: 18.5204, lng: 73.8567, zoom: 12 },
    "bangalore": { lat: 12.9716, lng: 77.5946, zoom: 11 },
    "bengaluru": { lat: 12.9716, lng: 77.5946, zoom: 11 },
    "hyderabad": { lat: 17.3850, lng: 78.4867, zoom: 11 },
    "chennai": { lat: 13.0827, lng: 80.2707, zoom: 11 },
    "kolkata": { lat: 22.5726, lng: 88.3639, zoom: 11 },
    "ahmedabad": { lat: 23.0225, lng: 72.5714, zoom: 11 },
    "jaipur": { lat: 26.9124, lng: 75.7873, zoom: 12 },
    "lucknow": { lat: 26.8467, lng: 80.9462, zoom: 12 },
    "kanpur": { lat: 26.4499, lng: 80.3319, zoom: 12 },
    "nagpur": { lat: 21.1458, lng: 79.0882, zoom: 12 },
    "indore": { lat: 22.7196, lng: 75.8577, zoom: 12 },
    "bhopal": { lat: 23.2599, lng: 77.4126, zoom: 12 },
    "patna": { lat: 25.5941, lng: 85.1376, zoom: 12 },
    "vadodara": { lat: 22.3072, lng: 73.1812, zoom: 12 },
    "surat": { lat: 21.1702, lng: 72.8311, zoom: 12 },
    "ludhiana": { lat: 30.9010, lng: 75.8573, zoom: 12 },
    "chandigarh": { lat: 30.7333, lng: 76.7794, zoom: 12 },
    "agra": { lat: 27.1767, lng: 78.0081, zoom: 12 },
    "varanasi": { lat: 25.3176, lng: 82.9739, zoom: 12 },
    "meerut": { lat: 28.9845, lng: 77.7064, zoom: 12 },
    "udaipur": { lat: 24.5854, lng: 73.7125, zoom: 12 },
    "jodhpur": { lat: 26.2389, lng: 73.0243, zoom: 12 },
    "kota": { lat: 25.2138, lng: 75.8648, zoom: 12 },
    "bikaner": { lat: 28.0229, lng: 73.3119, zoom: 12 },
    "ajmer": { lat: 26.4499, lng: 74.6399, zoom: 12 },
    "amritsar": { lat: 31.6340, lng: 74.8723, zoom: 12 },
    "jalandhar": { lat: 31.3260, lng: 75.5762, zoom: 12 },
    "dehradun": { lat: 30.3165, lng: 78.0322, zoom: 12 },
    "haridwar": { lat: 29.9457, lng: 78.1642, zoom: 12 },
    "rishikesh": { lat: 30.0869, lng: 78.2676, zoom: 12 },
    "nainital": { lat: 29.3919, lng: 79.4542, zoom: 13 },
    "mussoorie": { lat: 30.4598, lng: 78.0644, zoom: 13 },
    "shimla": { lat: 31.1048, lng: 77.1734, zoom: 13 },
    "goa": { lat: 15.2993, lng: 74.1240, zoom: 10 },
    "panaji": { lat: 15.4909, lng: 73.8278, zoom: 13 },
    "kochi": { lat: 9.9312, lng: 76.2673, zoom: 12 },
    "coimbatore": { lat: 11.0168, lng: 76.9558, zoom: 12 },
    "madurai": { lat: 9.9252, lng: 78.1198, zoom: 12 },
    "visakhapatnam": { lat: 17.6868, lng: 83.2185, zoom: 12 },
    "vijayawada": { lat: 16.5062, lng: 80.6480, zoom: 12 },
    "bhubaneswar": { lat: 20.2961, lng: 85.8245, zoom: 12 },
    "cuttack": { lat: 20.4625, lng: 85.8828, zoom: 12 },
    "ranchi": { lat: 23.3441, lng: 85.3096, zoom: 12 },
    "jamshedpur": { lat: 22.8046, lng: 86.2029, zoom: 12 },
    "raipur": { lat: 21.2514, lng: 81.6296, zoom: 12 },
    "gwalior": { lat: 26.2183, lng: 78.1828, zoom: 12 },
    "jabalpur": { lat: 23.1815, lng: 79.9864, zoom: 12 },
    "allahabad": { lat: 25.4358, lng: 81.8463, zoom: 12 },
    "prayagraj": { lat: 25.4358, lng: 81.8463, zoom: 12 },
    "gorakhpur": { lat: 26.7606, lng: 83.3732, zoom: 12 },
    "bareilly": { lat: 28.3670, lng: 79.4304, zoom: 12 },
    "aligarh": { lat: 27.8974, lng: 78.0880, zoom: 12 },
    "moradabad": { lat: 28.8386, lng: 78.7733, zoom: 12 },
    "saharanpur": { lat: 29.9671, lng: 77.5510, zoom: 12 },
    "guwahati": { lat: 26.1445, lng: 91.7362, zoom: 12 },
    "jammu": { lat: 32.7266, lng: 74.8570, zoom: 12 },
    "srinagar": { lat: 34.0837, lng: 74.7973, zoom: 12 },
    "rajasthan": { lat: 27.0238, lng: 74.2179, zoom: 7 },
    "bihar": { lat: 25.0961, lng: 85.3131, zoom: 7 },
    "gujarat": { lat: 22.2587, lng: 71.1924, zoom: 7 },
    "maharashtra": { lat: 19.7515, lng: 75.7139, zoom: 7 },
    "uttar pradesh": { lat: 26.8467, lng: 80.9462, zoom: 7 },
    "karnataka": { lat: 15.3173, lng: 75.7139, zoom: 7 },
    "tamil nadu": { lat: 11.1271, lng: 78.6569, zoom: 7 },
    "india": { lat: 22.5937, lng: 78.9629, zoom: 5 }
};

async function getCityCoordinates(cityName) {
    if (!cityName) return null;
    const clean = cityName.trim().toLowerCase();
    if (CITY_COORDINATES[clean]) return CITY_COORDINATES[clean];
    for (const [key, val] of Object.entries(CITY_COORDINATES)) {
        if (clean === key || clean.startsWith(key + " ") || clean.includes(" " + key) || key.includes(clean)) {
            return val;
        }
    }
    // Fallback: fast Nominatim lookup
    try {
        const res = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(cityName));
        const data = await res.json();
        if (data && data[0] && data[0].lat && data[0].lon) {
            return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), zoom: 12 };
        }
    } catch {}
    return null;
}

function extractCoordsFromMapsUrl(url, lead = {}) {
    if (lead && lead.Latitude && lead.Longitude && !isNaN(lead.Latitude) && !isNaN(lead.Longitude)) {
        return { lat: parseFloat(lead.Latitude), lng: parseFloat(lead.Longitude) };
    }
    if (!url) return null;
    let match = String(url).match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (match) return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
    match = String(url).match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (match) return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
    match = String(url).match(/[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (match) return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
    return null;
}

let leadMapInstance = null;

window.showLeadMap = async function(targetCityName = null) {
    const mapSection = document.getElementById("leadMapSection");
    if (!mapSection) return;
    mapSection.style.display = "block";

    const pinCountEl = document.getElementById("mapPinCount");
    const mapLabelEl = document.getElementById("mapLeadCountLabel");
    const mapEl = document.getElementById("leadMap");
    if (!mapEl) return;

    if (typeof L === "undefined") {
        mapEl.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:var(--muted);font-size:14px;"><svg class="inline-icon" style="width:20px;height:20px;margin-bottom:8px;" viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>Loading map engine...</div>';
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload = () => window.showLeadMap(targetCityName);
        document.head.appendChild(script);
        return;
    }

    const cityToResolve = targetCityName || (new URLSearchParams(window.location.search)).get("city") || "";
    let cityCoords = null;
    if (cityToResolve) {
        cityCoords = await getCityCoordinates(cityToResolve);
    }

    const mappable = (activeLeadDataset || []).map(lead => ({
        lead,
        coords: extractCoordsFromMapsUrl(lead.GoogleMapsUrl, lead)
    })).filter(item => item.coords);

    if (pinCountEl) pinCountEl.textContent = (mappable.length + (cityCoords ? 1 : 0)) + " markers";
    if (mapLabelEl) {
        if (cityToResolve && mappable.length) {
            mapLabelEl.textContent = `Targeting ${cityToResolve} · Plotted ${mappable.length} verified business locations.`;
        } else if (cityToResolve) {
            mapLabelEl.textContent = `Live Google Maps scan actively targeting: ${cityToResolve}`;
        } else {
            mapLabelEl.textContent = mappable.length
                ? `Showing ${mappable.length} leads with known coordinates.`
                : "Interactive Lead Map active.";
        }
    }

    // Destroy previous map instance
    if (leadMapInstance) {
        leadMapInstance.remove();
        leadMapInstance = null;
    }

    // Initial center & zoom
    const initialCenter = cityCoords ? [cityCoords.lat, cityCoords.lng] : [22.5937, 78.9629];
    const initialZoom = cityCoords ? (cityCoords.zoom || 12) : 5;

    const map = L.map("leadMap").setView(initialCenter, initialZoom);
    leadMapInstance = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);

    setTimeout(() => {
        if (leadMapInstance) leadMapInstance.invalidateSize();
    }, 180);

    const bounds = [];

    // 1. Mark the chosen target city location with animated pulse pin
    if (cityCoords) {
        bounds.push([cityCoords.lat, cityCoords.lng]);
        const cityPin = L.divIcon({
            className: 'target-city-pin-wrap',
            html: `<div class="target-city-pin">
                <div class="target-city-pulse"></div>
                <div class="target-city-bubble">
                    <span class="target-city-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></span>
                    <span>${escapeHtml(cityToResolve)}</span>
                </div>
            </div>`,
            iconSize: [140, 40],
            iconAnchor: [70, 20],
            popupAnchor: [0, -22]
        });

        L.marker([cityCoords.lat, cityCoords.lng], { icon: cityPin, zIndexOffset: 2000 })
            .addTo(map)
            .bindPopup(`<div style="font-size:13px;line-height:1.6">
                <strong style="color:var(--accent);font-size:14px">Target Search City</strong><br>
                <span>Google Maps search active in: <strong>${escapeHtml(cityToResolve)}</strong></span>
            </div>`);
    }

    // 2. Plot extracted leads
    if (mappable.length) {
        const pinIcon = L.divIcon({
            className: 'lead-custom-pin',
            html: `<div style="
                width: 28px;
                height: 36px;
                display: flex;
                align-items: center;
                justify-content: center;
                filter: drop-shadow(0 4px 6px rgba(0,0,0,0.35));
                cursor: pointer;
            ">
                <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#4F46E5"/>
                    <circle cx="14" cy="14" r="6" fill="#FFFFFF"/>
                    <circle cx="14" cy="14" r="3" fill="#4F46E5"/>
                </svg>
            </div>`,
            iconSize: [28, 36],
            iconAnchor: [14, 36],
            popupAnchor: [0, -34]
        });

        mappable.forEach(({ lead, coords }) => {
            bounds.push([coords.lat, coords.lng]);
            const rating   = lead.Rating   ? `<br><svg class="inline-icon" style="color:#f59e0b;fill:#f59e0b;width:13px;height:13px;" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> <strong>${escapeHtml(lead.Rating)}</strong>` : "";
            const phone    = lead.Phone    ? `<br><svg class="inline-icon" style="color:var(--accent);width:13px;height:13px;" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg> <a href="tel:${escapeHtml(lead.Phone)}">${escapeHtml(lead.Phone)}</a>` : "";
            const website  = lead.Website  ? `<br><svg class="inline-icon" style="color:var(--accent);width:13px;height:13px;" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg> <a href="${escapeHtml(lead.Website)}" target="_blank" rel="noreferrer">Website</a>` : "";
            const mapsLink = lead.GoogleMapsUrl ? `<br><svg class="inline-icon" style="color:var(--accent);width:13px;height:13px;" viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg> <a href="${escapeHtml(lead.GoogleMapsUrl)}" target="_blank" rel="noreferrer">Open in Google Maps</a>` : "";
            const popup = `<div style="min-width:210px;font-size:13px;line-height:1.65">
                <strong style="font-size:14px;color:#1e293b">${escapeHtml(lead.Name)}</strong><br>
                <span style="color:#64748b;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em">${escapeHtml(lead.Category || "")}</span>
                ${rating}${phone}
                <div style="font-size:11px;color:#94a3b8;margin-top:5px">${escapeHtml(lead.Address || "")}</div>
                ${website}${mapsLink}
            </div>`;
            L.marker([coords.lat, coords.lng], { icon: pinIcon }).addTo(map).bindPopup(popup);
        });
    }

    if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [50, 50] });
    } else if (bounds.length === 1) {
        map.setView(bounds[0], initialZoom);
    }
};
let currentLeadFilter = "all";
let currentLeadSearch = "";

function renderLeadTable(leads, context = {}) {
    if (!leads || !leads.length) {
        return '<div class="empty">No leads were extracted for this search. Try a broader city or different business keyword.</div>';
    }

    activeLeadDataset = leads;
    const totalLeads = leads.length;
    const withPhoneCount = leads.filter(l => l.Phone && l.Phone.trim()).length;
    const withWebsiteCount = leads.filter(l => l.Website && l.Website.trim()).length;
    const withEmailCount = leads.filter(l => l.Email && l.Email.trim()).length;
    const highRatedCount = leads.filter(l => parseFloat(l.Rating || 0) >= 4.0).length;

    const filteredLeads = leads.filter(lead => {
        if (currentLeadFilter === "phone" && (!lead.Phone || !lead.Phone.trim())) return false;
        if (currentLeadFilter === "website" && (!lead.Website || !lead.Website.trim())) return false;
        if (currentLeadFilter === "email" && (!lead.Email || !lead.Email.trim())) return false;
        if (currentLeadFilter === "rated" && parseFloat(lead.Rating || 0) < 4.0) return false;

        if (currentLeadSearch) {
            const query = currentLeadSearch.toLowerCase();
            const text = `${lead.Name} ${lead.Category} ${lead.Phone} ${lead.Address} ${lead.PinCode} ${lead.City}`.toLowerCase();
            if (!text.includes(query)) return false;
        }
        return true;
    });

    const rows = filteredLeads.map((lead, idx) => {
        const quality = calculateLeadQuality(lead);
        const websiteLink = lead.Website
            ? `<a class="table-pill-link" href="${escapeHtml(lead.Website)}" target="_blank" rel="noreferrer" title="${escapeHtml(lead.Website)}"><svg class="inline-icon" style="width:13px;height:13px;" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>Open Site</a>`
            : '<span class="text-subtle">&mdash;</span>';

        const phoneCell = lead.Phone
            ? `<div class="copyable-cell">
                   <a class="phone-link" href="tel:${escapeHtml(lead.Phone)}">${escapeHtml(lead.Phone)}</a>
                   <button class="icon-copy-btn" type="button" title="Copy Phone Number" onclick="copyTextToClipboard('${escapeHtml(lead.Phone)}', 'Copied phone: ${escapeHtml(lead.Phone)}')"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>
               </div>`
            : '<span class="text-subtle">&mdash;</span>';

        const emailCell = lead.Email
            ? `<div class="copyable-cell">
                   <a class="email-link" href="mailto:${escapeHtml(lead.Email)}">${escapeHtml(lead.Email)}</a>
                   <button class="icon-copy-btn" type="button" title="Copy Email" onclick="copyTextToClipboard('${escapeHtml(lead.Email)}', 'Copied email: ${escapeHtml(lead.Email)}')"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>
               </div>`
            : '<span class="text-subtle">&mdash;</span>';

        const ratingStars = lead.Rating
            ? `<span class="rating-badge"><svg class="inline-icon" style="width:12px;height:12px;margin-right:3px;fill:currentColor;stroke:none;" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>${escapeHtml(lead.Rating)} <small>(${escapeHtml(lead.ReviewCount || lead.Reviews || 0)})</small></span>`
            : '<span class="text-subtle">&mdash;</span>';

        const mapsLink = lead.GoogleMapsUrl
            ? `<a class="maps-icon-link" href="${escapeHtml(lead.GoogleMapsUrl)}" target="_blank" rel="noreferrer" title="Open in Google Maps"><svg class="inline-icon" style="width:12px;height:12px;margin-right:2px;" viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>Map</a>`
            : '';

        return `<tr>
            <td class="col-index">${idx + 1}</td>
            <td class="col-quality">
                <span class="quality-chip ${quality.badgeClass}" title="${quality.tier} (${quality.score}/100)">
                    ${quality.score}%
                </span>
            </td>
            <td class="col-name">
                <div class="name-container">
                    <strong>${escapeHtml(lead.Name)}</strong>
                    ${lead.Category ? `<span class="category-chip">${escapeHtml(lead.Category)}</span>` : ''}
                </div>
            </td>
            <td class="col-phone">${phoneCell}</td>
            <td class="col-email">${emailCell}</td>
            <td class="col-website">${websiteLink}</td>
            <td class="col-address">
                <div class="address-container">
                    <span class="address-text" title="${escapeHtml(lead.Address)}">${escapeHtml(lead.Address || lead.City || '')}</span>
                    ${mapsLink}
                </div>
            </td>
            <td class="col-rating">${ratingStars}</td>
            <td class="col-ai">
                <button type="button" class="ai-pitch-btn" onclick="openAiPitchModal(${idx})" title="⚡ 1-Click Hyper-Personalized Cold Outreach">
                    <svg class="inline-icon" style="width:12px;height:12px;margin-right:3px;" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>⚡ 1-Click Outreach
                </button>
            </td>
        </tr>`;
    }).join("");

    window.currentRenderedLeads = filteredLeads;

    return `
    <div class="results-dashboard-card">
        <!-- CRM Batch Action & Filter Toolbar -->
        <div class="crm-toolbar">
            <div class="crm-filter-chips" role="tablist">
                <button type="button" class="crm-filter-btn ${currentLeadFilter === 'all' ? 'active' : ''}" onclick="applyLeadsFilter('all')">
                    All Leads <span class="chip-count">${totalLeads}</span>
                </button>
                <button type="button" class="crm-filter-btn ${currentLeadFilter === 'phone' ? 'active' : ''}" onclick="applyLeadsFilter('phone')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>With Phone <span class="chip-count">${withPhoneCount}</span>
                </button>
                <button type="button" class="crm-filter-btn ${currentLeadFilter === 'website' ? 'active' : ''}" onclick="applyLeadsFilter('website')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>With Website <span class="chip-count">${withWebsiteCount}</span>
                </button>
                ${withEmailCount > 0 ? `
                <button type="button" class="crm-filter-btn ${currentLeadFilter === 'email' ? 'active' : ''}" onclick="applyLeadsFilter('email')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,12 2,6"></polyline></svg>With Email <span class="chip-count">${withEmailCount}</span>
                </button>` : ''}
                <button type="button" class="crm-filter-btn ${currentLeadFilter === 'rated' ? 'active' : ''}" onclick="applyLeadsFilter('rated')">
                    <svg class="inline-icon" style="fill:currentColor;stroke:none;" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>4.0+ Stars <span class="chip-count">${highRatedCount}</span>
                </button>
            </div>

            <div class="crm-batch-actions">
                <button type="button" class="secondary-button action-btn" onclick="openAiPitchModal(0)" title="Launch 1-Click Hyper-Personalized Outreach Studio for extracted leads" style="color:var(--accent);border-color:var(--accent);">
                    <svg class="inline-icon" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>⚡ 1-Click Outreach Studio
                </button>
                <button type="button" class="secondary-button action-btn" onclick="copyAllLeadsPhones()" title="Copy all extracted phone numbers">
                    <svg class="inline-icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>Copy All Phones (${withPhoneCount})
                </button>
                ${withEmailCount > 0 ? `
                <button type="button" class="secondary-button action-btn" onclick="copyAllLeadsEmails()" title="Copy all extracted email addresses">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,12 2,6"></polyline></svg>Copy Emails (${withEmailCount})
                </button>` : ''}
                <button type="button" class="secondary-button action-btn map-view-btn" onclick="showLeadMap()" title="View all leads on an interactive map">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>View on Map
                </button>
            </div>
        </div>

        <!-- Live Instant Search Bar -->
        <div class="table-search-bar">
            <div class="table-search-input-wrap">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <input id="leadTableSearchInput" type="text" placeholder="Filter current results by business name, phone, category, address or pincode..." value="${escapeHtml(currentLeadSearch)}" oninput="applyLeadsSearch(this.value)">
            </div>
            <div class="search-count-info">
                Showing <strong>${filteredLeads.length}</strong> of ${totalLeads} leads
            </div>
        </div>

        <!-- Modern Data Table -->
        <div class="table-wrap">
            <table class="leads-table">
                <thead>
                    <tr>
                        <th class="col-index">#</th>
                        <th class="col-quality">Score</th>
                        <th class="col-name">Business Name</th>
                        <th class="col-phone">Phone</th>
                        <th class="col-email">Email</th>
                        <th class="col-website">Website</th>
                        <th class="col-address">Location &amp; Address</th>
                        <th class="col-rating">Rating</th>
                        <th class="col-ai">AI Outreach</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows || '<tr><td colspan="9" class="empty-filter">No leads match the selected filter.</td></tr>'}
                </tbody>
            </table>
        </div>
    </div>`;
}

window.applyLeadsFilter = function(filter) {
    currentLeadFilter = filter;
    refreshLeadResultsView();
};

window.applyLeadsSearch = function(text) {
    currentLeadSearch = text;
    refreshLeadResultsView();
};

window.copyAllLeadsPhones = function() {
    if (!activeLeadDataset || !activeLeadDataset.length) return;
    const phones = activeLeadDataset
        .map(l => (l.Phone || "").trim())
        .filter(Boolean);
    const uniquePhones = [...new Set(phones)];
    if (!uniquePhones.length) {
        showToast("No phone numbers found in this dataset", "error");
        return;
    }
    copyTextToClipboard(uniquePhones.join("\n"), `Copied ${uniquePhones.length} unique phone numbers!`);
};

window.copyAllLeadsEmails = function() {
    if (!activeLeadDataset || !activeLeadDataset.length) return;
    const emails = activeLeadDataset
        .map(l => (l.Email || "").trim())
        .filter(Boolean);
    const uniqueEmails = [...new Set(emails)];
    if (!uniqueEmails.length) {
        showToast("No emails found in this dataset", "error");
        return;
    }
    copyTextToClipboard(uniqueEmails.join("\n"), `Copied ${uniqueEmails.length} unique emails!`);
};

function refreshLeadResultsView() {
    const resultsContainer = document.getElementById("results");
    if (!resultsContainer || !activeLeadDataset) return;
    const downloadAction = resultsContainer.querySelector(".download-action");
    const downloadHtml = downloadAction ? downloadAction.outerHTML : "";
    resultsContainer.innerHTML = downloadHtml + renderLeadTable(activeLeadDataset);
    const searchInput = document.getElementById("leadTableSearchInput");
    if (searchInput) {
        searchInput.focus();
        searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
    }
}

window.stopActiveScrape = async function() {
    const btn = document.getElementById("stopScrapeBtn");
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span>Halting...</span>';
    }
    showToast("Stopping scraper and saving leads gathered...", "info");
    try {
        await fetch("/api/scrape-stop", { method: "POST" });
    } catch (err) {
        console.warn("Could not send stop signal:", err);
    }
};

function setStatus(statusBox, state, title, message, stepIndex = 0) {
    statusBox.className = "panel status " + state;
    
    let stepBarHtml = "";
    if (state === "loading") {
        const steps = [
            "1. Browser Initialization",
            "2. Scanning Google Maps",
            "3. Extracting Contacts & Phones",
            "4. Saving & Indexing"
        ];
        stepBarHtml = `
        <div class="scrape-steps-stepper">
            ${steps.map((st, i) => `
                <div class="step-pill ${i <= stepIndex ? 'active' : ''} ${i === stepIndex ? 'current' : ''}">
                    ${st}
                </div>
            `).join("")}
        </div>
        <div class="scrape-progress-track">
            <div class="scrape-progress-fill" style="width: ${Math.min(100, Math.max(15, (stepIndex + 1) * 25))}%;"></div>
        </div>`;
    }

    const stopBtnHtml = state === "loading"
        ? `<button id="stopScrapeBtn" type="button" class="stop-scrape-button" onclick="stopActiveScrape()">
               <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"></rect></svg>
               <span>Stop Scraping</span>
           </button>`
        : "";

    statusBox.innerHTML = `
        <div class="status-content">
            <div class="status-header">
                <div class="status-title-group">
                    <strong>${escapeHtml(title)}</strong>
                    <span>${escapeHtml(message)}</span>
                </div>
                ${stopBtnHtml}
            </div>
            ${stepBarHtml}
        </div>`;
}

function formatLiveProgressNote(progress = {}) {
    if (progress.phase === "pincodes") {
        const pinCodeCount = Number(progress.pinCodeCount || progress.pinCodeAreaCount || 0);
        const checked = Number(progress.checkedPinCodeCandidates || 0);
        const total = Number(progress.totalPinCodeCandidates || 0);
        if (checked && total) {
            return "Unique pincodes verified: " + pinCodeCount + " · checked " + checked + "/" + total;
        }
        return "Unique pincodes: " + pinCodeCount;
    }

    if (progress.searchTargetCount) {
        if (progress.currentPinCode) {
            return "Pincode " + escapeHtml(progress.currentPinCode) + " (" + Number(progress.currentPinCodeIndex || 0) + "/" + Number(progress.currentPinCodeTotal || 0) + ")";
        }

        return "Area crawls " + Number(progress.completedSearchTargets || 0) + "/" + Number(progress.searchTargetCount || 0);
    }

    return progress.message || "Scraping in progress...";
}

function showLeadError(message) {
    const statusBox = document.getElementById("status");
    const results = document.getElementById("results");
    if (!statusBox || !results) return;

    setStatus(statusBox, "error-state", "Scraper Notice", message);
    results.innerHTML = "";
}

function setupLeadSearchChips() {
    const businessInput = document.getElementById("businessInput");
    const cityInput = document.getElementById("cityInput");
    const form = document.getElementById("leadSearchForm");

    document.querySelectorAll("[data-preset-leads]").forEach(button => {
        button.addEventListener("click", () => {
            if (businessInput) {
                businessInput.value = button.dataset.presetLeads;
                if (cityInput && !cityInput.value.trim()) {
                    cityInput.focus();
                } else {
                    businessInput.focus();
                }
            }
        });
    });

    if (form) {
        form.addEventListener("submit", () => {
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

async function setupLeadsPage() {
    if (!pagePath.includes("/leads")) return;

    setupLeadSearchChips();

    let business = (params.get("business") || "").trim();
    let city = (params.get("city") || "").trim();

    if (business && !city) {
        const match = business.match(/^(.*?)\s+(?:in|near|at|around)\s+([a-zA-Z0-9\s,.-]+)$/i);
        if (match && match[1].trim() && match[2].trim()) {
            business = match[1].trim();
            city = match[2].trim();
        } else {
            city = "India";
        }
    }

    const searchTitle = document.getElementById("searchTitle");
    const statusBox = document.getElementById("status");
    const results = document.getElementById("results");
    const leadCount = document.getElementById("leadCount");
    const leadCountNote = document.getElementById("leadCountNote");
    const listingCount = document.getElementById("listingCount");
    const exportName = document.getElementById("exportName");
    const timeTaken = document.getElementById("timeTaken");
    const timeTakenNote = document.getElementById("timeTakenNote");
    const businessInput = document.getElementById("businessInput");
    const cityInput = document.getElementById("cityInput");
    const modeSelect = document.getElementById("modeSelect");

    if (businessInput) businessInput.value = business;
    if (cityInput) cityInput.value = city;
    if (modeSelect && params.get("mode")) modeSelect.value = params.get("mode");

    if (!business) {
        if (searchTitle) searchTitle.textContent = "Precision Lead Finder";
        return;
    }

    searchTitle.textContent = business + (city ? " in " + city : "");
    setStatus(statusBox, "loading", "Initiating Lead Scraper...", "Connecting to Puppeteer headless browser and configuring Google Maps search session.", 0);

    try {
        const search = new URLSearchParams({
            business,
            city: city || "India",
            mode: (params.get("mode") || "quick").trim(),
            asyncJob: "true"
        });

        ["completePinCodeCoverage", "maxSearchTargets", "maxQueries", "maxLinks", "searchConcurrency", "detailConcurrency", "searchDelayMs", "detailDelayMs", "failedSearchDelayMs", "feedTimeoutMs", "navigationTimeoutMs", "detailNavigationTimeoutMs", "maxScrollRounds", "scrollStableRounds", "browserLaunchTimeoutMs", "headless", "strictCityFilter", "maxHighYieldAreas", "cityAreas", "usePinCodeCoverage", "pinCodeOnly", "pinCodes", "maxPinCodes", "pinCodeAliasCount", "pinCodeLookupDelayMs", "pinCodeLookupRetries", "pinCodeRangeLookupDelayMs", "streamPinCodeRangeScrape", "requirePinCodeCountBeforeScrape", "fetchWebsiteEmails", "areaRadiusKm", "areaCoverageRadiusKm", "areaCoverageStepKm", "areaCoverageCount", "areaAliasCount", "keepDuplicateLeads", "detailOpenAttemptsPerTry", "failedLinkRetries", "failedLinkRetryDelayMs"].forEach(key => {
            const value = params.get(key);
            if (value !== null) search.set(key, value);
        });

        const response = await fetch("/api/leads?" + search.toString());
        let data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not scrape leads.");
        }

        let mapAutoShown = false;
        let job = null;
        if (response.status === 202 && data.id) {
            job = data;

            while (job.status === "running") {
                const progress = job.progress || {};
                const phase = progress.phase || "";
                let stepIdx = 1;
                if (phase === "browser") stepIdx = 0;
                else if (phase === "maps-search" || phase === "pincodes" || phase === "areas") stepIdx = 1;
                else if (phase === "details" || Number(progress.processedLinks || 0) > 0) stepIdx = 2;

                // When the bar reaches "2. Scanning Google Maps", automatically show the map below the bar and mark the chosen city
                if (!mapAutoShown && stepIdx >= 1) {
                    mapAutoShown = true;
                    window.showLeadMap(city);
                }

                leadCount.textContent = Number(progress.leadCount || 0);
                leadCountNote.textContent = formatLiveProgressNote(progress);
                listingCount.textContent = Number(progress.totalLinks || 0);
                exportName.textContent = progress.fileName || "Saving dataset...";
                timeTaken.textContent = job.durationLabel || progress.durationLabel || "0s";
                timeTakenNote.textContent = progress.processedLinks
                    ? `Analyzed ${Number(progress.processedLinks || 0)} place listings`
                    : "Live search underway";

                setStatus(statusBox, "loading", "Scraping Leads...", progress.message || "Scanning Google Maps listings and extracting details.", stepIdx);

                await wait(3000);
                const jobResponse = await fetch("/api/scrape-job?id=" + encodeURIComponent(job.id));
                job = await jobResponse.json();

                if (!jobResponse.ok) {
                    throw new Error(job.error || "Could not read scrape progress.");
                }
            }

            if (job.status === "stopped") {
                data = job.result || { results: [], totalLinks: 0, fileName: "leads.xlsx" };
            } else if (job.status === "failed") {
                throw new Error(job.error || "Scrape failed.");
            } else {
                data = job.result;
            }
            if (!data) throw new Error("Scrape finished without a result payload.");
        } else {
            // Instant or cached results: show map directly with city
            window.showLeadMap(city);
        }

        activeLeadDataset = data.results || [];
        window.showLeadMap(city);

        const isStopped = job && job.status === "stopped";
        const searchTargetNote = data.searchTargetCount
            ? "Completed " + data.searchTargetCount + " targeted crawls"
            : "Completed for " + city;

        leadCount.textContent = (data.results || []).length;
        leadCountNote.textContent = searchTargetNote;
        listingCount.textContent = data.totalLinks || 0;
        exportName.textContent = data.fileName || "leads.xlsx";
        timeTaken.textContent = (job && job.durationLabel) || data.durationLabel || "0s";
        timeTakenNote.textContent = isStopped ? "Scrape stopped early by user" : (data.averageMsPerLead
            ? "Speed: " + Math.round(data.averageMsPerLead / 1000) + "s / lead"
            : "Completed");

        if (isStopped) {
            setStatus(statusBox, "stopped", "Scraping Stopped by User", `Crawler stopped. Saved ${(data.results || []).length} leads gathered so far into database and workbook.`, 3);
        } else {
            setStatus(statusBox, "done", "Scrape Completed Successfully", `Extracted ${data.results.length} verified business leads across ${data.searchTargetCount || 1} search operations in ${data.durationLabel || "0s"}.`, 3);
        }

        if (getSettings().notifications.scrapeComplete && "Notification" in window) {
            if (Notification.permission === "granted") new Notification("Lead Scrape Complete", { body: `Scraped ${data.results.length} leads for ${business} in ${city}.` });
            else if (Notification.permission !== "denied") Notification.requestPermission();
        }

        results.innerHTML = `
            <div class="download-action">
                <div class="export-banner-left">
                    <span class="export-label">Export Leads:</span>
                    ${renderExportButtons({ business, city })}
                </div>
                <a class="secondary-button icon-button legacy-download" href="/download?file=${encodeURIComponent(data.fileName)}" title="Download raw Excel file">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    <span>Download Excel (${escapeHtml(data.fileName)})</span>
                </a>
            </div>
            ${renderLeadTable(data.results, { business, city })}`;

        saveHistory({
            business,
            city,
            count: data.results.length,
            totalLinks: data.totalLinks,
            durationLabel: data.durationLabel,
            durationMs: data.durationMs,
            fileName: data.fileName,
            scrapeMode: data.scrapeMode,
            searchTargetCount: data.searchTargetCount
        });
    } catch (error) {
        if (getSettings().notifications.errorAlert) window.alert("Scraper notice: " + error.message);
        showLeadError(error.message);
    }
}

/* ==========================================================
   LEAD MANAGEMENT SYSTEM & CRM REAL-TIME PIPELINE LOGIC
   ========================================================== */

const CRM_LEADS_STORAGE_KEY = "leadSphere_crm_leads";
const CRM_TEAM_STORAGE_KEY = "leadSphere_crm_team";
const CRM_ACTIVE_USER_KEY = "leadSphere_crm_active_user";

const DEFAULT_CRM_TEAM = [
    { id: "team_admin", name: "Admin", email: "admin@leadsphere.com", role: "Administrator" },
    { id: "team_sumit", name: "Sumit", email: "xyz@gmail.com", role: "Sales Lead" },
    { id: "team_alex", name: "Alex", email: "alex@leadsphere.com", role: "SDR" },
    { id: "team_rahul", name: "Rahul", email: "rahul@leadsphere.com", role: "Closer" }
];

let currentCrmLeads = [];
let currentCrmTeam = [...DEFAULT_CRM_TEAM];
let currentCrmView = "kanban";
let currentCrmScope = "mine"; // "mine" or "all"

function getActiveCrmUser() {
    try {
        const stored = localStorage.getItem(CRM_ACTIVE_USER_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && parsed.email) return parsed;
        }
    } catch (_) {}

    const session = getSession();
    if (session && session.email && session.email !== "user@example.com") {
        return {
            name: session.name || "Sumit",
            email: session.email,
            role: session.role || "Sales Lead"
        };
    }

    // Default active profile requested by user: Sumit (xyz@gmail.com)
    const defaultUser = { name: "Sumit", email: "xyz@gmail.com", role: "Sales Lead" };
    setActiveCrmUser(defaultUser);
    return defaultUser;
}

function setActiveCrmUser(user) {
    try {
        localStorage.setItem(CRM_ACTIVE_USER_KEY, JSON.stringify(user));
        // Also update standard app session
        setSession({
            name: user.name,
            email: user.email,
            role: user.role || "Sales Lead",
            company: "LeadSphere"
        });
        hydrateUser(user);
    } catch (_) {}
}

function hydrateCrmSessionHeader() {
    const user = getActiveCrmUser();
    const avatarEl = document.getElementById("crmCurrentAvatar");
    const nameEl = document.getElementById("crmCurrentName");
    const emailEl = document.getElementById("crmCurrentEmail");
    const roleEl = document.getElementById("crmCurrentRole");
    const txtScopeMyLeads = document.getElementById("txtScopeMyLeads");

    if (avatarEl) avatarEl.textContent = initials(user.name, user.email);
    if (nameEl) nameEl.textContent = user.name || "Sumit";
    if (emailEl) emailEl.textContent = user.email || "xyz@gmail.com";
    if (roleEl) roleEl.textContent = user.role || "Sales Lead";
    if (txtScopeMyLeads) txtScopeMyLeads.textContent = `${user.name}'s Leads`;
}

function isLeadAssignedToActiveUser(lead, activeUser = getActiveCrmUser()) {
    if (!lead) return false;
    const userEmail = (activeUser.email || "").toLowerCase().trim();
    const userName = (activeUser.name || "").toLowerCase().trim();

    if (lead.assigneeEmail && lead.assigneeEmail.toLowerCase().trim() === userEmail) {
        return true;
    }

    const assignee = (lead.assignee || "").toLowerCase().trim();
    if (!assignee || assignee === "unassigned") return false;

    if (assignee.includes(userName) || userName.includes(assignee)) {
        return true;
    }

    if (userEmail && assignee.includes(userEmail)) {
        return true;
    }

    return false;
}

async function fetchCrmServerData() {
    try {
        const res = await fetch("/api/crm/data");
        if (res.ok) {
            const data = await res.json();
            if (data && data.ok) {
                if (Array.isArray(data.team) && data.team.length) {
                    currentCrmTeam = data.team;
                    try {
                        localStorage.setItem(CRM_TEAM_STORAGE_KEY, JSON.stringify(data.team));
                    } catch (_) {}
                }
                if (Array.isArray(data.leads)) {
                    currentCrmLeads = data.leads;
                    try {
                        localStorage.setItem(CRM_LEADS_STORAGE_KEY, JSON.stringify(data.leads));
                    } catch (_) {}
                }
                return;
            }
        }
    } catch (_) {}

    // Fallback to local cache if offline
    try {
        const storedLeads = localStorage.getItem(CRM_LEADS_STORAGE_KEY);
        if (storedLeads) currentCrmLeads = JSON.parse(storedLeads);
        const storedTeam = localStorage.getItem(CRM_TEAM_STORAGE_KEY);
        if (storedTeam) currentCrmTeam = JSON.parse(storedTeam);
    } catch (_) {}
}

function populateCrmDropdowns() {
    const filterSelect = document.getElementById("crmAssigneeFilter");
    const addAssigneeSelect = document.getElementById("addLeadAssignee");
    const activeVal = filterSelect ? filterSelect.value : "all";

    const teamOptions = [
        '<option value="all">All Team Members</option>',
        '<option value="Unassigned">Unassigned</option>',
        ...currentCrmTeam.map(m => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)} (${escapeHtml(m.email)})</option>`)
    ].join("");

    if (filterSelect) {
        filterSelect.innerHTML = teamOptions;
        filterSelect.value = activeVal;
    }

    if (addAssigneeSelect) {
        const activeUser = getActiveCrmUser();
        addAssigneeSelect.innerHTML = [
            `<option value="${escapeHtml(activeUser.name)}">Assign to Me (${escapeHtml(activeUser.name)})</option>`,
            '<option value="Unassigned">Unassigned</option>',
            ...currentCrmTeam.filter(m => m.name !== activeUser.name).map(m => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)} (${escapeHtml(m.email)})</option>`)
        ].join("");
    }
}

window.setCrmScopeFilter = function(scope) {
    currentCrmScope = scope;
    const btnMine = document.getElementById("btnScopeMyLeads");
    const btnAll = document.getElementById("btnScopeAllLeads");
    if (btnMine) btnMine.classList.toggle("active", scope === "mine");
    if (btnAll) btnAll.classList.toggle("active", scope === "all");

    // Reset toolbar assignee filter if in "mine"
    const assigneeFilter = document.getElementById("crmAssigneeFilter");
    if (assigneeFilter && scope === "mine") {
        assigneeFilter.value = "all";
    }

    renderCrmKanban();
};

window.switchCrmView = function(view) {
    currentCrmView = view;
    document.querySelectorAll(".crm-view-btn").forEach(btn => btn.classList.remove("active"));
    const activeBtn = document.getElementById(view === "kanban" ? "btnViewKanban" : (view === "table" ? "btnViewTable" : "btnViewFiles"));
    if (activeBtn) activeBtn.classList.add("active");

    const kanban = document.getElementById("crmKanbanView");
    const table = document.getElementById("crmTableView");
    const files = document.getElementById("crmFilesView");

    if (kanban) kanban.classList.toggle("hidden", view !== "kanban");
    if (table) table.classList.toggle("hidden", view !== "table");
    if (files) files.classList.toggle("hidden", view !== "files");

    if (view === "kanban" || view === "table") {
        renderCrmKanban();
    }
};

window.onCrmFilterChange = function() {
    renderCrmKanban();
};

window.onCrmDragStart = function(event, leadId) {
    event.dataTransfer.setData("text/plain", leadId);
    event.dataTransfer.effectAllowed = "move";
    const el = event.currentTarget;
    if (el) el.classList.add("dragging");
};

window.onCrmDragOver = function(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    event.currentTarget.classList.add("drag-over");
};

window.onCrmDragLeave = function(event) {
    event.currentTarget.classList.remove("drag-over");
};

window.onCrmDrop = function(event, targetStage) {
    event.preventDefault();
    event.currentTarget.classList.remove("drag-over");
    const leadId = event.dataTransfer.getData("text/plain");
    document.querySelectorAll(".crm-lead-card.dragging").forEach(card => card.classList.remove("dragging"));
    if (!leadId) return;
    updateCrmLeadStage(leadId, targetStage);
};

window.updateCrmLeadStage = async function(leadId, newStage) {
    const lead = currentCrmLeads.find(l => String(l.id) === String(leadId));
    if (!lead || lead.stage === newStage) return;

    lead.stage = newStage;
    renderCrmKanban();

    const stageNames = { cold: "Cold Prospects", warm: "Warm Follow-ups", hot: "Hot Deals", won: "Closed / Won" };
    showToast(`"${lead.Name}" moved to ${stageNames[newStage] || newStage}!`, "success");

    // Persist real-time to server
    try {
        await fetch("/api/crm/lead", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: leadId, stage: newStage })
        });
    } catch (_) {}
};

window.updateCrmLeadAssignee = async function(leadId, newAssignee) {
    const lead = currentCrmLeads.find(l => String(l.id) === String(leadId));
    if (!lead) return;

    const matchedMember = currentCrmTeam.find(m => m.name.toLowerCase() === newAssignee.toLowerCase());
    lead.assignee = newAssignee;
    lead.assigneeEmail = matchedMember ? matchedMember.email : "";

    renderCrmKanban();
    showToast(`"${lead.Name}" assigned to ${newAssignee}!`, "success");

    // Persist real-time to server
    try {
        await fetch("/api/crm/lead", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id: leadId,
                assignee: newAssignee,
                assigneeEmail: lead.assigneeEmail
            })
        });
    } catch (_) {}
};

window.deleteCrmLead = async function(leadId) {
    const lead = currentCrmLeads.find(l => String(l.id) === String(leadId));
    if (!lead) return;
    if (!confirm(`Delete "${lead.Name}" from CRM pipeline?`)) return;

    currentCrmLeads = currentCrmLeads.filter(l => String(l.id) !== String(leadId));
    renderCrmKanban();
    showToast(`Lead "${lead.Name}" removed.`, "success");

    try {
        await fetch(`/api/crm/lead?id=${encodeURIComponent(leadId)}`, { method: "DELETE" });
    } catch (_) {}
};

window.openAiPitchForCrmLead = function(leadId) {
    const lead = currentCrmLeads.find(l => String(l.id) === String(leadId));
    if (!lead) return;
    openAiPitchModal(lead);
};

/* Modal 1: Add Custom Lead */
window.openAddLeadModal = function() {
    populateCrmDropdowns();
    const modal = document.getElementById("modalAddLead");
    if (modal) {
        modal.classList.remove("hidden");
        const nameInput = document.getElementById("addLeadName");
        if (nameInput) {
            nameInput.value = "";
            nameInput.focus();
        }
    }
};

window.closeAddLeadModal = function() {
    const modal = document.getElementById("modalAddLead");
    if (modal) modal.classList.add("hidden");
};

window.handleCreateLeadSubmit = async function(event) {
    event.preventDefault();
    const name = (document.getElementById("addLeadName")?.value || "").trim();
    if (!name) {
        showToast("Please enter a business name.", "error");
        return;
    }

    const phone = (document.getElementById("addLeadPhone")?.value || "").trim();
    const email = (document.getElementById("addLeadEmail")?.value || "").trim();
    const city = (document.getElementById("addLeadCity")?.value || "").trim();
    const category = (document.getElementById("addLeadCategory")?.value || "").trim() || "Business";
    const assignee = document.getElementById("addLeadAssignee")?.value || getActiveCrmUser().name;
    const stage = document.getElementById("addLeadStage")?.value || "cold";
    const rating = document.getElementById("addLeadRating")?.value || "4.8";
    const website = (document.getElementById("addLeadWebsite")?.value || "").trim();
    const notes = (document.getElementById("addLeadNotes")?.value || "").trim();

    const matchedMember = currentCrmTeam.find(m => m.name.toLowerCase() === assignee.toLowerCase());

    const newLeadPayload = {
        Name: name,
        Phone: phone,
        Email: email,
        City: city,
        Address: city,
        Category: category,
        Rating: rating,
        ReviewCount: "15",
        Website: website,
        GoogleMapsUrl: "",
        stage: stage,
        assignee: assignee,
        assigneeEmail: matchedMember ? matchedMember.email : "",
        notes: notes
    };

    closeAddLeadModal();

    try {
        const res = await fetch("/api/crm/lead", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newLeadPayload)
        });
        if (res.ok) {
            const data = await res.json();
            if (data.ok && data.lead) {
                currentCrmLeads.unshift(data.lead);
                renderCrmKanban();
                showToast(`Lead "${name}" added to pipeline and assigned to ${assignee}!`, "success");
                return;
            }
        }
    } catch (_) {}

    // Fallback client-side creation
    const localLead = {
        ...newLeadPayload,
        id: `crm_local_${Date.now()}`
    };
    currentCrmLeads.unshift(localLead);
    renderCrmKanban();
    showToast(`Lead "${name}" added to pipeline!`, "success");
};

/* Modal 2: Add Team Member */
window.openAddTeamMemberModal = function() {
    const modal = document.getElementById("modalAddTeamMember");
    if (modal) {
        modal.classList.remove("hidden");
        const nameInput = document.getElementById("addMemberName");
        if (nameInput) {
            nameInput.value = "";
            nameInput.focus();
        }
    }
};

window.closeAddTeamMemberModal = function() {
    const modal = document.getElementById("modalAddTeamMember");
    if (modal) modal.classList.add("hidden");
};

window.handleCreateTeamMemberSubmit = async function(event) {
    event.preventDefault();
    const name = (document.getElementById("addMemberName")?.value || "").trim();
    const email = (document.getElementById("addMemberEmail")?.value || "").trim().toLowerCase();
    const role = (document.getElementById("addMemberRole")?.value || "Sales Representative").trim();

    if (!name || !email) {
        showToast("Name and email are required.", "error");
        return;
    }

    closeAddTeamMemberModal();

    try {
        const res = await fetch("/api/crm/team", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, role })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.ok && data.member) {
                currentCrmTeam.push(data.member);
                populateCrmDropdowns();
                showToast(`Team member "${name}" (${email}) added! You can now assign leads or login as them.`, "success");
                return;
            }
        }
    } catch (_) {}

    const localMember = { id: `team_${Date.now()}`, name, email, role };
    currentCrmTeam.push(localMember);
    populateCrmDropdowns();
    showToast(`Team member "${name}" added!`, "success");
};

/* Modal 3: Switch Active Account / Login */
window.openSwitchUserModal = function() {
    renderSwitchUserMemberList();
    const modal = document.getElementById("modalSwitchUser");
    if (modal) modal.classList.remove("hidden");
};

window.closeSwitchUserModal = function() {
    const modal = document.getElementById("modalSwitchUser");
    if (modal) modal.classList.add("hidden");
};

function renderSwitchUserMemberList() {
    const listEl = document.getElementById("switchUserMemberList");
    if (!listEl) return;
    const activeUser = getActiveCrmUser();

    listEl.innerHTML = currentCrmTeam.map(m => {
        const isActive = (m.email || "").toLowerCase() === (activeUser.email || "").toLowerCase();
        const myLeadsCount = currentCrmLeads.filter(l => isLeadAssignedToActiveUser(l, m)).length;

        return `
            <div class="crm-member-switch-card ${isActive ? 'active' : ''}" onclick="loginAsMember('${escapeHtml(m.email)}')">
                <span class="crm-session-avatar" style="width:34px;height:34px;font-size:13px;">${escapeHtml(initials(m.name, m.email))}</span>
                <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;">
                        <strong style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.name)}</strong>
                        ${isActive ? '<span style="font-size:9px;background:#10b981;color:#fff;padding:1px 5px;border-radius:4px;font-weight:700;">CURRENT</span>' : ''}
                    </div>
                    <small style="color:var(--text-muted);font-size:11px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.email)}</small>
                    <span style="font-size:10px;color:#4f46e5;font-weight:600;">${myLeadsCount} assigned leads</span>
                </div>
            </div>
        `;
    }).join("");
}

window.loginAsMember = function(email) {
    const matched = currentCrmTeam.find(m => (m.email || "").toLowerCase() === String(email).toLowerCase());
    if (matched) {
        setActiveCrmUser({
            name: matched.name,
            email: matched.email,
            role: matched.role || "Sales Lead"
        });
    } else {
        const name = email.split("@")[0].replace(/[._-]+/g, " ");
        setActiveCrmUser({
            name: name || "Team Member",
            email: email,
            role: "Sales Representative"
        });
    }

    hydrateCrmSessionHeader();
    closeSwitchUserModal();
    // Default to "My Leads" view for the new user
    setCrmScopeFilter("mine");
    populateCrmDropdowns();
    showToast(`Logged in as ${getActiveCrmUser().name}! Viewing assigned leads.`, "success");
};

window.handleQuickLoginSubmit = function(event) {
    event.preventDefault();
    const email = (document.getElementById("quickLoginEmail")?.value || "").trim().toLowerCase();
    if (!email) return;
    loginAsMember(email);
};

window.triggerImportScrapedLeads = async function() {
    showToast("Importing freshly scraped leads from database...", "info");
    const activeUser = getActiveCrmUser();
    try {
        const res = await fetch("/api/crm/import-scraped", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ limit: 40, defaultAssignee: activeUser.name })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.ok) {
                await fetchCrmServerData();
                renderCrmKanban();
                showToast(`Success! Imported ${data.importedCount} new leads from Google Maps scraper into CRM.`, "success");
                return;
            }
        }
    } catch (_) {}
    showToast("Could not import scraped leads. Please ensure scraper has scraped leads in database.", "error");
};

window.exportCrmPipeline = function() {
    if (!currentCrmLeads.length) {
        showToast("No leads in pipeline to export.", "error");
        return;
    }
    const headers = ["Business Name", "Pipeline Stage", "Assignee", "Assignee Email", "Category", "City", "Phone", "Email", "Rating", "Reviews", "Website", "Notes", "Google Maps URL"];
    const rows = currentCrmLeads.map(l => [
        `"${(l.Name || '').replace(/"/g, '""')}"`,
        `"${(l.stage || 'cold').toUpperCase()}"`,
        `"${(l.assignee || 'Unassigned').replace(/"/g, '""')}"`,
        `"${(l.assigneeEmail || '').replace(/"/g, '""')}"`,
        `"${(l.Category || '').replace(/"/g, '""')}"`,
        `"${(l.City || '').replace(/"/g, '""')}"`,
        `"${(l.Phone || '').replace(/"/g, '""')}"`,
        `"${(l.Email || '').replace(/"/g, '""')}"`,
        `"${l.Rating || ''}"`,
        `"${l.ReviewCount || ''}"`,
        `"${(l.Website || '').replace(/"/g, '""')}"`,
        `"${(l.notes || '').replace(/"/g, '""')}"`,
        `"${(l.GoogleMapsUrl || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `LeadSphere_CRM_Pipeline_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("CRM Pipeline exported successfully to CSV!", "success");
};

function renderCrmKanban() {
    const activeUser = getActiveCrmUser();
    const searchVal = (document.getElementById("crmSearchInput")?.value || "").toLowerCase().trim();
    const assigneeVal = document.getElementById("crmAssigneeFilter")?.value || "all";

    // Scope counts
    const myLeadsTotal = currentCrmLeads.filter(l => isLeadAssignedToActiveUser(l, activeUser)).length;
    const allLeadsTotal = currentCrmLeads.length;

    const countMyEl = document.getElementById("countMyLeads");
    const countAllEl = document.getElementById("countAllLeads");
    if (countMyEl) countMyEl.textContent = myLeadsTotal;
    if (countAllEl) countAllEl.textContent = allLeadsTotal;

    // Filter leads based on scope and search
    const filtered = currentCrmLeads.filter(lead => {
        if (currentCrmScope === "mine") {
            if (!isLeadAssignedToActiveUser(lead, activeUser)) return false;
        } else if (assigneeVal !== "all") {
            if ((lead.assignee || "").toLowerCase() !== assigneeVal.toLowerCase()) return false;
        }

        if (searchVal) {
            const haystack = `${lead.Name} ${lead.Category} ${lead.City} ${lead.Phone} ${lead.Email} ${lead.assignee} ${lead.notes}`.toLowerCase();
            if (!haystack.includes(searchVal)) return false;
        }
        return true;
    });

    const total = filtered.length;
    const cold = filtered.filter(l => l.stage === "cold");
    const warm = filtered.filter(l => l.stage === "warm");
    const hot = filtered.filter(l => l.stage === "hot");
    const won = filtered.filter(l => l.stage === "won");

    const elTotal = document.getElementById("crmMetricTotal");
    const elCold = document.getElementById("crmMetricCold");
    const elWarm = document.getElementById("crmMetricWarm");
    const elHot = document.getElementById("crmMetricHot");
    const elWon = document.getElementById("crmMetricWon");

    if (elTotal) elTotal.textContent = total;
    if (elCold) elCold.textContent = cold.length;
    if (elWarm) elWarm.textContent = warm.length;
    if (elHot) elHot.textContent = hot.length;
    if (elWon) elWon.textContent = won.length;

    const bCold = document.getElementById("badgeCountCold");
    const bWarm = document.getElementById("badgeCountWarm");
    const bHot = document.getElementById("badgeCountHot");
    const bWon = document.getElementById("badgeCountWon");

    if (bCold) bCold.textContent = cold.length;
    if (bWarm) bWarm.textContent = warm.length;
    if (bHot) bHot.textContent = hot.length;
    if (bWon) bWon.textContent = won.length;

    const teamNames = ["Unassigned", ...currentCrmTeam.map(m => m.name)];

    const renderCard = lead => {
        const cleanPhone = (lead.Phone || "").replace(/[^0-9+]/g, "");
        const waPhone = cleanPhone.replace(/^\+/, "");
        const email = lead.Email || "";
        const isAssignedToMe = isLeadAssignedToActiveUser(lead, activeUser);

        return `
        <div class="crm-lead-card" draggable="true" ondragstart="onCrmDragStart(event, '${escapeHtml(lead.id)}')" data-lead-id="${escapeHtml(lead.id)}">
            <div class="crm-card-top">
                <h4 class="crm-card-title">${escapeHtml(lead.Name)}</h4>
                <div style="display:flex;align-items:center;gap:4px;">
                    ${lead.Rating ? `
                        <span class="crm-card-rating-badge">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                            ${escapeHtml(lead.Rating)}
                        </span>
                    ` : ''}
                    <button type="button" class="crm-modal-close" style="font-size:16px;padding:2px 6px;" title="Delete lead" onclick="deleteCrmLead('${escapeHtml(lead.id)}')">&times;</button>
                </div>
            </div>

            <div style="display:flex;align-items:center;gap:6px;margin:2px 0 6px;">
                <span class="crm-card-category">${escapeHtml(lead.Category || "Business")}</span>
                ${isAssignedToMe ? '<span style="font-size:10px;background:#10b981;color:#fff;padding:1px 6px;border-radius:10px;font-weight:700;">Assigned to You</span>' : ''}
            </div>

            ${lead.City ? `
                <div class="crm-card-meta-line">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                    <span>${escapeHtml(lead.City)}</span>
                </div>
            ` : ''}

            ${lead.Phone ? `
                <div class="crm-card-meta-line">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                    <span>${escapeHtml(lead.Phone)}</span>
                </div>
            ` : ''}

            ${lead.notes ? `
                <div style="font-size:11px;color:var(--text-muted);background:rgba(0,0,0,0.03);padding:4px 8px;border-radius:6px;margin:6px 0;border-left:2px solid #4f46e5;">
                    ${escapeHtml(lead.notes)}
                </div>
            ` : ''}

            <div class="crm-card-actions">
                ${cleanPhone ? `
                    <a class="crm-btn-contact" href="tel:${cleanPhone}" title="Call ${escapeHtml(lead.Phone)}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                    </a>
                    <a class="crm-btn-contact whatsapp" href="https://wa.me/${waPhone}" target="_blank" rel="noopener" title="WhatsApp Message">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                    </a>
                ` : ''}

                ${email ? `
                    <a class="crm-btn-contact" href="mailto:${email}" title="Email ${escapeHtml(email)}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,12 2,6"></polyline></svg>
                    </a>
                ` : ''}

                <button type="button" class="crm-btn-pitch" onclick="openAiPitchForCrmLead('${escapeHtml(lead.id)}')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                    <span>1-Click Pitch</span>
                </button>
            </div>

            <div class="crm-card-controls">
                <div class="crm-card-assignee-wrap">
                    <span>Assignee</span>
                    <select class="crm-card-select" onchange="updateCrmLeadAssignee('${escapeHtml(lead.id)}', this.value)">
                        ${teamNames.map(m => `<option value="${escapeHtml(m)}" ${(lead.assignee || '').toLowerCase() === m.toLowerCase() ? 'selected' : ''}>${escapeHtml(m)}</option>`).join("")}
                    </select>
                </div>
                <div class="crm-card-stage-wrap">
                    <span>Stage</span>
                    <select class="crm-card-select" onchange="updateCrmLeadStage('${escapeHtml(lead.id)}', this.value)">
                        <option value="cold" ${lead.stage === 'cold' ? 'selected' : ''}>❄️ Cold</option>
                        <option value="warm" ${lead.stage === 'warm' ? 'selected' : ''}>🔥 Warm</option>
                        <option value="hot" ${lead.stage === 'hot' ? 'selected' : ''}>⚡ Hot</option>
                        <option value="won" ${lead.stage === 'won' ? 'selected' : ''}>🏆 Won</option>
                    </select>
                </div>
            </div>
        </div>
        `;
    };

    const cCardsCold = document.getElementById("columnCardsCold");
    const cCardsWarm = document.getElementById("columnCardsWarm");
    const cCardsHot = document.getElementById("columnCardsHot");
    const cCardsWon = document.getElementById("columnCardsWon");

    const emptyHint = currentCrmScope === "mine"
        ? `No leads assigned to ${activeUser.name} in this stage.<br><button type="button" class="ghost-button" style="font-size:11px;padding:3px 8px;margin-top:6px;" onclick="setCrmScopeFilter('all')">View All Pipeline Leads</button>`
        : 'No leads here.<br>Drag leads into this column.';

    if (cCardsCold) cCardsCold.innerHTML = cold.length ? cold.map(renderCard).join("") : `<div class="empty-column-msg" style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${emptyHint}</div>`;
    if (cCardsWarm) cCardsWarm.innerHTML = warm.length ? warm.map(renderCard).join("") : `<div class="empty-column-msg" style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${emptyHint}</div>`;
    if (cCardsHot) cCardsHot.innerHTML = hot.length ? hot.map(renderCard).join("") : `<div class="empty-column-msg" style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${emptyHint}</div>`;
    if (cCardsWon) cCardsWon.innerHTML = won.length ? won.map(renderCard).join("") : `<div class="empty-column-msg" style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${emptyHint}</div>`;

    const tableBody = document.getElementById("crmTableBody");
    if (tableBody) {
        if (!filtered.length) {
            tableBody.innerHTML = `<tr><td colspan="7" class="empty-state">No matching leads in pipeline. ${currentCrmScope === 'mine' ? '<a href="javascript:void(0)" onclick="setCrmScopeFilter(\'all\')">Switch to All Pipeline Leads</a>' : ''}</td></tr>`;
        } else {
            tableBody.innerHTML = filtered.map(lead => `
                <tr>
                    <td>
                        <strong>${escapeHtml(lead.Name)}</strong>
                        <br><small class="muted">${escapeHtml(lead.Category || "")}</small>
                    </td>
                    <td>
                        ${lead.Phone ? `<div>${escapeHtml(lead.Phone)}</div>` : '<span class="muted">-</span>'}
                        ${lead.Email ? `<small class="muted">${escapeHtml(lead.Email)}</small>` : ''}
                    </td>
                    <td>${escapeHtml(lead.City || "-")}</td>
                    <td>
                        <select class="crm-card-select" onchange="updateCrmLeadStage('${escapeHtml(lead.id)}', this.value)">
                            <option value="cold" ${lead.stage === 'cold' ? 'selected' : ''}>❄️ Cold</option>
                            <option value="warm" ${lead.stage === 'warm' ? 'selected' : ''}>🔥 Warm</option>
                            <option value="hot" ${lead.stage === 'hot' ? 'selected' : ''}>⚡ Hot</option>
                            <option value="won" ${lead.stage === 'won' ? 'selected' : ''}>🏆 Won</option>
                        </select>
                    </td>
                    <td>
                        <select class="crm-card-select" onchange="updateCrmLeadAssignee('${escapeHtml(lead.id)}', this.value)">
                            ${teamNames.map(m => `<option value="${escapeHtml(m)}" ${(lead.assignee || '').toLowerCase() === m.toLowerCase() ? 'selected' : ''}>${escapeHtml(m)}</option>`).join("")}
                        </select>
                    </td>
                    <td>
                        <button type="button" class="crm-btn-pitch" onclick="openAiPitchForCrmLead('${escapeHtml(lead.id)}')">
                            <svg class="inline-icon" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                            <span>1-Click Pitch</span>
                        </button>
                    </td>
                    <td>
                        <div style="display:flex;align-items:center;gap:4px;">
                            ${lead.Phone ? `<a href="tel:${lead.Phone.replace(/[^0-9+]/g, '')}" class="crm-btn-contact" title="Call"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg></a>` : ''}
                            <button type="button" class="crm-btn-contact" style="color:var(--danger);" title="Delete" onclick="deleteCrmLead('${escapeHtml(lead.id)}')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>
                        </div>
                    </td>
                </tr>
            `).join("");
        }
    }
}

async function setupSavedLeadsPage() {
    if (!pagePath.includes("/saved-leads")) return;

    hydrateCrmSessionHeader();
    await fetchCrmServerData();
    populateCrmDropdowns();
    renderCrmKanban();

    const fileList = document.getElementById("fileList");
    const fileListSummary = document.getElementById("fileListSummary");
    if (fileList) {
        const filesData = await loadSavedFiles();
        renderPaginatedSavedFiles(fileList, fileListSummary, filesData.files || []);
    }
}

function setupSettings(session) {
    if (!pagePath.includes("/settings")) return;

    const settings = getSettings();
    const message = document.getElementById("settingsMessage");
    const exportForm = document.getElementById("exportSettingsForm");
    const notificationForm = document.getElementById("notificationSettingsForm");
    const appearanceForm = document.getElementById("appearanceSettingsForm");
    const aiSettingsForm = document.getElementById("aiSettingsForm");
    const securityForm = document.getElementById("securitySettingsForm");
    const restoreInput = document.getElementById("restoreDataInput");
    const deleteConfirm = document.getElementById("deleteLeadsConfirm");
    const deleteButton = document.getElementById("deleteAllLeadsButton");
    const setMessage = text => {
        if (message) message.textContent = "";
        showToast(text, /error|failed|could not|enter|type/i.test(text) ? "error" : "success");
    };

    if (exportForm) {
        exportForm.elements.defaultFormat.value = settings.export.defaultFormat;
        exportForm.querySelectorAll('input[name="fields"]').forEach(input => {
            input.checked = settings.export.fields.includes(input.value);
        });
        exportForm.addEventListener("submit", event => {
            event.preventDefault();
            const form = new FormData(exportForm);
            const next = getSettings();
            next.export.defaultFormat = String(form.get("defaultFormat") || "xlsx");
            next.export.fields = form.getAll("fields").map(String);
            saveSettings(next);
            refreshExportLinks();
            setMessage("Export settings saved.");
        });
    }

    if (notificationForm) {
        notificationForm.elements.scrapeComplete.checked = settings.notifications.scrapeComplete;
        notificationForm.elements.errorAlert.checked = settings.notifications.errorAlert;
        notificationForm.addEventListener("submit", event => {
            event.preventDefault();
            const next = getSettings();
            next.notifications.scrapeComplete = notificationForm.elements.scrapeComplete.checked;
            next.notifications.errorAlert = notificationForm.elements.errorAlert.checked;
            saveSettings(next);
            if (next.notifications.scrapeComplete && "Notification" in window && Notification.permission === "default") {
                Notification.requestPermission();
            }
            setMessage("Notification settings saved.");
        });
    }

    if (appearanceForm) {
        appearanceForm.elements.theme.value = settings.appearance.theme;
        appearanceForm.addEventListener("submit", event => {
            event.preventDefault();
            const next = getSettings();
            next.appearance.theme = String(new FormData(appearanceForm).get("theme") || "light");
            saveSettings(next);
            applyAppearance();
            setMessage("Appearance saved.");
        });
    }

    if (aiSettingsForm) {
        const savedAiConfig = JSON.parse(localStorage.getItem("leadSphere_ai_config") || "{}");
        if (savedAiConfig.offering && aiSettingsForm.elements.aiOffering) {
            aiSettingsForm.elements.aiOffering.value = savedAiConfig.offering;
        }
        if (savedAiConfig.tone && aiSettingsForm.elements.aiTone) {
            aiSettingsForm.elements.aiTone.value = savedAiConfig.tone;
        }
        aiSettingsForm.addEventListener("submit", event => {
            event.preventDefault();
            const config = {
                offering: (aiSettingsForm.elements.aiOffering?.value || "").trim(),
                tone: aiSettingsForm.elements.aiTone?.value || "professional"
            };
            localStorage.setItem("leadSphere_ai_config", JSON.stringify(config));
            setMessage("AI Sales preferences saved successfully.");
        });
    }

    restoreInput?.addEventListener("change", async () => {
        const file = restoreInput.files && restoreInput.files[0];
        if (!file) return;
        try {
            const database = JSON.parse(await file.text());
            const response = await fetch("/api/database-restore", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(database)
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Restore failed.");
            setMessage("Data restored. Leads: " + Number(data.summary?.leadCount || 0));
        } catch (error) {
            setMessage(error.message);
        } finally {
            restoreInput.value = "";
        }
    });

    deleteButton?.addEventListener("click", async () => {
        if ((deleteConfirm?.value || "") !== "DELETE") {
            setMessage("Type DELETE before deleting all leads.");
            return;
        }
        const response = await fetch("/api/database-leads", { method: "DELETE" });
        const data = await response.json();
        if (!response.ok) {
            setMessage(data.error || "Could not delete leads.");
            return;
        }
        deleteConfirm.value = "";
        setMessage("All leads deleted.");
    });

    securityForm?.addEventListener("submit", event => {
        event.preventDefault();
        const password = String(new FormData(securityForm).get("password") || "").trim();
        if (!password) {
            setMessage("Enter a new password first.");
            return;
        }
        const account = getAccount() || session || DEFAULT_SESSION;
        writeJson(ACCOUNT_KEY, { ...account, passwordUpdatedAt: new Date().toISOString() });
        securityForm.reset();
        setMessage("Password changed.");
    });

    document.querySelector("[data-logout-all]")?.addEventListener("click", () => {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = "/";
    });
}

function setupProfile(session) {
    if (!pagePath.includes("/profile") || !session) return;

    const profileInitials = document.getElementById("profileInitials");
    const profileName = document.getElementById("profileName");
    const profileEmail = document.getElementById("profileEmail");
    const profileSearchCount = document.getElementById("profileSearchCount");
    const profileForm = document.getElementById("profileForm");
    const profileMessage = document.getElementById("profileMessage");

    profileInitials.textContent = initials(session.name, session.email);
    profileName.textContent = session.name || "Lead Scraper User";
    profileEmail.textContent = session.email || "";
    profileSearchCount.textContent = getHistory().length;

    ["name", "email", "company", "role", "phone"].forEach(field => {
        if (profileForm.elements[field]) profileForm.elements[field].value = session[field] || "";
    });

    profileForm.addEventListener("submit", event => {
        event.preventDefault();
        const form = new FormData(profileForm);
        const updated = {
            ...session,
            name: String(form.get("name") || "").trim(),
            email: String(form.get("email") || "").trim(),
            company: String(form.get("company") || "").trim(),
            role: String(form.get("role") || "").trim(),
            phone: String(form.get("phone") || "").trim()
        };

        writeJson(ACCOUNT_KEY, updated);
        setSession(updated);
        hydrateUser(updated);
        profileInitials.textContent = initials(updated.name, updated.email);
        profileName.textContent = updated.name;
        profileEmail.textContent = updated.email;
        profileMessage.textContent = "Profile saved.";
    });
}

/* ==========================================================
   AI OUTREACH & STRATEGY STUDIO CLIENT SYSTEM
   ========================================================== */

/* ==========================================================
   AI OUTREACH & STRATEGY STUDIO CLIENT SYSTEM
   ========================================================== */

let currentActivePitchLead = null;
let currentPitchLeadIndex = 0;
let currentPitchData = null;
let currentSelectedSubject = "";

const SAMPLE_DEMO_LEADS = [
    {
        Name: "Apex Dental & Implant Care",
        Category: "Dental Clinic",
        City: "Bandra, Mumbai",
        Address: "Hill Road, Bandra West, Mumbai",
        Phone: "+91 98200 12345",
        Rating: "4.8",
        ReviewCount: "94",
        Website: ""
    },
    {
        Name: "IronFit Premium Gymnasium",
        Category: "Fitness Center",
        City: "Indiranagar, Bangalore",
        Address: "100ft Road, Indiranagar, Bengaluru",
        Phone: "+91 99000 88776",
        Rating: "4.9",
        ReviewCount: "185",
        Website: "https://ironfit-sample.com"
    },
    {
        Name: "Aura Luxe Interior Studio",
        Category: "Interior Designer",
        City: "South Extension, Delhi",
        Address: "Ring Road, South Ext 1, New Delhi",
        Phone: "+91 98111 22334",
        Rating: "4.6",
        ReviewCount: "42",
        Website: ""
    },
    {
        Name: "The Roast Room Specialty Cafe",
        Category: "Cafe & Roastery",
        City: "Koregaon Park, Pune",
        Address: "Lane 6, Koregaon Park, Pune",
        Phone: "+91 97654 32100",
        Rating: "4.5",
        ReviewCount: "310",
        Website: "https://roastroom-sample.com"
    }
];

window.getAvailablePitchLeads = async function() {
    if (window.currentRenderedLeads && window.currentRenderedLeads.length > 0) {
        return window.currentRenderedLeads;
    }
    if (activeLeadDataset && activeLeadDataset.length > 0) {
        return activeLeadDataset;
    }
    try {
        const res = await fetch("/api/stored-leads?limit=30");
        const data = await res.json();
        if (data.leads && data.leads.length > 0) {
            return data.leads;
        }
    } catch (e) {
        // fallback
    }
    return SAMPLE_DEMO_LEADS;
};

window.openAiPitchModal = async function(target) {
    let leads = window.currentRenderedLeads || activeLeadDataset;
    if (!leads || !leads.length) {
        leads = await getAvailablePitchLeads();
        window.currentRenderedLeads = leads;
    }

    let lead = null;
    let idx = 0;

    if (typeof target === "number") {
        idx = Math.max(0, Math.min(target, leads.length - 1));
        lead = leads[idx];
    } else if (target && typeof target === "object") {
        lead = target;
        const found = leads.findIndex(l => (l.Name || l.Business) === (lead.Name || lead.Business));
        if (found >= 0) {
            idx = found;
        } else {
            leads = [lead, ...leads];
            window.currentRenderedLeads = leads;
            idx = 0;
        }
    } else {
        idx = 0;
        lead = leads[0] || SAMPLE_DEMO_LEADS[0];
    }

    currentActivePitchLead = lead;
    currentPitchLeadIndex = idx;
    
    const savedConfig = JSON.parse(localStorage.getItem("leadSphere_ai_config") || "{}");
    const defaultOffering = savedConfig.offering || "Website Design, Local SEO & Automated Booking Systems";
    const defaultTone = savedConfig.tone || "professional";

    const existing = document.getElementById("aiPitchModalOverlay");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "aiPitchModalOverlay";
    overlay.className = "ai-modal-overlay";
    overlay.innerHTML = `
        <div class="ai-modal-container">
            <div class="ai-modal-header">
                <div class="ai-modal-header-meta">
                    <div class="ai-modal-eyebrow">
                        <svg class="inline-icon" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                        ⚡ 1-Click Hyper-Personalized Cold Outreach Generator
                    </div>
                    <h3 class="ai-modal-title" id="aiModalHeaderTitle">${escapeHtml(lead.Name || lead.Business || 'Business')}</h3>
                    <p class="ai-modal-subtitle" id="aiModalHeaderSubtitle">${escapeHtml(lead.Category || 'Local Business')} &bull; ${escapeHtml(lead.City || lead.Address || 'Local Area')}</p>
                </div>
                <div style="display:flex; align-items:center;">
                    <div class="ai-modal-lead-nav">
                        <button type="button" class="ai-nav-btn" ${idx <= 0 ? 'disabled' : ''} onclick="navigateAiLeadModal(-1)">&larr; Prev</button>
                        <span id="aiNavCounter">${idx + 1} of ${leads.length}</span>
                        <button type="button" class="ai-nav-btn" ${idx >= leads.length - 1 ? 'disabled' : ''} onclick="navigateAiLeadModal(1)">Next &rarr;</button>
                    </div>
                    <button type="button" class="ai-modal-close-btn" onclick="closeAiPitchModal()">&times;</button>
                </div>
            </div>

            <!-- Prospect Selector Bar & Custom Business Trigger -->
            <div style="padding: 12px 24px 0 24px;">
                <div class="ai-prospect-picker-bar">
                    <span style="font-size:12px; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Prospect:</span>
                    <select id="aiProspectSelect" class="ai-prospect-select" onchange="onAiProspectSelectChange(this.value)">
                        ${leads.map((l, i) => `
                            <option value="${i}" ${i === idx ? 'selected' : ''}>
                                ${escapeHtml(l.Name || l.Business || 'Lead ' + (i+1))} (${escapeHtml(l.Category || l.City || 'Business')})
                            </option>
                        `).join('')}
                    </select>
                    <button type="button" class="ai-toggle-custom-btn" onclick="toggleAiCustomBusinessForm()">
                        + Enter Any Custom Business
                    </button>
                </div>

                <!-- Custom Business Input Form -->
                <div id="aiCustomBusinessForm" class="ai-custom-business-form">
                    <span style="font-size:12px;font-weight:700;color:var(--accent);display:block;margin-bottom:8px;">GENERATE OUTREACH FOR ANY CUSTOM BUSINESS:</span>
                    <div class="ai-custom-input-grid">
                        <label>
                            Business Name *
                            <input id="customLeadName" type="text" placeholder="e.g. FitZone Gym" value="${escapeHtml(lead.Name || '')}">
                        </label>
                        <label>
                            Category / Trade
                            <input id="customLeadCategory" type="text" placeholder="e.g. Gym & Fitness" value="${escapeHtml(lead.Category || '')}">
                        </label>
                        <label>
                            City / Location
                            <input id="customLeadCity" type="text" placeholder="e.g. Jaipur" value="${escapeHtml(lead.City || '')}">
                        </label>
                        <label>
                            Phone Number
                            <input id="customLeadPhone" type="text" placeholder="e.g. +91 98765 43210" value="${escapeHtml(lead.Phone || '')}">
                        </label>
                        <label>
                            Website URL
                            <input id="customLeadWebsite" type="text" placeholder="e.g. https://example.com (or blank)" value="${escapeHtml(lead.Website || '')}">
                        </label>
                        <label>
                            Rating &amp; Reviews
                            <input id="customLeadRating" type="text" placeholder="e.g. 4.8 (85 reviews)" value="${lead.Rating ? `${lead.Rating} (${lead.ReviewCount || lead.Reviews || 0} reviews)` : ''}">
                        </label>
                    </div>
                    <div style="display:flex; justify-content:flex-end; gap:8px;">
                        <button type="button" class="secondary-button" style="padding:6px 12px;font-size:12px;" onclick="toggleAiCustomBusinessForm()">Cancel</button>
                        <button type="button" class="button" style="padding:6px 14px;font-size:12px;min-height:34px;" onclick="generateCustomAiPitch()">⚡ Generate Live Pitch for This Business</button>
                    </div>
                </div>
            </div>

            <div class="ai-modal-body" id="aiModalBodyContent">
                <div style="text-align:center; padding: 40px 20px;">
                    <svg class="inline-icon" style="width:28px;height:28px;stroke:var(--accent);animation:spin 1s linear infinite;" viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>
                    <p style="margin-top:12px;font-size:14px;color:var(--text-muted);font-weight:600;">Analyzing prospect data & generating tailored sales pitch with Groq AI...</p>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.addEventListener("click", e => {
        if (e.target === overlay) closeAiPitchModal();
    });

    await renderAiPitchContent(lead, defaultOffering, defaultTone);
};

window.onAiProspectSelectChange = function(indexStr) {
    const idx = parseInt(indexStr, 10);
    if (!isNaN(idx)) {
        openAiPitchModal(idx);
    }
};

window.toggleAiCustomBusinessForm = function() {
    const form = document.getElementById("aiCustomBusinessForm");
    if (form) {
        form.classList.toggle("active");
        if (form.classList.contains("active")) {
            const input = document.getElementById("customLeadName");
            if (input) input.focus();
        }
    }
};

window.generateCustomAiPitch = function() {
    const name = (document.getElementById("customLeadName")?.value || "").trim();
    if (!name) {
        showToast("Please enter a business name", "error");
        return;
    }
    const category = (document.getElementById("customLeadCategory")?.value || "").trim() || "Local Business";
    const city = (document.getElementById("customLeadCity")?.value || "").trim() || "India";
    const phone = (document.getElementById("customLeadPhone")?.value || "").trim();
    const website = (document.getElementById("customLeadWebsite")?.value || "").trim();
    const ratingStr = (document.getElementById("customLeadRating")?.value || "").trim();

    let rating = 4.5;
    let reviews = 40;
    const ratingMatch = ratingStr.match(/(\d(?:\.\d)?)/);
    if (ratingMatch) rating = parseFloat(ratingMatch[1]) || 4.5;
    const reviewMatch = ratingStr.match(/\((\d+)/);
    if (reviewMatch) reviews = parseInt(reviewMatch[1], 10) || 40;

    const customLead = {
        Name: name,
        Business: name,
        Category: category,
        City: city,
        Address: city,
        Phone: phone,
        Website: website,
        Rating: rating,
        ReviewCount: reviews
    };

    openAiPitchModal(customLead);
};

window.navigateAiLeadModal = function(step) {
    const leads = window.currentRenderedLeads || activeLeadDataset || [];
    const nextIdx = currentPitchLeadIndex + step;
    if (nextIdx >= 0 && nextIdx < leads.length) {
        openAiPitchModal(nextIdx);
    }
};

window.openDemoAiPitch = function() {
    openAiPitchModal(0);
};

async function renderAiPitchContent(lead, offering, tone) {
    try {
        const response = await fetch("/api/ai-pitch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lead, offering, tone })
        });
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}. Please refresh the page.`);
        }
        const res = await response.json();
        if (!res.ok || !res.pitch) throw new Error(res.error || "Failed to generate pitch");
        
        currentPitchData = res.pitch;
        const intel = res.pitch.intelligence;
        const email = res.pitch.coldEmail;
        const whatsapp = res.pitch.whatsapp;
        const call = res.pitch.callScript;

        const bodyContainer = document.getElementById("aiModalBodyContent");
        if (!bodyContainer) return;

        bodyContainer.innerHTML = `
            <!-- Strategic ICP Intelligence Card -->
            <div class="ai-intel-card">
                <div class="ai-intel-header">
                    <span class="ai-tier-label">${escapeHtml(intel.tier)}</span>
                    <span class="ai-score-badge">ICP Score: ${intel.score}%</span>
                </div>
                <div class="ai-strategic-angle">
                    <strong>Recommended Strategic Hook:</strong> ${escapeHtml(intel.strategicAngle)}
                </div>
                <div class="ai-intel-points">
                    <div class="ai-point-col">
                        <strong>Verified Strengths</strong>
                        <ul class="ai-point-list strengths">
                            ${intel.strengths.map(s => `<li>${escapeHtml(s)}</li>`).join("") || '<li>Standard business presence</li>'}
                        </ul>
                    </div>
                    <div class="ai-point-col">
                        <strong>Growth Opportunities / Bottlenecks</strong>
                        <ul class="ai-point-list vulnerabilities">
                            ${intel.vulnerabilities.map(v => `<li>${escapeHtml(v)}</li>`).join("") || '<li>Scalable digital marketing expansion</li>'}
                        </ul>
                    </div>
                </div>
            </div>

            <!-- Customizer Controls -->
            <div class="ai-modal-controls">
                <div class="ai-control-group" style="flex:1;">
                    <label for="aiPitchOfferingInput">Your Product / Agency Service Pitch:</label>
                    <input id="aiPitchOfferingInput" type="text" value="${escapeHtml(offering)}" placeholder="e.g. Website Design, SEO, WhatsApp Automation...">
                </div>
                <div class="ai-control-group" style="width:160px;">
                    <label for="aiPitchToneSelect">Pitch Tone:</label>
                    <select id="aiPitchToneSelect" onchange="regenerateAiPitch()">
                        <option value="professional" ${tone === 'professional' ? 'selected' : ''}>Professional B2B</option>
                        <option value="casual" ${tone === 'casual' ? 'selected' : ''}>Casual & Direct</option>
                        <option value="roi" ${tone === 'roi' ? 'selected' : ''}>High-ROI & Urgent</option>
                    </select>
                </div>
                <button type="button" class="secondary-button" style="padding:8px 14px;font-size:12px;height:35px;" onclick="regenerateAiPitch()">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M23 4v6h-6"></path><path d="M1 20v-6h6"></path><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>Update
                </button>
            </div>

            <!-- Channel Selector Tabs -->
            <div class="ai-channel-tabs" role="tablist">
                <button type="button" id="tabBtnEmail" class="ai-tab-btn active" onclick="switchAiModalTab('email')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,12 2,6"></polyline></svg>Cold Email
                </button>
                <button type="button" id="tabBtnWhatsapp" class="ai-tab-btn" onclick="switchAiModalTab('whatsapp')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>WhatsApp Hook
                </button>
                <button type="button" id="tabBtnCall" class="ai-tab-btn" onclick="switchAiModalTab('call')">
                    <svg class="inline-icon" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>Cold Call Script
                </button>
            </div>

            <!-- Panel 1: Cold Email -->
            <div id="aiPanelEmail" class="ai-content-panel active">
                <div class="ai-subject-selector">
                    <label>Tested High-Open Subject Lines (Click to pick):</label>
                    ${email.subjectLines.map((subj, sIdx) => `
                        <div class="ai-subject-item ${sIdx === 0 ? 'selected' : ''}" onclick="selectAiSubjectLine(${sIdx}, this)">
                            <span>${escapeHtml(subj)}</span>
                            <button type="button" class="icon-copy-btn" title="Copy Subject" onclick="event.stopPropagation(); copyTextToClipboard('${escapeHtml(subj)}', 'Subject line copied!')">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                            </button>
                        </div>
                    `).join("")}
                </div>
                <div class="ai-text-preview" id="aiEmailBodyText">${escapeHtml(email.body)}</div>
                <div class="ai-action-footer">
                    <button type="button" class="ai-btn-copy" onclick="copyAiPitchContent('email')">
                        <svg class="inline-icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>Copy Full Email
                    </button>
                </div>
            </div>

            <!-- Panel 2: WhatsApp Hook -->
            <div id="aiPanelWhatsapp" class="ai-content-panel">
                <div class="ai-text-preview" id="aiWhatsappBodyText">${escapeHtml(whatsapp.text)}</div>
                <div class="ai-action-footer">
                    <button type="button" class="ai-btn-copy" onclick="copyAiPitchContent('whatsapp')">
                        <svg class="inline-icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>Copy Message
                    </button>
                    ${whatsapp.phoneNumber ? `
                        <a href="${escapeHtml(whatsapp.url)}" target="_blank" rel="noreferrer" class="ai-btn-whatsapp">
                            <svg class="inline-icon" style="stroke:none;fill:currentColor;width:15px;height:15px;" viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>Open & Send on WhatsApp
                        </a>
                    ` : `
                        <button type="button" class="secondary-button" disabled title="No phone number extracted">No Phone Available</button>
                    `}
                </div>
            </div>

            <!-- Panel 3: Phone Cold Call Script -->
            <div id="aiPanelCall" class="ai-content-panel">
                <div class="ai-call-script-block">
                    <div class="ai-script-part">
                        <strong>1. 10-Second Pattern Interrupt Opener</strong>
                        <p>${escapeHtml(call.opener)}</p>
                    </div>
                    <div class="ai-script-part">
                        <strong>2. Value Hook & Market Bridge</strong>
                        <p>${escapeHtml(call.hook)}</p>
                    </div>
                    <div class="ai-script-part">
                        <strong>3. Frictionless Next Step / CTA</strong>
                        <p>${escapeHtml(call.callToAction)}</p>
                    </div>
                    <div style="margin-top:6px;">
                        <span style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;display:block;margin-bottom:8px;">Live Objection Handling Matrix</span>
                        ${call.objections.map(obj => `
                            <div class="ai-objection-box">
                                <div class="ai-objection-title">${escapeHtml(obj.objection)}</div>
                                <div class="ai-objection-response">${escapeHtml(obj.response)}</div>
                            </div>
                        `).join("")}
                    </div>
                </div>
                <div class="ai-action-footer">
                    <button type="button" class="ai-btn-copy" onclick="copyAiPitchContent('call')">
                        <svg class="inline-icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>Copy Full Call Script
                    </button>
                </div>
            </div>
        `;
    } catch (err) {
        const bodyContainer = document.getElementById("aiModalBodyContent");
        if (bodyContainer) {
            bodyContainer.innerHTML = `
                <div class="empty" style="color:var(--danger);padding:30px 20px;">
                    Failed to generate AI pitch: ${escapeHtml(err.message)}
                </div>
            `;
        }
    }
}

window.closeAiPitchModal = function() {
    const overlay = document.getElementById("aiPitchModalOverlay");
    if (overlay) overlay.remove();
};

window.switchAiModalTab = function(tabName) {
    ["email", "whatsapp", "call"].forEach(t => {
        const btn = document.getElementById("tabBtn" + t.charAt(0).toUpperCase() + t.slice(1));
        const panel = document.getElementById("aiPanel" + t.charAt(0).toUpperCase() + t.slice(1));
        if (btn) btn.classList.toggle("active", t === tabName);
        if (panel) panel.classList.toggle("active", t === tabName);
    });
};

window.selectAiSubjectLine = function(index, el) {
    document.querySelectorAll(".ai-subject-item").forEach(item => item.classList.remove("selected"));
    if (el) el.classList.add("selected");
    if (currentPitchData && currentPitchData.coldEmail && currentPitchData.coldEmail.subjectLines[index]) {
        currentSelectedSubject = currentPitchData.coldEmail.subjectLines[index];
    }
};

window.regenerateAiPitch = function() {
    if (!currentActivePitchLead) return;
    const offeringInput = document.getElementById("aiPitchOfferingInput");
    const toneSelect = document.getElementById("aiPitchToneSelect");
    const offering = offeringInput ? offeringInput.value.trim() : "";
    const tone = toneSelect ? toneSelect.value : "professional";
    renderAiPitchContent(currentActivePitchLead, offering, tone);
};

window.copyAiPitchContent = function(type) {
    if (!currentPitchData) return;
    if (type === "email") {
        const subject = currentSelectedSubject || currentPitchData.coldEmail.selectedSubject || currentPitchData.coldEmail.subjectLines[0];
        const fullEmail = `Subject: ${subject}\n\n${currentPitchData.coldEmail.body}`;
        copyTextToClipboard(fullEmail, "Full Cold Email copied to clipboard!");
    } else if (type === "whatsapp") {
        copyTextToClipboard(currentPitchData.whatsapp.text, "WhatsApp pitch copied to clipboard!");
    } else if (type === "call") {
        const call = currentPitchData.callScript;
        const text = `COLD CALL SCRIPT\n\n1. Opener:\n${call.opener}\n\n2. Hook:\n${call.hook}\n\n3. Call To Action:\n${call.callToAction}\n\nObjection Handling:\n${call.objections.map(o => `${o.objection}\n-> ${o.response}`).join("\n\n")}`;
        copyTextToClipboard(text, "Cold Call Script copied to clipboard!");
    }
};

window.executeAiSmartPrompt = async function(customPrompt) {
    const input = document.getElementById("aiSmartPromptInput");
    const promptText = customPrompt || (input ? input.value.trim() : "");
    if (!promptText) {
        showToast("Please type a search query for the AI Assistant", "error");
        if (input) input.focus();
        return;
    }

    try {
        const res = await fetch(`/api/ai-parse-prompt?prompt=${encodeURIComponent(promptText)}`);
        if (!res.ok) {
            throw new Error(`Server returned status ${res.status}. Please refresh the page.`);
        }
        const data = await res.json();
        if (!data.ok || !data.parsed) throw new Error("Could not parse prompt");

        const { business, city, mode } = data.parsed;

        const businessInput = document.getElementById("businessInput") || document.getElementById("dashBusinessInput");
        const cityInput = document.getElementById("cityInput") || document.getElementById("dashCityInput");
        const modeSelect = document.getElementById("modeSelect") || document.getElementById("dashModeSelect");

        if (businessInput && business) {
            businessInput.value = business;
            businessInput.focus();
        }
        if (cityInput && city) {
            cityInput.value = city;
        }
        if (modeSelect && mode) {
            modeSelect.value = mode;
        }

        showToast(`AI Assistant auto-filled: ${business} in ${city || 'India'}!`, "success");
        if (input) input.value = "";
    } catch (err) {
        showToast("AI Parsing failed: " + err.message, "error");
    }
};

window.setAiSmartPromptExample = function(text) {
    const input = document.getElementById("aiSmartPromptInput");
    if (input) {
        input.value = text;
        executeAiSmartPrompt(text);
    }
};

function setupMobileBottomNav() {
    if (isAuthPage) return;
    
    let existingNav = document.querySelector(".mobile-bottom-nav");
    const path = window.location.pathname.toLowerCase();

    const navItems = [
        {
            route: "/dashboard",
            label: "Dashboard",
            icon: '<svg class="mobile-nav-icon" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>',
            isActive: path.includes("dashboard") || path === "/"
        },
        {
            route: "/leads",
            label: "Lead Finder",
            icon: '<svg class="mobile-nav-icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>',
            isActive: path.includes("leads") && !path.includes("saved-leads")
        },
        {
            route: "/saved-leads",
            label: "Saved Leads",
            icon: '<svg class="mobile-nav-icon" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>',
            isActive: path.includes("saved-leads")
        },
        {
            route: "/profile",
            label: "Profile",
            icon: '<svg class="mobile-nav-icon" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
            isActive: path.includes("profile")
        },
        {
            route: "/settings",
            label: "Settings",
            icon: '<svg class="mobile-nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
            isActive: path.includes("settings")
        }
    ];

    if (!existingNav) {
        existingNav = document.createElement("nav");
        existingNav.className = "mobile-bottom-nav";
        existingNav.setAttribute("aria-label", "Mobile Bottom Navigation");
        document.body.appendChild(existingNav);
    }

    existingNav.innerHTML = navItems.map(item => `
        <a href="${item.route}" class="mobile-nav-item ${item.isActive ? 'active' : ''}">
            ${item.icon}
            <span class="mobile-nav-label">${item.label}</span>
        </a>
    `).join("");
}

if (!redirectingToLocalServer) {
    applyAppearance();
    setupAuthPage();
    const session = requireSession();
    hydrateUser(session);
    setupLogout();
    setupLeadsPage();
    setupSavedLeadsPage();
    setupProfile(session);
    setupSettings(session);
    setupMobileBottomNav();
    refreshExportLinks();
}
