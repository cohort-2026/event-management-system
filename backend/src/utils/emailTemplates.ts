import { config } from '../config/index';
import { logoPng } from '../assets/email/emailAssets';
import { verificationBackgroundJpg } from '../assets/email/verificationBackground';

export interface EmailTheme {
  organizationName: string;
  logoUrl: string;
  primaryColor: string;
  backgroundColor: string;
  footerText: string;
  supportEmail: string;
}

export interface RenderedEmail {
  html: string;
  text: string;
  attachments?: Array<{ filename: string; content: Buffer; cid: string; contentDisposition: 'inline' }>;
}

export const defaultTheme: EmailTheme = config.emailTheme;

const LOGO_CID = 'eventms-logo@eventms';
const VERIFICATION_BACKGROUND_CID = 'eventms-verification-background@eventms';
const BLACK = '#0a0a0a';
const BURGUNDY = '#7b1e3a';
const FONT = 'font-family:Arial,Helvetica,sans-serif';

const logoAttachment = () => ({
  filename: 'logo.png', content: logoPng, cid: LOGO_CID, contentDisposition: 'inline' as const,
});

export const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[character]!));

const safeColor = (value: string, fallback: string): string => /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : fallback;

const safeUrl = (value: string): string => {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
};

const primaryOf = (theme: EmailTheme): string => safeColor(theme.primaryColor, '#000000');

export const emailButton = (text: string, url: string, theme: EmailTheme = defaultTheme): string => `
<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0">
  <tr>
    <td align="center" bgcolor="${primaryOf(theme)}" style="border-radius:8px">
      <a href="${escapeHtml(safeUrl(url))}" target="_blank" style="display:inline-block;padding:12px 28px;${FONT};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(text)}</a>
    </td>
  </tr>
</table>`;

export const otpBox = (code: string, theme: EmailTheme = defaultTheme): string => `
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:24px 0">
  <tr>
    <td align="center" bgcolor="${BLACK}" style="padding:18px;background-color:${BLACK};border-bottom:4px solid ${primaryOf(theme)};border-radius:8px;font-family:'Courier New',monospace;font-size:34px;font-weight:bold;letter-spacing:8px;color:#ffffff">${escapeHtml(code)}</td>
  </tr>
</table>`;

const verificationOtpBox = (code: string): string => `
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin:24px 0">
  <tr>
    <td align="center" valign="middle" height="260" bgcolor="${BLACK}" background="cid:${VERIFICATION_BACKGROUND_CID}" style="height:260px;padding:24px;background-color:${BLACK};background-image:url('cid:${VERIFICATION_BACKGROUND_CID}');background-position:center;background-size:cover;background-repeat:no-repeat;border:2px dashed ${BURGUNDY};border-radius:12px;font-family:'Courier New',monospace;font-size:34px;font-weight:bold;letter-spacing:8px;color:#ffffff;text-shadow:0 2px 4px #000000">${escapeHtml(code)}</td>
  </tr>
</table>`;

export const expiryNote = (minutes = 10): string =>
  `<p style="margin:0 0 16px;font-size:14px;color:#525252">This code expires in ${minutes} minutes.</p>`;

export const paragraph = (value: string): string =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${BLACK}">${value}</p>`;

export const detailsTable = (rows: Array<[string, string]>): string => `
<table role="presentation" cellspacing="0" cellpadding="6" border="0" width="100%" style="margin:0 0 16px;font-size:15px;color:${BLACK}">
${rows.map(([label, value]) => `  <tr><td valign="top" style="font-weight:bold;width:36%">${escapeHtml(label)}</td><td valign="top">${escapeHtml(value)}</td></tr>`).join('\n')}
</table>`;

