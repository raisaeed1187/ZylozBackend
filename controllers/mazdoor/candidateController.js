const { sql, uploadDocument, fileByField, getTenantPool, resolveOnboardingScreenTenantId } = require("./_shared");
const {
    STAGE_PERMISSIONS, DEFAULT_STAGE_ROLES, REQUESTER_CAN_UPDATE_ALL, viewerRole, rolesForStage, canUpdateStage, rolesLabel,
} = require("./stagePermissions");
const { callerName } = require("./portalCredentials");

const candidateSaveUpdate = async (req, res) => {
    const formData = req.body;

    try {
        const pool = await getTenantPool(req);
        // See resolveOnboardingScreenTenantId in _shared.js — an Agency/Agent
        // portal caller onboarding candidates for a request/sub-MPR assigned
        // to it usually has a different tenant than the Requester who owns it.
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, formData.onboardingScreenId);

        const photoFile = fileByField(req, "photo");
        const photoUrl = photoFile ? (await uploadDocument(photoFile)).fileUrl : null;

        const passportDocFile = fileByField(req, "passportDoc");
        const passportDocUrl = passportDocFile ? (await uploadDocument(passportDocFile)).fileUrl : null;

        const result = await pool.request()
            .input("ID2", sql.NVarChar(65), formData.candidateId || null)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .input("OnboardingScreenId", sql.NVarChar(65), formData.onboardingScreenId)
            .input("PhotoUrl", sql.NVarChar(500), photoUrl)
            .input("Name", sql.NVarChar(150), formData.name)
            .input("Dob", sql.Date, formData.dob || null)
            .input("Nationality", sql.NVarChar(50), formData.nationality || null)
            .input("Passport", sql.NVarChar(30), formData.passport || null)
            .input("PassportDocUrl", sql.NVarChar(500), passportDocUrl)
            .input("PassportExpiry", sql.Date, formData.passportExpiry || null)
            .input("Trade", sql.NVarChar(100), formData.trade || null)
            .input("Salary", sql.Decimal(18, 2), formData.salary || null)
            .input("Agency", sql.NVarChar(200), formData.agency || null)
            // Portal tokens carry userName/email, not username.
            .input("CreatedBy", sql.NVarChar(100), callerName(req))
            .execute("dbo.usp_Mazdoor_Candidate_SaveUpdate");

        res.status(200).json({ message: result.recordset[0].Message, data: result.recordset[0] });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of candidateSaveUpdate

// Candidates of one onboarding screen, each tagged with where it was added
// (sourceScreenId / sourceSubMprCode / sourceAgentName).
async function loadScreenCandidates(pool, screenId, tenantId, source) {
    const result = await pool.request()
        .input("OnboardingScreenId", sql.NVarChar(65), screenId)
        .input("TenantID", sql.NVarChar(65), tenantId)
        .execute("dbo.usp_Mazdoor_Candidate_List");

    const candidates = result.recordsets[0] || [];
    const stageCells = result.recordsets[1] || [];
    return {
        stageDefinitions: result.recordsets[2] || [],
        candidates: candidates.map((c) => ({
            ...c,
            sourceScreenId: screenId,
            sourceSubMprCode: source.subMprCode || null,
            sourceAgentName: source.agentName || null,
            stages: stageCells
                .filter((st) => st.CandidateID === c.ID2)
                .map((st) => ({
                    stageId: st.StageId,
                    status: st.Status,
                    date: st.StageDate,
                    attachmentName: st.AttachmentName,
                    attachmentUrl: st.AttachmentUrl,
                })),
        })),
    };
}

// A main MPR's screen (Requester / Agency) shows ALL the request's
// candidates: its own plus every Sub-MPR's (added by agents). A Sub-MPR's
// screen shows only that Sub-MPR's. Editing a Sub-MPR candidate from the main
// screen keeps it on its Sub-MPR (save/stage/delete update by candidate ID).
const getCandidatesList = async (req, res) => {
    const { onboardingScreenId } = req.body;

    try {
        const pool = await getTenantPool(req);
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, onboardingScreenId);

        const own = await loadScreenCandidates(pool, onboardingScreenId, tenantId, {});
        let candidates = own.candidates;

        const isMainMpr = await pool.request()
            .input("Id", sql.NVarChar(65), onboardingScreenId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`SELECT 1 AS Found FROM [dbo].[MazdoorManpowerRequest] WHERE [ID2] = @Id AND [TenantID] = @TenantID AND [IsDeleted] = 0`);

        if (isMainMpr.recordset.length > 0) {
            const subs = await pool.request()
                .input("ManpowerRequestId", sql.NVarChar(65), onboardingScreenId)
                .input("TenantID", sql.NVarChar(65), tenantId)
                .query(`SELECT DISTINCT a.[SubMprCode], ag.[AgentName]
                        FROM [dbo].[MazdoorAgentTradeAssignment] a
                        LEFT JOIN [dbo].[MazdoorAgent] ag ON ag.[ID2] = a.[AgentID]
                        WHERE a.[ManpowerRequestID] = @ManpowerRequestId AND a.[TenantID] = @TenantID
                          AND a.[IsDeleted] = 0 AND a.[SubMprCode] IS NOT NULL
                        ORDER BY a.[SubMprCode]`);
            for (const sub of subs.recordset) {
                const subData = await loadScreenCandidates(pool, sub.SubMprCode, tenantId, {
                    subMprCode: sub.SubMprCode,
                    agentName: sub.AgentName,
                });
                candidates = candidates.concat(subData.candidates);
            }
        }

        res.status(200).json({
            message: "Candidates list loaded successfully!",
            data: candidates,
            // Custom stage columns belong to the screen being viewed.
            stageDefinitions: own.stageDefinitions,
        });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getCandidatesList

const deleteCandidate = async (req, res) => {
    const { Id, onboardingScreenId } = req.body;

    try {
        const pool = await getTenantPool(req);
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, onboardingScreenId);
        const result = await pool.request()
            .input("Id", sql.NVarChar(65), Id)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .execute("dbo.usp_Mazdoor_Candidate_Delete");

        res.status(200).json({ message: result.recordset[0].Message, data: result.recordset[0] });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of deleteCandidate

const candidateStageUpdate = async (req, res) => {
    const formData = req.body;

    try {
        // Each stage belongs to a role (Requester / Agency / Agent — see
        // stagePermissions.js). Status changes and attach/remove both come
        // through here, so this one check covers both.
        const role = viewerRole(req);
        if (!canUpdateStage(role, formData.stageId)) {
            return res.status(403).json({
                message: `Only the ${rolesLabel(rolesForStage(formData.stageId))} can update this stage.`,
                data: null,
            });
        }

        const pool = await getTenantPool(req);
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, formData.onboardingScreenId);

        const attachmentFile = fileByField(req, "attachment");
        const attachment = attachmentFile ? await uploadDocument(attachmentFile) : null;

        const result = await pool.request()
            .input("CandidateId", sql.NVarChar(65), formData.candidateId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .input("StageId", sql.NVarChar(50), formData.stageId)
            .input("Status", sql.NVarChar(20), formData.status)
            .input("StageDate", sql.Date, formData.date || null)
            .input("AttachmentName", sql.NVarChar(255), attachment?.fileName || null)
            .input("AttachmentUrl", sql.NVarChar(500), attachment?.fileUrl || null)
            // Portal tokens carry userName/email, not username.
            .input("UpdatedBy", sql.NVarChar(100), callerName(req))
            .execute("dbo.usp_Mazdoor_CandidateStage_Update");

        res.status(200).json({ message: result.recordset[0].Message, data: result.recordset[0] });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of candidateStageUpdate

// Real "which trades can this onboarding screen's candidates be assigned to"
// list for CandidateOnboarding.jsx's Trade dropdown — was previously showing
// every trade from a mock catalog regardless of what's actually assigned.
// An onboardingScreenId is either a Sub-MPR's SubMprCode (Agent portal, or an
// Agency drilling into one specific agent's slice — see
// resolveOnboardingScreenTenantId in _shared.js), in which case only the
// trades actually assigned to that agent apply, or the main MPR's own ID2
// (Agency portal's own request), in which case every trade required on the
// request applies.
const getOnboardingTrades = async (req, res) => {
    const { onboardingScreenId } = req.body;

    try {
        const pool = await getTenantPool(req);
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, onboardingScreenId);

        // Same join already proven correct in agentTradeAssignmentController.js's
        // getAgentSubMprs, scoped down to this one Sub-MPR. Bound as
        // NVarChar(65) (not the SubMprCode column's real NVarChar(30)) since
        // onboardingScreenId is just as often the main MPR's own 36-char
        // GUID (Agency portal) — binding that to a 30-length parameter
        // overflows and throws a TDS error before the query (which simply
        // won't match) ever runs.
        const subRes = await pool.request()
            .input("SubMprCode", sql.NVarChar(65), onboardingScreenId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT t.[TradeName] AS name, a.[AssignedQty] AS count
                FROM [dbo].[MazdoorAgentTradeAssignment] a
                INNER JOIN [dbo].[MazdoorManpowerRequestTrade] t ON t.[ID2] = a.[ManpowerRequestTradeID]
                WHERE a.[SubMprCode] = @SubMprCode AND a.[TenantID] = @TenantID AND a.[IsDeleted] = 0
            `);

        if (subRes.recordset.length > 0) {
            return res.status(200).json({ message: "Trades loaded successfully!", data: subRes.recordset });
        }

        // Not a Sub-MPR code — onboardingScreenId is the main MPR's own ID2.
        // Reuses usp_Mazdoor_ManpowerRequest_Details (already proven correct
        // elsewhere) rather than re-deriving MazdoorManpowerRequestTrade's own
        // column layout by hand.
        const mprRes = await pool.request()
            .input("Id", sql.NVarChar(65), onboardingScreenId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .execute("dbo.usp_Mazdoor_ManpowerRequest_Details");
        const tradeRows = mprRes.recordsets[1] || [];

        // The main screen now lists the agents' Sub-MPR candidates too, so
        // each trade's cap is the FULL required qty, counted across the whole
        // request. Places delegated to an agent but not filled yet are still
        // the agent's: they come back as `reserved` and count as used here, so
        // the main screen and the agent can't fill the same places twice.
        //   reserved per trade = Σ over assignments of max(0, AssignedQty − filled)
        const delegatedRes = await pool.request()
            .input("ManpowerRequestId", sql.NVarChar(65), onboardingScreenId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT a.[ManpowerRequestTradeID], a.[AssignedQty],
                       (SELECT COUNT(1) FROM [dbo].[MazdoorCandidate] c
                        WHERE a.[SubMprCode] IS NOT NULL AND c.[OnboardingScreenID] = a.[SubMprCode]
                          AND c.[TenantID] = a.[TenantID] AND c.[IsDeleted] = 0
                          AND c.[Trade] = t.[TradeName]) AS Filled
                FROM [dbo].[MazdoorAgentTradeAssignment] a
                INNER JOIN [dbo].[MazdoorManpowerRequestTrade] t ON t.[ID2] = a.[ManpowerRequestTradeID]
                WHERE a.[ManpowerRequestID] = @ManpowerRequestId AND a.[TenantID] = @TenantID AND a.[IsDeleted] = 0
            `);
        const reservedByTradeId = new Map();
        for (const r of delegatedRes.recordset) {
            const unfilled = Math.max(0, (r.AssignedQty || 0) - (r.Filled || 0));
            reservedByTradeId.set(r.ManpowerRequestTradeID, (reservedByTradeId.get(r.ManpowerRequestTradeID) || 0) + unfilled);
        }

        const trades = tradeRows.map((t) => ({
            name: t.TradeName,
            count: t.Qty || 0,
            reserved: reservedByTradeId.get(t.ID2) || 0,
        }));

        res.status(200).json({ message: "Trades loaded successfully!", data: trades });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getOnboardingTrades

// Real header/banner info for CandidateOnboarding.jsx's "MPR Context Banner"
// (title, agency, agent, staff counts, status) — that page previously drove
// this from MANPOWER_REQUESTS/SUB_MPR_REGISTRY mock catalogs keyed by old
// demo ids ("MPR-2403"), which never matched a real ID2 GUID or SubMprCode.
// Deliberately built from plain queries against columns already proven safe
// elsewhere in this session (MazdoorManpowerRequest's List proc, the
// AgentTradeAssignment/Agency/Agent lookups already used in
// getSubMprsForRequest/getAgentSubMprs) rather than usp_Mazdoor_ManpowerRequest_Details,
// whose exact output columns haven't been confirmed.
const getOnboardingScreenInfo = async (req, res) => {
    const { onboardingScreenId } = req.body;

    try {
        const pool = await getTenantPool(req);
        const tenantId = await resolveOnboardingScreenTenantId(pool, req, onboardingScreenId);

        // Same "try Sub-MPR first" branch already proven in getOnboardingTrades.
        const subRes = await pool.request()
            .input("SubMprCode", sql.NVarChar(65), onboardingScreenId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT TOP 1 a.[ManpowerRequestID], ag.[AgentName]
                FROM [dbo].[MazdoorAgentTradeAssignment] a
                INNER JOIN [dbo].[MazdoorAgent] ag ON ag.[ID2] = a.[AgentID]
                WHERE a.[SubMprCode] = @SubMprCode AND a.[TenantID] = @TenantID AND a.[IsDeleted] = 0
            `);
        const isSubMpr = subRes.recordset.length > 0;
        const parentMprId = isSubMpr ? subRes.recordset[0].ManpowerRequestID : onboardingScreenId;
        const agentName = isSubMpr ? subRes.recordset[0].AgentName : null;

        const mprRes = await pool.request()
            .input("Id", sql.NVarChar(65), parentMprId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT [ReferenceNo], [Title], [StatusId], [AgencyID]
                FROM [dbo].[MazdoorManpowerRequest]
                WHERE [ID2] = @Id AND [TenantID] = @TenantID AND [IsDeleted] = 0
            `);
        const header = mprRes.recordset[0];

        let agencyName = null;
        if (header?.AgencyID) {
            const agencyRes = await pool.request()
                .input("Id", sql.NVarChar(65), header.AgencyID)
                .query(`SELECT [AgencyName] FROM [dbo].[MazdoorAgency] WHERE [ID2] = @Id`);
            agencyName = agencyRes.recordset[0]?.AgencyName || null;
        }

        const tradeRes = await pool.request()
            .input("Id", sql.NVarChar(65), parentMprId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT ISNULL(SUM([Qty]), 0) AS StaffRequired
                FROM [dbo].[MazdoorManpowerRequestTrade]
                WHERE [ManpowerRequestID] = @Id AND [TenantID] = @TenantID AND [IsDeleted] = 0
            `);
        const deliveredRes = await pool.request()
            .input("Id", sql.NVarChar(65), parentMprId)
            .input("TenantID", sql.NVarChar(65), tenantId)
            .query(`
                SELECT ISNULL(SUM([DeliveredQty]), 0) AS StaffFulfilled
                FROM [dbo].[MazdoorAgentTradeAssignment]
                WHERE [ManpowerRequestID] = @Id AND [TenantID] = @TenantID AND [IsDeleted] = 0
            `);

        res.status(200).json({
            message: "Onboarding screen info loaded successfully!",
            data: {
                isSubMpr,
                parentMprId,
                parentReferenceNo: header?.ReferenceNo || parentMprId,
                title: header?.Title || "Untitled Request",
                status: header?.StatusId || "Draft",
                agencyName,
                agentName,
                staffRequired: tradeRes.recordset[0]?.StaffRequired || 0,
                staffFulfilled: deliveredRes.recordset[0]?.StaffFulfilled || 0,
                // Who may update which stage (stagePermissions.js) and who is
                // looking — the screen locks the stages this role can't change.
                viewerRole: viewerRole(req),
                stagePermissions: STAGE_PERMISSIONS,
                defaultStageRoles: DEFAULT_STAGE_ROLES,
                requesterCanUpdateAll: REQUESTER_CAN_UPDATE_ALL,
            },
        });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getOnboardingScreenInfo

const getOnboardingScreensList = async (req, res) => {
    const { organizationId, manpowerRequestId, subMprCode } = req.body;

    try {
        const pool = await getTenantPool(req);
        const result = await pool.request()
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .input("OrganizationID", sql.NVarChar(65), organizationId || null)
            .input("ManpowerRequestId", sql.NVarChar(65), manpowerRequestId || null)
            .input("SubMprCode", sql.NVarChar(30), subMprCode || null)
            .execute("dbo.usp_Mazdoor_OnboardingScreen_List");

        res.status(200).json({ message: "Onboarding screens list loaded successfully!", data: result.recordset });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getOnboardingScreensList

// Real numbers for the Candidate Onboarding list (Requester): candidates and
// arrivals per onboarding screen — a main MPR's ID2 or a Sub-MPR's code —
// for this company. The page sums a main MPR with its Sub-MPRs.
const getOnboardingStats = async (req, res) => {
    try {
        const pool = await getTenantPool(req);

        // Agency portal: an agency's candidates live under the Requester's
        // tenant, so scope by the agency's own requests (and their Sub-MPRs)
        // instead of by the caller's tenant.
        if (req.authUser.principalType === "agency" && req.authUser.agencyId) {
            const agencyResult = await pool.request()
                .input("AgencyID", sql.NVarChar(65), req.authUser.agencyId)
                .query(`
                    WITH screens AS (
                        SELECT m.[ID2] AS screenId, m.[ID2] AS mprId, m.[TenantID]
                        FROM [dbo].[MazdoorManpowerRequest] m
                        WHERE m.[AgencyID] = @AgencyID AND m.[IsDeleted] = 0
                        UNION
                        SELECT DISTINCT a.[SubMprCode], a.[ManpowerRequestID], a.[TenantID]
                        FROM [dbo].[MazdoorAgentTradeAssignment] a
                        INNER JOIN [dbo].[MazdoorManpowerRequest] m ON m.[ID2] = a.[ManpowerRequestID]
                        WHERE m.[AgencyID] = @AgencyID AND m.[IsDeleted] = 0
                          AND a.[IsDeleted] = 0 AND a.[SubMprCode] IS NOT NULL
                    )
                    SELECT sc.[screenId], sc.[mprId],
                           COUNT(1) AS candidates,
                           SUM(ISNULL(arr.[IsArrived], 0)) AS arrived
                    FROM screens sc
                    INNER JOIN [dbo].[MazdoorCandidate] c
                        ON c.[OnboardingScreenID] = sc.[screenId] AND c.[TenantID] = sc.[TenantID] AND c.[IsDeleted] = 0
                    OUTER APPLY (
                        SELECT TOP 1 1 AS IsArrived
                        FROM [dbo].[MazdoorCandidateStage] cs
                        WHERE cs.[CandidateID] = c.[ID2] AND cs.[StageId] = 'arrived' AND cs.[Status] = 'confirmed'
                    ) arr
                    GROUP BY sc.[screenId], sc.[mprId]
                `);
            return res.status(200).json({ message: "Onboarding stats loaded successfully!", data: agencyResult.recordset });
        }

        const result = await pool.request()
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .query(`
                SELECT c.[OnboardingScreenID] AS screenId,
                       -- Parent MPR: the screen itself, or the Sub-MPR's request.
                       ISNULL(MAX(sub.[ManpowerRequestID]), c.[OnboardingScreenID]) AS mprId,
                       COUNT(1) AS candidates,
                       -- (SQL Server can't SUM over a sub-query, so the
                       -- "arrived" check is an OUTER APPLY below.)
                       SUM(ISNULL(arr.[IsArrived], 0)) AS arrived
                FROM [dbo].[MazdoorCandidate] c
                OUTER APPLY (
                    SELECT TOP 1 1 AS IsArrived
                    FROM [dbo].[MazdoorCandidateStage] cs
                    WHERE cs.[CandidateID] = c.[ID2] AND cs.[StageId] = 'arrived' AND cs.[Status] = 'confirmed'
                ) arr
                OUTER APPLY (
                    SELECT TOP 1 a.[ManpowerRequestID]
                    FROM [dbo].[MazdoorAgentTradeAssignment] a
                    WHERE a.[SubMprCode] = c.[OnboardingScreenID] AND a.[IsDeleted] = 0
                ) sub
                WHERE c.[TenantID] = @TenantID AND c.[IsDeleted] = 0
                GROUP BY c.[OnboardingScreenID]
            `);
        res.status(200).json({ message: "Onboarding stats loaded successfully!", data: result.recordset });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of getOnboardingStats

const onboardingScreenSaveUpdate = async (req, res) => {
    const formData = req.body;

    try {
        const pool = await getTenantPool(req);
        const result = await pool.request()
            .input("TenantID", sql.NVarChar(65), req.authUser.tenantId)
            .input("OrganizationID", sql.NVarChar(65), formData.organizationId || null)
            .input("ManpowerRequestId", sql.NVarChar(65), formData.manpowerRequestId || null)
            .input("SubMprCode", sql.NVarChar(30), formData.subMprCode || null)
            .input("CreatedByRole", sql.NVarChar(20), formData.createdByRole || null)
            .input("CreatedByName", sql.NVarChar(150), formData.createdByName || null)
            .execute("dbo.usp_Mazdoor_OnboardingScreen_SaveUpdate");

        res.status(200).json({ message: result.recordset[0].Message, data: result.recordset[0] });
    } catch (error) {
        return res.status(400).json({ message: error.message, data: null });
    }
};
// end of onboardingScreenSaveUpdate

module.exports = {
    getOnboardingStats,
    candidateSaveUpdate,
    getCandidatesList,
    deleteCandidate,
    candidateStageUpdate,
    getOnboardingTrades,
    getOnboardingScreenInfo,
    getOnboardingScreensList,
    onboardingScreenSaveUpdate,
};
