const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const CRM_DB_PATH = path.join(DATA_DIR, "crm-db.json");

const DEFAULT_TEAM = [
    { id: "team_admin", name: "Admin", email: "admin@leadsphere.com", role: "Administrator" },
    { id: "team_sumit", name: "Sumit", email: "xyz@gmail.com", role: "Sales Lead" },
    { id: "team_alex", name: "Alex", email: "alex@leadsphere.com", role: "SDR" },
    { id: "team_rahul", name: "Rahul", email: "rahul@leadsphere.com", role: "Closer" }
];

function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

function createInitialCrmDatabase() {
    const now = new Date().toISOString();
    return {
        version: 1,
        createdAt: now,
        updatedAt: now,
        team: [...DEFAULT_TEAM],
        leads: []
    };
}

function readCrmDatabase() {
    ensureDataDir();
    if (!fs.existsSync(CRM_DB_PATH)) {
        const initial = createInitialCrmDatabase();
        writeCrmDatabase(initial);
        return initial;
    }

    try {
        const raw = fs.readFileSync(CRM_DB_PATH, "utf8");
        const data = JSON.parse(raw);
        return {
            ...createInitialCrmDatabase(),
            ...data,
            team: Array.isArray(data.team) && data.team.length ? data.team : [...DEFAULT_TEAM],
            leads: Array.isArray(data.leads) ? data.leads : []
        };
    } catch {
        const initial = createInitialCrmDatabase();
        writeCrmDatabase(initial);
        return initial;
    }
}

function writeCrmDatabase(data) {
    ensureDataDir();
    const payload = {
        ...data,
        updatedAt: new Date().toISOString()
    };
    const tempPath = `${CRM_DB_PATH}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tempPath, CRM_DB_PATH);
    return payload;
}

function getCrmData() {
    const db = readCrmDatabase();
    return {
        team: db.team,
        leads: db.leads,
        updatedAt: db.updatedAt
    };
}

function addCrmLead(leadData) {
    const db = readCrmDatabase();
    const now = new Date().toISOString();
    const newLead = {
        id: `crm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        Name: String(leadData.Name || leadData.name || "New Prospect").trim(),
        Phone: String(leadData.Phone || leadData.phone || "").trim(),
        Email: String(leadData.Email || leadData.email || "").trim(),
        Address: String(leadData.Address || leadData.address || "").trim(),
        City: String(leadData.City || leadData.city || "").trim(),
        Category: String(leadData.Category || leadData.category || "General Business").trim(),
        Rating: String(leadData.Rating || leadData.rating || "4.5").trim(),
        ReviewCount: String(leadData.ReviewCount || leadData.reviewCount || leadData.Reviews || "10").trim(),
        Website: String(leadData.Website || leadData.website || "").trim(),
        GoogleMapsUrl: String(leadData.GoogleMapsUrl || leadData.googleMapsUrl || "").trim(),
        stage: ["cold", "warm", "hot", "won"].includes(leadData.stage) ? leadData.stage : "cold",
        assignee: String(leadData.assignee || "Unassigned").trim(),
        assigneeEmail: String(leadData.assigneeEmail || "").trim(),
        notes: String(leadData.notes || "").trim(),
        isCustom: true,
        createdAt: now,
        updatedAt: now
    };

    // Prepend to top of list
    db.leads.unshift(newLead);
    writeCrmDatabase(db);
    return newLead;
}

function updateCrmLead(leadId, updates) {
    const db = readCrmDatabase();
    const index = db.leads.findIndex(l => String(l.id) === String(leadId));
    if (index === -1) {
        return null;
    }

    const current = db.leads[index];
    const updated = {
        ...current,
        ...updates,
        stage: updates.stage && ["cold", "warm", "hot", "won"].includes(updates.stage) ? updates.stage : current.stage,
        updatedAt: new Date().toISOString()
    };

    db.leads[index] = updated;
    writeCrmDatabase(db);
    return updated;
}

function deleteCrmLead(leadId) {
    const db = readCrmDatabase();
    const initialLen = db.leads.length;
    db.leads = db.leads.filter(l => String(l.id) !== String(leadId));
    if (db.leads.length !== initialLen) {
        writeCrmDatabase(db);
        return true;
    }
    return false;
}

function addCrmTeamMember({ name, email, role }) {
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanRole = String(role || "Sales Representative").trim();

    if (!cleanName) throw new Error("Team member name is required.");
    if (!cleanEmail) throw new Error("Team member email is required.");

    const db = readCrmDatabase();
    // Check if email already exists
    const existing = db.team.find(m => m.email.toLowerCase() === cleanEmail || m.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
        return existing;
    }

    const newMember = {
        id: `team_${Date.now().toString(36)}`,
        name: cleanName,
        email: cleanEmail,
        role: cleanRole,
        addedAt: new Date().toISOString()
    };

    db.team.push(newMember);
    writeCrmDatabase(db);
    return newMember;
}

function deleteCrmTeamMember(memberIdOrEmail) {
    const db = readCrmDatabase();
    const initialLen = db.team.length;
    db.team = db.team.filter(m => m.id !== memberIdOrEmail && m.email.toLowerCase() !== String(memberIdOrEmail).toLowerCase());
    if (db.team.length !== initialLen) {
        writeCrmDatabase(db);
        return true;
    }
    return false;
}

function importScrapedLeadsToCrm(scrapedLeads = [], defaultAssignee = "Unassigned") {
    if (!Array.isArray(scrapedLeads) || !scrapedLeads.length) return 0;
    const db = readCrmDatabase();
    const existingPhones = new Set(db.leads.map(l => String(l.Phone || "").trim()).filter(Boolean));
    const existingNames = new Set(db.leads.map(l => String(l.Name || "").toLowerCase().trim()).filter(Boolean));
    const now = new Date().toISOString();

    let importedCount = 0;
    for (const lead of scrapedLeads) {
        const name = String(lead.Name || "").trim();
        const phone = String(lead.Phone || "").trim();
        if (!name) continue;
        if (phone && existingPhones.has(phone)) continue;
        if (existingNames.has(name.toLowerCase())) continue;

        db.leads.push({
            id: `crm_scraped_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            Name: name,
            Phone: phone,
            Email: String(lead.Email || "").trim(),
            Address: String(lead.Address || "").trim(),
            City: String(lead.City || "").trim(),
            Category: String(lead.Category || "Scraped Lead").trim(),
            Rating: String(lead.Rating || "4.5").trim(),
            ReviewCount: String(lead.ReviewCount || lead.Reviews || "0").trim(),
            Website: String(lead.Website || "").trim(),
            GoogleMapsUrl: String(lead.GoogleMapsUrl || "").trim(),
            stage: "cold",
            assignee: defaultAssignee,
            assigneeEmail: "",
            notes: `Auto-imported from Google Maps lead scraper (${lead.City || "India"})`,
            createdAt: now,
            updatedAt: now
        });

        if (phone) existingPhones.add(phone);
        existingNames.add(name.toLowerCase());
        importedCount++;
    }

    if (importedCount > 0) {
        writeCrmDatabase(db);
    }
    return importedCount;
}

module.exports = {
    CRM_DB_PATH,
    getCrmData,
    addCrmLead,
    updateCrmLead,
    deleteCrmLead,
    addCrmTeamMember,
    deleteCrmTeamMember,
    importScrapedLeadsToCrm,
    readCrmDatabase,
    writeCrmDatabase
};