export const baseTemplate = ({
  title,
  content,
  theme = defaultTheme,
  headerColor = BLACK,
  headerBorderColor,
  titleColor = BLACK,
  showLogo = true,
}: {
  title: string;
  content: string;
  theme?: EmailTheme;
  headerColor?: string;
  headerBorderColor?: string;
  titleColor?: string;
  showLogo?: boolean;
}): string => {
  const primary = primaryOf(theme);
  const header = safeColor(headerColor, BLACK);
  const headerBorder = safeColor(headerBorderColor ?? primary, primary);
  const heading = safeColor(titleColor, BLACK);
  const background = safeColor(theme.backgroundColor, '#ffffff');
  const externalLogo = showLogo ? safeUrl(theme.logoUrl) : '';
  const logoSrc = externalLogo || `cid:${LOGO_CID}`;
  const logo = showLogo
    ? `<img src="${escapeHtml(logoSrc)}" alt="${escapeHtml(theme.organizationName)}" height="56" style="display:block;margin:0 auto 10px;border:0;height:56px;background-color:#ffffff;border-radius:8px;padding:4px" />`
    : '';
  const year = new Date().getFullYear();
  const support = theme.supportEmail
    ? `<br />Need help? <a href="mailto:${escapeHtml(theme.supportEmail)}" style="color:#ffffff">${escapeHtml(theme.supportEmail)}</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${background}">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" bgcolor="${background}" style="background-color:${background}">
  <tr>
    <td align="center" style="padding:24px 12px">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5">
        <tr>
          <td align="center" bgcolor="${header}" style="padding:24px;background-color:${header};border-bottom:4px solid ${headerBorder};${FONT}">
            ${logo}
            <span style="font-size:22px;font-weight:bold;color:#ffffff">${escapeHtml(theme.organizationName)}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px 28px;${FONT};color:${BLACK}">
            <h1 style="margin:0 0 20px;font-size:22px;line-height:28px;color:${heading}">${escapeHtml(title)}</h1>
            ${content}
          </td>
        </tr>
        <tr>
          <td align="center" bgcolor="${BLACK}" style="padding:20px 28px;background-color:${BLACK};${FONT};font-size:12px;line-height:18px;color:#d4d4d4">
            ${escapeHtml(theme.footerText)}${support}<br />
            &copy; ${year} ${escapeHtml(theme.organizationName)}. All rights reserved.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
};

const plainFooter = (theme: EmailTheme): string[] => [
  '',
  '--',
  theme.organizationName,
  ...(theme.supportEmail ? [`Support: ${theme.supportEmail}`] : []),
];

const render = (
  title: string,
  content: string,
  textLines: string[],
  theme: EmailTheme,
  options: { headerColor?: string; headerBorderColor?: string; titleColor?: string; showLogo?: boolean; attachments?: RenderedEmail['attachments'] } = {},
): RenderedEmail => ({
  html: baseTemplate({
    title,
    content,
    theme,
    headerColor: options.headerColor,
    headerBorderColor: options.headerBorderColor,
    titleColor: options.titleColor,
    showLogo: options.showLogo,
  }),
  text: [...textLines, ...plainFooter(theme)].join('\n'),
  attachments: [...(options.showLogo === false || safeUrl(theme.logoUrl) ? [] : [logoAttachment()]), ...(options.attachments ?? [])],
});

export const verificationCodeEmail = (code: string, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  'Verify your email address',
  paragraph('Use the code below to verify your email address.') + verificationOtpBox(code) + expiryNote(10),
  [`Your ${theme.organizationName} verification code is ${code}.`, 'This code expires in 10 minutes.'],
  theme,
  {
    headerColor: BLACK,
    headerBorderColor: BLACK,
    titleColor: BURGUNDY,
    showLogo: false,
    attachments: [{
      filename: 'verification-background.jpg',
      content: verificationBackgroundJpg,
      cid: VERIFICATION_BACKGROUND_CID,
      contentDisposition: 'inline',
    }],
  },
);

export const passwordResetEmail = (code: string, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  'Reset your password',
  paragraph('Use the code below to reset your password. It can only be used once.') + otpBox(code, theme) + expiryNote(10)
    + paragraph('If you did not request a password reset, you can ignore this email.'),
  [
    `Your ${theme.organizationName} password reset code is ${code}.`,
    'This code expires in 10 minutes and can only be used once.',
    'If you did not request a password reset, you can ignore this email.',
  ],
  theme,
);

export const organizerAccountSetupEmail = (details: {
  firstname: string;
  setupUrl: string;
  expiresInHours?: number;
}, theme: EmailTheme = defaultTheme): RenderedEmail => {
  const hours = details.expiresInHours ?? 24;
  return render(
    'Set up your organizer account',
    paragraph(`Hello ${escapeHtml(details.firstname)},`)
      + paragraph('Your organizer account has been created. Use the button below to set your password.')
      + emailButton('Set up my account', details.setupUrl, theme)
      + `<p style="margin:0;font-size:14px;color:#525252">This link expires in ${hours} hours.</p>`,
    [`Hello ${details.firstname},`, '', 'Your organizer account has been created.', `Set your password: ${details.setupUrl}`, `This link expires in ${hours} hours.`],
    theme,
  );
};

export const eventDecisionEmail = (details: {
  firstname: string;
  eventTitle: string;
  status: 'APPROVED' | 'REJECTED';
  reason?: string;
}, theme: EmailTheme = defaultTheme): RenderedEmail => {
  const approved = details.status === 'APPROVED';
  return render(
    approved ? 'Your event was approved' : 'Your event was not approved',
    paragraph(`Hello ${escapeHtml(details.firstname)},`)
      + paragraph(`Your event <strong>${escapeHtml(details.eventTitle)}</strong> was ${approved ? 'approved' : 'rejected'}.`)
      + (details.reason ? paragraph(`<strong>Feedback:</strong> ${escapeHtml(details.reason)}`) : ''),
    [`Hello ${details.firstname},`, '', `Your event "${details.eventTitle}" was ${approved ? 'approved' : 'rejected'}.`, ...(details.reason ? [`Feedback: ${details.reason}`] : [])],
    theme,
  );
};

export const welcomeEmail = (details: { firstname: string; loginUrl: string }, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  `Welcome to ${theme.organizationName}`,
  paragraph(`Hello ${escapeHtml(details.firstname)},`)
    + paragraph('Your account is ready. Sign in to browse events and manage your tickets.')
    + emailButton('Sign in', details.loginUrl, theme),
  [`Hello ${details.firstname},`, '', 'Your account is ready.', `Sign in: ${details.loginUrl}`],
  theme,
);

export const bookingConfirmationEmail = (details: {
  attendeeName: string;
  bookingReference: string;
  eventTitle: string;
  startLabel: string;
  endLabel: string;
  venue: string;
  ticketAccessUrl: string;
  tickets: Array<{ referenceNumber: string }>;
}, theme: EmailTheme = defaultTheme): RenderedEmail => {
  const cardOpen = `<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width:420px;margin:0 auto 12px"><tr><td align="center" bgcolor="${BLACK}" style="background-color:${BLACK};border-radius:18px;padding:28px 20px;${FONT};color:#ffffff">`;
  const cardClose = '</td></tr></table>';
  const ticketHtml = details.tickets.map((ticket, index) => `
<div style="margin:20px 0">
${cardOpen}
  <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;padding:10px 18px">
    <img src="${escapeHtml(safeUrl(theme.logoUrl) || `cid:${LOGO_CID}`)}" alt="${escapeHtml(theme.organizationName)}" height="64" style="display:block;border:0;height:64px;width:auto" />
  </td></tr></table>
  <p style="margin:16px 0 4px;font-size:18px;font-weight:bold;color:#ffffff">${escapeHtml(details.eventTitle)}</p>
  <p style="margin:0;font-size:12px;color:#d4d4d4">${escapeHtml(details.startLabel)}</p>
${cardClose}
${cardOpen}
  <p style="margin:0 0 14px;font-size:13px;color:#e5e5e5">Scan this code at the entrance</p>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:8px;padding:10px">
    <img src="cid:ticket-qr-${index}@eventms" width="200" height="200" alt="QR code for ticket ${escapeHtml(ticket.referenceNumber)}" style="display:block;border:0;width:200px;height:200px" />
  </td></tr></table>
  <p style="margin:16px 0 0;font-size:14px;letter-spacing:1px;color:#ffffff">${escapeHtml(ticket.referenceNumber)}</p>
${cardClose}
</div>`).join('');
  return render(
    'Your ticket is confirmed',
    paragraph(`Hello ${escapeHtml(details.attendeeName)},`)
      + paragraph(`Your booking for <strong>${escapeHtml(details.eventTitle)}</strong> is confirmed.`)
      + detailsTable([
        ['Booking reference', details.bookingReference],
        ['Date and time', `${details.startLabel} - ${details.endLabel}`],
        ['Venue', details.venue || 'Online event'],
      ])
      + ticketHtml
      + emailButton('Open my tickets', details.ticketAccessUrl, theme)
      + paragraph('Keep this email available at the event entrance.'),
    [
      `Hello ${details.attendeeName},`,
      '',
      `Your booking for ${details.eventTitle} is confirmed.`,
      `Booking reference: ${details.bookingReference}`,
      `Date and time: ${details.startLabel} - ${details.endLabel}`,
      `Venue: ${details.venue || 'Online event'}`,
      ...details.tickets.map(ticket => `Ticket reference: ${ticket.referenceNumber}`),
      '',
      `View your tickets and QR codes or download a PDF copy: ${details.ticketAccessUrl}`,
    ],
    theme,
  );
};

