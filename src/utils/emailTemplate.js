'use strict';

const { escapeHtml, sanitizeHeaderValue } = require('./validation');

/**
 * Build both plain-text and professional HTML email content for an enquiry.
 */
function buildEnquiryEmail(data, submittedAt = new Date()) {
  const safeNameHeader = sanitizeHeaderValue(data.fullName);
  const emailSubject = `New Portfolio Enquiry – ${safeNameHeader}`;

  const phoneDisplay = data.phone ? data.phone : 'Not provided';
  const formattedUtc = submittedAt.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const formattedLocal = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'full',
    timeStyle: 'long',
    timeZone: 'Asia/Kolkata',
  }).format(submittedAt);

  const text = [
    'New Portfolio Enquiry',
    '',
    `Name: ${data.fullName}`,
    `Email: ${data.email}`,
    `Phone: ${phoneDisplay}`,
    `Subject: ${data.subject}`,
    '',
    'Project Requirements / Message:',
    data.message,
    '',
    `Submitted: ${formattedLocal} (${formattedUtc})`,
    'Source: Personal Portfolio Website',
  ].join('\n');

  const htmlName = escapeHtml(data.fullName);
  const htmlEmail = escapeHtml(data.email);
  const htmlPhone = escapeHtml(phoneDisplay);
  const htmlSubject = escapeHtml(data.subject);
  const htmlMessage = escapeHtml(data.message).replace(/\n/g, '<br>');
  const htmlDateLocal = escapeHtml(formattedLocal);
  const htmlDateUtc = escapeHtml(formattedUtc);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(emailSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0B0E15;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#E0E2ED;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0B0E15;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#181C23;border:1px solid #2D3340;border-radius:16px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 24px 32px;background-color:#10131B;border-bottom:1px solid #2D3340;">
              <p style="margin:0 0 6px 0;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#3E90FF;">
                Personal Portfolio Website
              </p>
              <h1 style="margin:0;font-size:22px;font-weight:700;line-height:1.3;color:#E0E2ED;">
                New Portfolio Enquiry
              </h1>
            </td>
          </tr>

          <!-- Details -->
          <tr>
            <td style="padding:28px 32px 12px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;width:130px;font-size:13px;font-weight:600;color:#8B91A0;vertical-align:top;">Name</td>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:15px;color:#E0E2ED;vertical-align:top;">${htmlName}</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:13px;font-weight:600;color:#8B91A0;vertical-align:top;">Email</td>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:15px;color:#AAC7FF;vertical-align:top;">
                    <a href="mailto:${htmlEmail}" style="color:#AAC7FF;text-decoration:none;">${htmlEmail}</a>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:13px;font-weight:600;color:#8B91A0;vertical-align:top;">Phone</td>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:15px;color:#E0E2ED;vertical-align:top;">${htmlPhone}</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:13px;font-weight:600;color:#8B91A0;vertical-align:top;">Subject</td>
                  <td style="padding:10px 0;border-bottom:1px solid #262B36;font-size:15px;font-weight:600;color:#E0E2ED;vertical-align:top;">${htmlSubject}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Message -->
          <tr>
            <td style="padding:16px 32px 24px 32px;">
              <p style="margin:0 0 10px 0;font-size:13px;font-weight:600;color:#8B91A0;text-transform:uppercase;letter-spacing:0.05em;">
                Project Requirements / Message
              </p>
              <div style="background-color:#10131B;border:1px solid #262B36;border-radius:10px;padding:16px 18px;font-size:15px;line-height:1.6;color:#E0E2ED;word-break:break-word;">
                ${htmlMessage}
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 32px;background-color:#10131B;border-top:1px solid #2D3340;font-size:12px;line-height:1.5;color:#8B91A0;">
              <p style="margin:0 0 4px 0;"><strong style="color:#C0C6D6;">Submitted:</strong> ${htmlDateLocal} (${htmlDateUtc})</p>
              <p style="margin:0;"><strong style="color:#C0C6D6;">Source:</strong> Personal Portfolio Website &bull; Hit <em>Reply</em> to respond directly to ${htmlName}.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: emailSubject,
    text,
    html,
  };
}

module.exports = { buildEnquiryEmail };
