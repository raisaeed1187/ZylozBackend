// ════════════════════════════════════════════════════════════════════════════
//  WHO CAN UPDATE EACH CANDIDATE ONBOARDING STAGE
//  ── This is the ONLY place to change it. ──
//
//  Roles:
//    "requester" — internal users (the company that raised the Manpower Request)
//    "agency"    — an Agency portal login
//    "agent"     — an Agent portal login
//
//  The Requester can ALWAYS update every stage (REQUESTER_CAN_UPDATE_ALL).
//  The list below says which Agency/Agent role owns each stage.
//
//  Everyone can SEE every stage and view/download its documents. Only the
//  roles listed here can change a stage's status or attach/remove its
//  document. A stage can list more than one role, e.g. ["requester", "agency"].
//
//  The onboarding screen (CandidateOnboarding.jsx) receives this list from
//  getOnboardingScreenInfo, and candidateStageUpdate rejects changes from any
//  other role — so after editing, just restart the backend; the frontend needs
//  no change.
// ════════════════════════════════════════════════════════════════════════════

const STAGE_PERMISSIONS = {
    selected:      ["requester"],
    offer_issued:  ["requester"],
    offer_signed:  ["agent"],
    medical_fit:   ["requester"],
    pcc:           ["agent"],
    visa_issued:   ["requester"],
    flight_booked: ["agency"],
    arrived:       ["requester"],
};

// Requester (internal users) can change any stage, whatever the list says.
// Set to false to make the Requester follow the list like everyone else.
const REQUESTER_CAN_UPDATE_ALL = true;

// Custom stages added from the "Columns" menu (and any stage not listed above).
const DEFAULT_STAGE_ROLES = ["requester"];

const ROLE_LABELS = { requester: "Requester", agency: "Agency", agent: "Agent" };

// The caller's role, from the login token: portal tokens carry principalType
// ("agency"/"agent"); internal staff tokens don't.
function viewerRole(req) {
    const type = req.authUser?.principalType;
    if (type === "agency" || type === "agent") return type;
    return "requester";
}

function rolesForStage(stageId) {
    return STAGE_PERMISSIONS[stageId] || DEFAULT_STAGE_ROLES;
}

function canUpdateStage(role, stageId) {
    if (role === "requester" && REQUESTER_CAN_UPDATE_ALL) return true;
    return rolesForStage(stageId).includes(role);
}

function rolesLabel(roles) {
    return roles.map((r) => ROLE_LABELS[r] || r).join(" or ");
}

module.exports = {
    STAGE_PERMISSIONS,
    DEFAULT_STAGE_ROLES,
    REQUESTER_CAN_UPDATE_ALL,
    viewerRole,
    rolesForStage,
    canUpdateStage,
    rolesLabel,
};
