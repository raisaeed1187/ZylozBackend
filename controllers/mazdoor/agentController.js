const { sql, getTenantPool, isValidPhone } = require("./_shared");
const { findLoginByEmail, issuePortalCredentials, callerName } = require("./portalCredentials");

// Stored as a JSON array. Accepts a JSON array string, a real array, or
// comma-separated text (what FormData makes of an array, and what the
// agency's quick "Add New Agent" dialog sends).
function normalizeSpecializations(value) {
    if (!value) return null;
    if (Array.isArray(value)) return value.length ? JSON.stringify(value) : null;
    const text = String(value).trim();
    if (!text) return null;
    if (text.startsWith("[")) return text;
    const list = text.split(",").map((s) => s.trim()).filter(Boolean);
    return list.length ? JSON.stringify(list) : null;
}

// Required on create (admin AgentCreation.jsx and the agency's quick "Add New
// Agent" dialog): name, country, phone, email. Returns an error message or null.
function validateNewAgent(formData) {
    const email = String(formData.email || "").trim();
    const missing = [
        ["agentName", "Agent name"],
        ["country", "Country"],
        ["phone", "Phone number"],
    ].filter(([key]) => !String(formData[key] || "").trim()).map(([, label]) => label);
    if (!email) missing.push("Email");
    if (missing.length > 0) return `${missing.join(", ")} required.`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
    if (!isValidPhone(formData.phone)) return "Phone number must contain digits only (e.g. +971 50 123 4567).";
    return null;
}

// Saves a NEW agent (Active — not a self-signup) and issues its portal login,
// emailing the generated password. Shared by the admin screen and the agency
// portal. Returns { saved, message, portalAccess }; throws on validation/save
// errors (with .status = 400).
async function createAgentWithCredentials(req, pool, formData, organizationId) {
    const validationError = validateNewAgent(formData);
    if (validationError) {
        const err = new Error(validationError);
        err.status = 400;
        throw err;
    }
    const email = String(formData.email).trim();
    // Checked before saving so a taken email doesn't leave behind an agent
    // that has no way to log in.
    if (await findLoginByEmail(pool, email)) {
        const err = new Error(`A portal login already exists for ${email}. Use a different email address.`);
        err.status = 400;
        throw err;
    }

    const result = await pool.request()
        .input("ID2", sql.NVarChar(65), null)
        .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
        .input("OrganizationID", sql.NVarChar(65), organizationId || null)
        .input("AgentName", sql.NVarChar(150), String(formData.agentName).trim())
        .input("Country", sql.NVarChar(100), formData.country)
        .input("Phone", sql.NVarChar(30), String(formData.phone).trim())
        .input("Email", sql.NVarChar(150), email)
        .input("Specializations", sql.NVarChar(sql.MAX), normalizeSpecializations(formData.specializations))
        .input("IsPortalSignup", sql.Bit, 0)
        .input("CreatedBy", sql.NVarChar(100), callerName(req))
        .execute("dbo.usp_Mazdoor_Agent_SaveUpdate");
    const saved = result.recordset[0];

    // Agency portal "Add Agent": remember which agency created it (Agents page
    // "My Agents"; only that agency may edit it or resend its credentials).
    if (req.authUser.principalType === "agency" && req.authUser.agencyId && saved?.ID2
        && await hasCreatedByAgencyColumn(req, pool)) {
        await pool.request()
            .input("Id", sql.NVarChar(65), saved.ID2)
            .input("AgencyId", sql.NVarChar(65), req.authUser.agencyId)
            .query(`UPDATE [dbo].[MazdoorAgent] SET [CreatedByAgencyID] = @AgencyId WHERE [ID2] = @Id`);
    }

    let portalAccess;
    let message;
    try {
        portalAccess = await issuePortalCredentials(req, pool, {
            principalType: "agent",
            principalId: saved.ID2,
            email,
            name: formData.agentName,
            organizationId: organizationId || null,
        });
        message = portalAccess.emailSent
            ? `Agent created. Login details sent to ${portalAccess.email}.`
            : `Agent created, but the login email to ${portalAccess.email} could not be sent. Use "Send Credentials" on the agent to retry.`;
    } catch (e) {
        portalAccess = { email, emailSent: false, error: e.message };
        message = `Agent created, but its portal login could not be created (${e.message}). Use "Send Credentials" on the agent to retry.`;
    }

    return { saved, message, portalAccess };
}

// AgentsList.jsx / AgentCreation.jsx read camelCase fields (and, on the list
// screen specifically, `name` rather than `agentName`) but the stored procs
// return the MazdoorAgent columns as-is — same mismatch already fixed for
// agencies/manpower requests/candidates.
function toListRow(row) {
    return {
        ...row,
        id: row.ID2,
        name: row.AgentName || "",
        country: row.Country || "",
        phone: row.Phone || "",
        email: row.Email || "",
        specializations: row.Specializations,
        statusId: row.StatusId || "",
        createdAt: row.CreatedAt,
    };
}

