// System-issued portal logins for Mazdoor Agencies and Agents.
//
// Whoever adds an agency (a Requester) or an agent (an admin, or an agency
// from its own portal) never types or sees a password: the login is created
// with a generated password that is emailed straight to the agency/agent,
// who can change it from the portal. "Send / Resend Credentials" reuses the
// same path to reset the password and email it again.
const { sql, bcrypt, registerPortalUser, generatePortalPassword } = require("./_shared");
const { sendEmail } = require("../../services/mailer");
const { getMazdoorPortalCredentialsTemplate } = require("../../utils/mazdoorPortalCredentialsTemplate");

const PRINCIPAL_COLUMN = { agency: "AgencyId", agent: "AgentId" };

// Portal login is by email across the whole database (User_login has no
// tenant filter), so an email already used by ANY login can't be reused.
// exclude: { principalType, principalId } — that principal's own login
// doesn't count (e.g. when resending its credentials).
async function findLoginByEmail(pool, email, exclude = null) {
    const column = exclude ? PRINCIPAL_COLUMN[exclude.principalType] : null;
    const request = pool.request().input("Email", sql.NVarChar(150), email);
    let excludeClause = "";
    if (column && exclude.principalId) {
        request.input("PrincipalId", sql.NVarChar(65), exclude.principalId);
        excludeClause = `AND ISNULL([${column}], '') <> @PrincipalId`;
    }
    const result = await request.query(`SELECT TOP 1 [ID2] FROM [dbo].[Users]
            WHERE ([Email] = @Email OR [UserName] = @Email) ${excludeClause}`);
    return result.recordset[0] || null;
} 

// Login page link for the email. MAZDOOR_PORTAL_URL (full URL of the login
// page) wins if set; otherwise the portal is on the same frontend the caller
// is using, so the browser's Origin is enough.
function portalLoginUrl(req) {
    if (process.env.MAZDOOR_PORTAL_URL) return process.env.MAZDOOR_PORTAL_URL;
    const origin = req.headers.origin;
    return origin ? `${origin.replace(/\/$/, "")}/mazdoor-portal/login` : null;
}

// Who to record as creator: internal tokens carry `username`, portal (agency)
// tokens carry `userName`/`email`.
function callerName(req) {
    return req.authUser.username || req.authUser.userName || req.authUser.email || null;
}

// Creates the principal's portal login (or resets its password if one exists)
// with a generated password, then emails the credentials. Email failure does
// not undo the login — the caller reports it and "Send Credentials" retries.
// principalType: "agency" | "agent".
async function issuePortalCredentials(req, pool, { principalType, principalId, email, name, organizationId }) {
    const column = PRINCIPAL_COLUMN[principalType];
    if (!column) throw new Error(`Unknown principal type: ${principalType}`);

    const password = generatePortalPassword();

    const existing = await pool.request()
        .input("PrincipalId", sql.NVarChar(65), principalId)
        .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
        .query(`SELECT TOP 1 [ID2], [Email] FROM [dbo].[Users]
                WHERE [${column}] = @PrincipalId AND [TenantId] = @TenantID`);
    const existingLogin = existing.recordset[0];

    let loginEmail = email;
    if (existingLogin) {
        loginEmail = existingLogin.Email || email;
        const passwordHash = await bcrypt.hash(password, 10);
        await pool.request()
            .input("ID2", sql.NVarChar(100), existingLogin.ID2)
            .input("Password", sql.NVarChar(255), passwordHash)
            .query(`UPDATE [dbo].[Users] SET [Password] = @Password WHERE [ID2] = @ID2`);
    } else {
        if (await findLoginByEmail(pool, email, { principalType, principalId })) {
            throw new Error(`A portal login already exists for ${email}. Use a different email address.`);
        }
        await registerPortalUser(pool, {
            tenantId: req.authUser.tenantId,
            organizationId,
            database: req.authUser.database,
            email,
            password,
            fullName: name,
            agencyId: principalType === "agency" ? principalId : null,
            agentId: principalType === "agent" ? principalId : null,
            createdBy: callerName(req),
        });
    }

    const isReset = !!existingLogin;
    const label = principalType === "agency" ? "agency" : "agent";
    let emailSent = true;
    try {
        await sendEmail(
            loginEmail,
            isReset ? `Your ${label} portal password has been reset` : `Your ${label} portal account is ready`,
            `Username: ${loginEmail}\nPassword: ${password}`,
            getMazdoorPortalCredentialsTemplate({
                principalType,
                name,
                email: loginEmail,
                password,
                loginUrl: portalLoginUrl(req),
                isReset,
            })
        );
    } catch (e) {
        emailSent = false;
    }

    return { email: loginEmail, emailSent, isReset };
}

module.exports = { findLoginByEmail, issuePortalCredentials, callerName, portalLoginUrl };
