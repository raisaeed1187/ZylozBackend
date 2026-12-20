// Email sent to a Mazdoor Agency or Agent when its portal login is created or
// its password is reset ("Send Credentials"). Values are user-entered, so
// they're HTML-escaped.

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getMazdoorPortalCredentialsTemplate = ({ principalType = "agency", name, email, password, loginUrl, isReset = false }) => {
  const isAgent = principalType === "agent";
  const label = isAgent ? "agent" : "agency";
  const displayName = escapeHtml(name || (isAgent ? "Agent" : "Agency"));
  const heading = isReset ? "Your portal login has been reset" : `Your ${label} portal account is ready`;
  const intro = isReset
    ? `A new password has been issued for your ${label} portal account.`
    : isAgent
      ? `<strong>${displayName}</strong> has been registered as a recruitment agent. You can now sign in to the agent portal to view and respond to the manpower requests assigned to you.`
      : `<strong>${displayName}</strong> has been registered as a recruitment agency and can now receive manpower requests through the agency portal.`;
  const afterSignIn = isAgent
    ? "After signing in, change this password from your account."
    : "After signing in, open <strong>My Profile</strong> to complete your agency details and change this password.";

  const loginButton = loginUrl
    ? `<p style="margin:24px 0;">
         <a href="${escapeHtml(loginUrl)}" style="background:#0f2744;color:#ffffff;text-decoration:none;padding:10px 22px;border-radius:6px;font-weight:bold;display:inline-block;">Sign in to the portal</a>
       </p>
       <p style="margin:0 0 16px;font-size:12px;color:#6b7280;">Or open: ${escapeHtml(loginUrl)}</p>`
    : "";

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:32px;text-align:left;">
        <tr><td>
          <h2 style="margin:0 0 16px;color:#0f2744;font-size:20px;">${heading}</h2>
          <p style="margin:0 0 16px;color:#374151;font-size:14px;line-height:1.5;">Hello ${displayName},</p>
          <p style="margin:0 0 16px;color:#374151;font-size:14px;line-height:1.5;">${intro}</p>
          <table cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:16px;width:100%;">
            <tr><td style="font-size:13px;color:#6b7280;padding:4px 0;width:90px;">Username</td><td style="font-size:14px;color:#111827;font-weight:bold;">${escapeHtml(email)}</td></tr>
            <tr><td style="font-size:13px;color:#6b7280;padding:4px 0;">Password</td><td style="font-size:14px;color:#111827;font-weight:bold;font-family:monospace;">${escapeHtml(password)}</td></tr>
          </table>
          ${loginButton}
          <p style="margin:16px 0 0;color:#374151;font-size:14px;line-height:1.5;">${afterSignIn}</p>
          <p style="margin:16px 0 0;color:#9ca3af;font-size:12px;">If you weren't expecting this email, you can ignore it.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

module.exports = { getMazdoorPortalCredentialsTemplate };