export const eventChangeEmail = (eventTitle: string, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  'An event you registered for has changed',
  paragraph(`The details for <strong>${escapeHtml(eventTitle)}</strong> have changed. Please review the event page for the latest information.`),
  [`The details for "${eventTitle}" have changed. Please review the event page for the latest information.`],
  theme,
);

export const eventCancellationEmail = (eventTitle: string, reason: string, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  'Event cancelled',
  paragraph(`The event <strong>${escapeHtml(eventTitle)}</strong> has been cancelled by its organizer.`)
    + paragraph(`<strong>Reason:</strong> ${escapeHtml(reason)}`),
  [`The event "${eventTitle}" has been cancelled by its organizer.`, '', `Reason: ${reason}`],
  theme,
);

export const eventReminderEmail = (details: {
  firstname: string;
  eventTitle: string;
  startsAt: Date;
  venue: string;
  directions: string | null;
  parkingInformation: string | null;
  ticketUrl: string;
}, theme: EmailTheme = defaultTheme): RenderedEmail => {
  const when = details.startsAt.toLocaleString('en-ZA', { dateStyle: 'full', timeStyle: 'short' });
  const directions = details.directions || 'No directions were provided by the organizer.';
  const parking = details.parkingInformation || 'No parking information was provided by the organizer.';
  return render(
    `Reminder: ${details.eventTitle}`,
    paragraph(`Hello ${escapeHtml(details.firstname)},`)
      + paragraph(`This is a reminder that <strong>${escapeHtml(details.eventTitle)}</strong> is coming up.`)
      + detailsTable([
        ['Date and time', when],
        ['Venue', details.venue || 'Online event'],
        ['Directions', directions],
        ['Parking', parking],
      ])
      + emailButton('Access my ticket', details.ticketUrl, theme),
    [
      `Hello ${details.firstname},`,
      '',
      `This is a reminder that ${details.eventTitle} is coming up.`,
      `Date and time: ${when}`,
      `Venue: ${details.venue || 'Online event'}`,
      `Directions: ${directions}`,
      `Parking: ${parking}`,
      '',
      `Access your ticket: ${details.ticketUrl}`,
    ],
    theme,
  );
};