function toDetailsRow(row) {
    if (!row) return null;
    return {
        ...row,
        id: row.ID2,
        agentName: row.AgentName || "",
        country: row.Country || "",
        phone: row.Phone || "",
        email: row.Email || "",
        specializations: row.Specializations,
        statusId: row.StatusId || "",
        organizationId: row.OrganizationID || "",
    };
}

// Admin AgentCreation.jsx. Create also issues the agent's portal login and
// emails the generated password; update is a plain save.
const agentSaveUpdate = async (req, res) => {
    const formData = req.body;

    try {
        const pool = await getTenantPool(req);

        if (!formData.ID2) {
            const { saved, message, portalAccess } = await createAgentWithCredentials(req, pool, formData, formData.organizationId);
            return res.status(200).json({ message, data: { ...saved, portalAccess } });
        }

        if (String(formData.phone || "").trim() && !isValidPhone(formData.phone)) {
            return res.status(400).json({ message: "Phone number must contain digits only (e.g. +971 50 123 4567).", data: null });
        }

        const result = await pool.request()
            .input("ID2", sql.NVarChar(65), formData.ID2 || null)
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .input("OrganizationID", sql.NVarChar(65), formData.organizationId || null)
            .input("AgentName", sql.NVarChar(150), formData.agentName)
            .input("Country", sql.NVarChar(100), formData.country || formData.agentCountry || null)
            .input("Phone", sql.NVarChar(30), formData.phone || formData.agentPhone)
            .input("Email", sql.NVarChar(150), formData.email || formData.agentEmail)
            .input("Specializations", sql.NVarChar(sql.MAX), normalizeSpecializations(formData.specializations))
            .input("IsPortalSignup", sql.Bit, 0)
            .input("CreatedBy", sql.NVarChar(100), req.authUser.username)
            .execute("dbo.usp_Mazdoor_Agent_SaveUpdate");

        res.status(200).json({ message: result.recordset[0].Message, data: result.recordset[0] });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of agentSaveUpdate

// Agency portal: "Add New Agent" inside Assign Agents (AgencyRequestDetail.jsx).
// Agency accounts only; create-only (never edits an existing agent). The agent
// goes into the agency's own tenant/organization, is Active straight away and
// — once its login exists — is visible to every agency (marketplace, see
// getAgentsForAssignment). Returns the new agent in the same shape as the
// agents list so the page can add it to the assignment straight away.
const portalAgentCreate = async (req, res) => {
    try {
        if (req.authUser.principalType !== "agency" || !req.authUser.agencyId) {
            return res.status(403).json({ message: "Only agency accounts can add agents here.", data: null });
        }
        const pool = await getTenantPool(req);
        const formData = { ...req.body };
        delete formData.ID2;

        const { saved, message, portalAccess } = await createAgentWithCredentials(
            req, pool, formData, req.authUser.organizationId || null
        );

        res.status(200).json({
            message,
            data: {
                ...toListRow({
                    ID2: saved.ID2,
                    AgentName: String(formData.agentName).trim(),
                    Country: formData.country,
                    Phone: String(formData.phone).trim(),
                    Email: String(formData.email).trim(),
                    Specializations: normalizeSpecializations(formData.specializations),
                    StatusId: saved.StatusId,
                }),
                portalAccess,
                isMine: true,
            },
        });
    } catch (error) {
        return res.status(error.status || 400).json({ message: error.message, data: null });
    }
};
// end of portalAgentCreate

const getAgentsList = async (req, res) => {
    const { organizationId } = req.body;

    try {
        const pool = await getTenantPool(req);
        const result = await pool.request()
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .input("OrganizationID", sql.NVarChar(65), organizationId || null)
            .execute("dbo.usp_Mazdoor_Agent_List");

        res.status(200).json({ message: "Agents list loaded successfully!", data: result.recordset.map(toListRow) });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getAgentsList

// Marketplace visibility for the "Assign Agents" picker (AgencyRequestDetail.jsx)
// — mirrors getAgenciesForAssignment in agencyController.js. Called from an
// Agency's own portal session (req.authUser.tenantId = that agency's tenant),
// it surfaces both that tenant's own agents AND self-registered agents from
// any other tenant (each identified the same way: a Users login whose
// AgentId/TenantId point back at itself).
const getAgentsForAssignment = async (req, res) => {
    try {
        const pool = await getTenantPool(req);
        const createdByCol = (await hasCreatedByAgencyColumn(req, pool)) ? ",[CreatedByAgencyID]" : "";
        const result = await pool.request()
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .query(`SELECT [ID2],[AgentName],[Country],[Phone],[Email],[Specializations],[StatusId],[CreatedAt]${createdByCol}
                    FROM [dbo].[MazdoorAgent] ma
                    WHERE ma.[IsDeleted] = 0 AND ma.[StatusId] = 'Active'
                      AND (
                            ma.[TenantID] = @TenantID
                            OR EXISTS (SELECT 1 FROM [dbo].[Users] u WHERE u.[AgentId] = ma.[ID2] AND u.[TenantId] = ma.[TenantID])
                          )
                    ORDER BY ma.[AgentName]`);

        // isMine: created by the calling agency (agency portal only).
        const myAgencyId = req.authUser.principalType === "agency" ? req.authUser.agencyId : null;
        res.status(200).json({
            message: "Agents list loaded successfully!",
            data: result.recordset.map((row) => ({
                ...toListRow(row),
                isMine: !!myAgencyId && sameId(row.CreatedByAgencyID, myAgencyId),
            })),
        });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getAgentsForAssignment

// IDs may come back from SQL / the token in different letter case.
function sameId(a, b) {
    return !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
}

// MazdoorAgent.CreatedByAgencyID is added by sql/Mazdoor_Agent_CreatedByAgency.sql,
// which has to be run per company database. Until it is, everything keeps
// working without "my agents" instead of failing with "Invalid column name".
const createdByColumnCache = new Map(); // database name → true/false
async function hasCreatedByAgencyColumn(req, pool) {
    const key = req.authUser?.database || "default";
    if (createdByColumnCache.get(key)) return true;
    const r = await pool.request().query(`SELECT COL_LENGTH('dbo.MazdoorAgent', 'CreatedByAgencyID') AS Len`);
    const exists = r.recordset[0]?.Len != null;
    // Only cache "exists" so running the script later takes effect without a restart.
    if (exists) createdByColumnCache.set(key, true);
    return exists;
}

function missingColumnError() {
    const err = new Error("Agent ownership isn't set up in this database yet. Run sql/Mazdoor_Agent_CreatedByAgency.sql.");
    err.status = 400;
    return err;
}

// Loads an agent the calling agency created, or throws (403/400).
async function loadOwnAgencyAgent(req, pool, agentId) {
    if (req.authUser.principalType !== "agency" || !req.authUser.agencyId) {
        const err = new Error("Only agency accounts can do this.");
        err.status = 403;
        throw err;
    }
    if (!(await hasCreatedByAgencyColumn(req, pool))) throw missingColumnError();
    const row = await pool.request()
        .input("Id", sql.NVarChar(65), agentId)
        .query(`SELECT [ID2], [TenantID], [AgentName], [Email], [OrganizationID], [CreatedByAgencyID]
                FROM [dbo].[MazdoorAgent] WHERE [ID2] = @Id AND [IsDeleted] = 0`);
    const agent = row.recordset[0];
    if (!agent) {
        const err = new Error("Agent not found.");
        err.status = 400;
        throw err;
    }
    if (!sameId(agent.CreatedByAgencyID, req.authUser.agencyId) || !sameId(agent.TenantID, req.authUser.tenantId)) {
        const err = new Error("You can only manage agents your agency created.");
        err.status = 403;
        throw err;
    }
    return agent;
}

// Agency portal Agents page: resend login (new password, emailed) to an
// agent this agency created.
const portalAgentResendCredentials = async (req, res) => {
    try {
        const pool = await getTenantPool(req);
        const agent = await loadOwnAgencyAgent(req, pool, req.body.agentId);
        if (!agent.Email) {
            return res.status(400).json({ message: "This agent has no email address.", data: null });
        }

        const result = await issuePortalCredentials(req, pool, {
            principalType: "agent",
            principalId: agent.ID2,
            email: agent.Email,
            name: agent.AgentName,
            organizationId: agent.OrganizationID || null,
        });
        if (!result.emailSent) {
            return res.status(400).json({
                message: `Login is ready for ${result.email}, but the email could not be sent. Try again later.`,
                data: { agentId: agent.ID2, email: result.email },
            });
        }
        res.status(200).json({
            message: result.isReset ? `New password sent to ${result.email}.` : `Login created and sent to ${result.email}.`,
            data: { agentId: agent.ID2, email: result.email },
        });
    } catch (error) {
        return res.status(error.status || 400).json({ message: error.message, data: null });
    }
};
// end of portalAgentResendCredentials

// Agency portal Agents page: edit an agent this agency created. Email is not
// editable — it is the agent's login username.
const portalAgentUpdate = async (req, res) => {
    const formData = req.body;
    try {
        const pool = await getTenantPool(req);
        const agent = await loadOwnAgencyAgent(req, pool, formData.agentId);

        const missing = [["agentName", "Agent name"], ["country", "Country"], ["phone", "Phone number"]]
            .filter(([key]) => !String(formData[key] || "").trim()).map(([, label]) => label);
        if (missing.length) {
            return res.status(400).json({ message: `${missing.join(", ")} required.`, data: null });
        }
        if (!isValidPhone(formData.phone)) {
            return res.status(400).json({ message: "Phone number must contain digits only (e.g. +971 50 123 4567).", data: null });
        }

        await pool.request()
            .input("Id", sql.NVarChar(65), agent.ID2)
            .input("AgentName", sql.NVarChar(150), String(formData.agentName).trim())
            .input("Country", sql.NVarChar(100), String(formData.country).trim())
            .input("Phone", sql.NVarChar(30), String(formData.phone).trim())
            .input("Specializations", sql.NVarChar(sql.MAX), normalizeSpecializations(formData.specializations))
            .input("UpdatedBy", sql.NVarChar(100), callerName(req))
            .query(`UPDATE [dbo].[MazdoorAgent]
                    SET [AgentName] = @AgentName, [Country] = @Country, [Phone] = @Phone,
                        [Specializations] = @Specializations, [UpdatedBy] = @UpdatedBy, [UpdatedAt] = GETDATE()
                    WHERE [ID2] = @Id`);

        const updated = await pool.request()
            .input("Id", sql.NVarChar(65), agent.ID2)
            .query(`SELECT [ID2],[AgentName],[Country],[Phone],[Email],[Specializations],[StatusId],[CreatedAt]
                    FROM [dbo].[MazdoorAgent] WHERE [ID2] = @Id`);
        res.status(200).json({
            message: "Agent updated successfully.",
            data: { ...toListRow(updated.recordset[0]), isMine: true },
        });
    } catch (error) {
        return res.status(error.status || 400).json({ message: error.message, data: null });
    }
};
// end of portalAgentUpdate

const getAgentDetails = async (req, res) => {
    const { Id } = req.body;

    try {
        const pool = await getTenantPool(req);
        const result = await pool.request()
            .input("Id", sql.NVarChar(65), Id)
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .execute("dbo.usp_Mazdoor_Agent_Details");

        // Same plain lookup as getAgencyDetails — no proc covers this, and it
        // lets AgentCreation.jsx show whether this agent already has a portal
        // login instead of the admin finding out only when Grant fails.
        // Portal login is now a standard Users-table row (see
        // registerPortalUser in _shared.js), so this reads Users instead of
        // the retired MazdoorPortalUser table.
        const portalUser = await pool.request()
            .input("AgentID", sql.NVarChar(65), Id)
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .query(`SELECT TOP 1 [ID2], [Email], [IsActive]
                    FROM [dbo].[Users]
                    WHERE [AgentId] = @AgentID AND [TenantId] = @TenantID`);
        const portalUserRow = portalUser.recordset[0];

        res.status(200).json({
            message: "Agent details loaded successfully!",
            data: result.recordset.map(toDetailsRow),
            portalAccess: portalUserRow
                ? { Email: portalUserRow.Email, Status: portalUserRow.IsActive ? "Active" : "Suspended" }
                : null,
        });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getAgentDetails

// "Send / Resend Credentials" on the admin agent edit screen. Creates the
// agent's login if it has none yet, or resets its password if it does, and
// emails the generated password — the admin never types or sees it.
const grantAgentPortalAccess = async (req, res) => {
    const { agentId } = req.body;

    try {
        const pool = await getTenantPool(req);

        // Scoped to the caller's own tenant.
        const agentRow = await pool.request()
            .input("Id", sql.NVarChar(65), agentId)
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .query(`SELECT [AgentName], [Email], [OrganizationID] FROM [dbo].[MazdoorAgent]
                    WHERE [ID2] = @Id AND [TenantID] = @TenantID AND [IsDeleted] = 0`);
        const agent = agentRow.recordset[0];
        if (!agent) {
            return res.status(400).json({ message: "Agent not found.", data: null });
        }
        if (!agent.Email) {
            return res.status(400).json({ message: "Save an email address for this agent first.", data: null });
        }

        const result = await issuePortalCredentials(req, pool, {
            principalType: "agent",
            principalId: agentId,
            email: agent.Email,
            name: agent.AgentName,
            organizationId: agent.OrganizationID || null,
        });

        if (!result.emailSent) {
            return res.status(400).json({
                message: `Portal login is ready for ${result.email}, but the email could not be sent. Check the mail settings and try again.`,
                data: { agentId, email: result.email, loginCreated: true },
            });
        }

        res.status(200).json({
            message: result.isReset
                ? `New password sent to ${result.email}.`
                : `Portal login created and sent to ${result.email}.`,
            data: { agentId, email: result.email },
        });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of grantAgentPortalAccess

module.exports = {
    agentSaveUpdate, getAgentsList, getAgentDetails, grantAgentPortalAccess, getAgentsForAssignment,
    portalAgentCreate, portalAgentResendCredentials, portalAgentUpdate,
};