export const vendorInvoiceEmail = (details: {
  firstname: string;
  eventTitle: string;
  assignedStand: string;
  requestedStandSize: string;
  areaLabel: string;
  rateLabel: string;
  lines: Array<[string, string]>;
  invoiceNumber: string;
  amountLabel: string;
  dueLabel: string;
}, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  'Your stand application was approved',
  paragraph(`Hello ${escapeHtml(details.firstname)},`)
    + paragraph(`Your stand application for <strong>${escapeHtml(details.eventTitle)}</strong> has been approved. Your invoice is attached as a PDF.`)
    + detailsTable([
      ['Assigned stand', details.assignedStand],
      ['Requested size', `${details.requestedStandSize} (${details.areaLabel})`],
      ['Rate', details.rateLabel],
      ...details.lines,
      ['Invoice number', details.invoiceNumber],
      ['Amount due', details.amountLabel],
      ['Due date', details.dueLabel],
    ])
    + paragraph('Please contact the event organizer for payment instructions.'),
  [
    `Hello ${details.firstname},`,
    '',
    `Your stand application for "${details.eventTitle}" has been approved.`,
    `Assigned stand: ${details.assignedStand}`,
    `Requested size: ${details.requestedStandSize} (${details.areaLabel})`,
    `Rate: ${details.rateLabel}`,
    ...details.lines.map(([label, value]) => `${label}: ${value}`),
    `Invoice number: ${details.invoiceNumber}`,
    `Amount due: ${details.amountLabel}`,
    `Due date: ${details.dueLabel}`,
    '',
    'Please contact the event organizer for payment instructions.',
  ],
  theme,
);

export const messageEmail = (details: {
  title: string;
  greeting?: string;
  paragraphs: string[];
}, theme: EmailTheme = defaultTheme): RenderedEmail => render(
  details.title,
  (details.greeting ? paragraph(escapeHtml(details.greeting)) : '')
    + details.paragraphs.map(line => paragraph(escapeHtml(line))).join(''),
  [...(details.greeting ? [details.greeting, ''] : []), ...details.paragraphs.flatMap((line, i) => i ? ['', line] : [line])],
  theme,
);
