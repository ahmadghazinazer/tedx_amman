import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import { EMAIL_CONFIG, getRawTransporter } from '../shared/email-utils';
import { prepareEmailPresentation } from '../shared/email-presentation';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest, type AuthorizedAdmin } from '../shared/admin-security';


const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

type SponsorEmailRequest = {
  sponsorName?: string;
  industry?: string;
  recipientNames?: string;
  recipientEmails?: string[] | string;
  testMode?: boolean;
  testEmail?: string;
  preview?: boolean;
  includeDudin?: boolean;
  manualCcEmail?: string;
  subjectOverride?: string;
  emailTone?: 'formal' | 'warm' | 'concise';
  customOpening?: string;
  partnershipFocus?: string;
  nextStep?: string;
  ctaLabel?: string;
  ctaUrl?: string;
};

type SponsorEmailComposition = {
  emailTone: 'formal' | 'warm' | 'concise';
  customOpening: string;
  partnershipFocus: string;
  nextStep: string;
  ctaLabel: string;
  ctaUrl: string;
};

type SponsorConferenceSettings = {
  year: number;
  themeName: string;
  themeDetails: string;
  dateDisplay: string;
  venueName: string;
  venueUrl: string;
  dateIsPrivate: boolean;
};

const jsonResponse = (
  statusCode: number,
  headers: Record<string, string>,
  payload: unknown
) => ({
  statusCode,
  headers: {
    ...headers,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(payload)
});

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const cleanText = (value: unknown, maxLength = 160): string => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const cleanSubjectText = (value: string): string =>
  value.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);

const safeHttpsUrl = (value: unknown, fallback = ''): string => {
  const candidate = cleanText(value, 500);
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
};

const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const normalizeEmailList = (value: unknown): string[] => {
  if (!value) return [];

  const rawList = Array.isArray(value)
    ? value
    : String(value).split(',');

  return rawList
    .map((email) => cleanText(email, 254).toLowerCase())
    .filter(Boolean)
    .filter(isValidEmail)
    .slice(0, 10);
};

const uniqueEmails = (emails: string[]): string[] =>
  Array.from(new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean)));

const resolveEmailAssetPath = (filename: string): string | null => {
  const possiblePaths = [
    path.resolve(__dirname, 'email-assets', filename),
    path.resolve(process.cwd(), 'netlify', 'functions', 'email-assets', filename),
    path.resolve(process.cwd(), 'email-assets', filename),
    path.resolve('/var/task/netlify/functions/email-assets', filename)
  ];

  for (const filePath of possiblePaths) {
    if (fs.existsSync(filePath)) {
      return filePath;
    }
  }

  return null;
};

const getIndustryPositioning = (industry: string) => {
  let entityType = "organization's";
  let commitmentText = 'innovation, community empowerment, and forward-thinking leadership';

  switch (industry) {
    case 'Banking & Finance':
      entityType = "institution's";
      commitmentText = 'financial innovation, economic empowerment, youth opportunity, and responsible leadership';
      break;
    case 'Technology':
      entityType = "company's";
      commitmentText = 'technological innovation, digital transformation, responsible AI, and future-ready solutions';
      break;
    case 'Telecommunications':
      entityType = "company's";
      commitmentText = 'connecting people, expanding digital inclusion, and strengthening access to opportunity';
      break;
    case 'Energy':
      entityType = "organization's";
      commitmentText = 'sustainable energy, environmental innovation, resilience, and responsible growth';
      break;
    case 'Real Estate':
      entityType = "company's";
      commitmentText = 'shaping modern communities, urban innovation, and people-centered development';
      break;
    case 'Healthcare':
      entityType = "institution's";
      commitmentText = 'advancing healthcare, community wellbeing, protection, and human-centered innovation';
      break;
    case 'Education':
      entityType = "institution's";
      commitmentText = 'empowering minds, educational excellence, youth development, and knowledge creation';
      break;
    case 'Automotive':
      entityType = "company's";
      commitmentText = 'mobility innovation, engineering excellence, safer movement, and future transportation';
      break;
    case 'Retail & FMCG':
      entityType = "brand's";
      commitmentText = 'consumer experience, community reach, market innovation, and lifestyle impact';
      break;
    case 'Media & Entertainment':
      entityType = "organization's";
      commitmentText = 'creative excellence, cultural impact, storytelling, and public imagination';
      break;
    case 'Government & Public Sector':
      entityType = "institution's";
      commitmentText = 'public service, youth participation, community advancement, and responsible governance';
      break;
    case 'Non-Profit / NGO':
      entityType = "organization's";
      commitmentText = 'social impact, community empowerment, protection, and humanitarian action';
      break;
    default:
      break;
  }

  return { entityType, commitmentText };
};

function buildSponsorEmail(
  sponsorNameRaw: string,
  industryRaw: string,
  recipientNamesRaw = '',
  conferenceSettings: SponsorConferenceSettings,
  composition: SponsorEmailComposition
): string {
  const sponsorName = escapeHtml(cleanText(sponsorNameRaw, 120));
  const industry = cleanText(industryRaw, 80);
  const recipientNames = cleanText(recipientNamesRaw, 180);
  const conferenceYear = conferenceSettings.year;
  const themeName = escapeHtml(conferenceSettings.themeName);
  const themeDetails = escapeHtml(conferenceSettings.themeDetails);
  const dateDisplay = escapeHtml(conferenceSettings.dateDisplay);
  const venueName = escapeHtml(conferenceSettings.venueName);
  const venueUrl = escapeHtml(conferenceSettings.venueUrl);
  const themeIsPrivate = /^to be announced$/i.test(conferenceSettings.themeName.trim());

  const greetingName = recipientNames
    ? escapeHtml(recipientNames)
    : `${sponsorName} Team`;

  const { entityType, commitmentText } = getIndustryPositioning(industry);

  const industryLine = `Your ${entityType} unwavering commitment to ${escapeHtml(
    commitmentText
  )} aligns beautifully with our mission of spreading <em style="color:#ffffff;">"Ideas Change Everything."</em>`;

  const defaultOpening = composition.emailTone === 'formal'
    ? `Thank you for considering a strategic partnership with TEDxAmman ${conferenceYear}. We value the opportunity to explore how our organizations can work together.`
    : composition.emailTone === 'concise'
      ? `We are pleased to share the TEDxAmman ${conferenceYear} partnership opportunity with ${sponsorName}.`
      : `On behalf of the TEDxAmman organizing committee, thank you for the valuable time and interest you have invested in exploring a partnership for TEDxAmman ${conferenceYear}.`;
  const openingCopy = escapeHtml(composition.customOpening || defaultOpening);
  const partnershipCopy = composition.partnershipFocus
    ? escapeHtml(composition.partnershipFocus)
    : industryLine;
  const nextStepCopy = escapeHtml(composition.nextStep || `We hope to welcome ${cleanText(sponsorNameRaw, 120)} as a TEDxAmman ${conferenceYear} partner. Together, we can create a meaningful conference experience for our audience and community.`);
  const themeCopy = themeIsPrivate
    ? `The ${conferenceYear} conference theme is being kept private and will be announced through TEDxAmman's official channels.`
    : `The ${conferenceYear} conference theme is <strong style="color:#ffffff;">${themeName}</strong>.`;
  const scheduleCopy = conferenceSettings.dateIsPrivate
    ? `The conference date is currently being kept private under our date-surprise campaign (${dateDisplay}).`
    : `The conference is scheduled for ${dateDisplay}.`;
  const venueCopy = venueName
    ? `The planned venue is ${venueUrl ? `<a href="${venueUrl}" style="color:#ffffff;text-decoration:underline;">${venueName}</a>` : `<strong style="color:#ffffff;">${venueName}</strong>`}.`
    : 'Venue details will be confirmed through the official TEDxAmman channels.';
  const ctaBlock = composition.ctaLabel && composition.ctaUrl
    ? `<tr><td style="padding:0 50px 42px;text-align:center;"><a href="${escapeHtml(composition.ctaUrl)}" style="display:inline-block;background:#e62b1e;color:#ffffff;text-decoration:none;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;letter-spacing:.5px;padding:14px 24px;border-radius:28px;">${escapeHtml(composition.ctaLabel)}</a></td></tr>`
    : '';

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>TEDxAmman ${conferenceYear} Partnership Vision</title>
  </head>
  <body style="margin:0;padding:0;background-color:#000000;font-family:Georgia, 'Times New Roman', serif; -webkit-font-smoothing: antialiased;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:30px 10px;background-color:#000000;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;background-color:#0a0a0a;overflow:hidden;">

            <!-- HERO: Full-Width Cinematic Banner (pic3) -->
            <tr>
              <td style="padding:0;position:relative;">
                <img src="cid:pic3" alt="TEDxAmman" style="width:100%;height:auto;display:block;opacity:0.85;" />
              </td>
            </tr>

            <!-- BRAND BAR -->
            <tr>
              <td style="padding:30px 40px;text-align:center;background-color:#0a0a0a;">
                <p style="margin:0;font-size:30px;letter-spacing:1px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
                  <span style="color:#e62b1e;font-weight:900;">TEDx</span><span style="color:#ffffff;font-weight:900;">Amman</span>
                  <span style="color:#333333;font-weight:200;margin:0 12px;font-size:22px;">×</span>
                  <span style="color:#ffffff;font-weight:300;font-size:28px;letter-spacing:0.5px;">${sponsorName}</span>
                </p>
                <div style="width:60px;height:3px;background-color:#e62b1e;margin:18px auto 0 auto;"></div>
              </td>
            </tr>

            <!-- GREETING -->
            <tr>
              <td style="padding:30px 50px 10px 50px;text-align:left;">
                <p style="margin:0;font-size:13px;color:#e62b1e;text-transform:uppercase;letter-spacing:4px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Partnership Vision ${conferenceYear}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:15px 50px 30px 50px;text-align:left;">
                <h2 style="margin:0 0 25px;font-size:26px;color:#ffffff;font-weight:300;font-family:Georgia,'Times New Roman',serif;line-height:1.3;">Dear <span style="font-weight:700;">${greetingName}</span>,</h2>

                <p style="margin:0 0 22px;font-size:17px;color:#bbbbbb;line-height:1.85;font-family:Georgia,'Times New Roman',serif;">
                  ${openingCopy}
                </p>

                <p style="margin:0 0 22px;font-size:17px;color:#bbbbbb;line-height:1.85;font-family:Georgia,'Times New Roman',serif;">
                  ${partnershipCopy}
                </p>

                <p style="margin:0;font-size:17px;color:#bbbbbb;line-height:1.85;font-family:Georgia,'Times New Roman',serif;">
                  TEDxAmman is preparing a public conference connecting original ideas, community, culture, responsible innovation, and leadership. ${scheduleCopy} ${venueCopy} ${themeCopy}
                </p>
              </td>
            </tr>

            <!-- HIGHLIGHT QUOTE -->
            <tr>
              <td style="padding:0 50px 40px 50px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="border-left:4px solid #e62b1e;padding:20px 25px;background-color:#111111;">
                      <p style="margin:0;font-size:20px;color:#ffffff;line-height:1.6;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:400;">
                        "${nextStepCopy}"
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- THEME SECTION -->
            <tr>
              <td style="padding:0 40px 40px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:8px;overflow:hidden;border:1px solid #1f1f1f;">
                  <tr>
                    <td style="padding:32px 32px 14px 32px;text-align:center;">
                      <p style="margin:0;font-size:11px;color:#e62b1e;text-transform:uppercase;letter-spacing:5px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">${conferenceYear} Theme Direction</p>
                      <p style="margin:10px 0 0 0;font-size:30px;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-weight:300;line-height:1.25;">${themeName}</p>
                      <div style="width:50px;height:2px;background-color:#e62b1e;margin:18px auto 0 auto;"></div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:5px 34px 26px 34px;text-align:left;">
                      <p style="margin:0;font-size:16px;color:#bbbbbb;line-height:1.75;font-family:Georgia,'Times New Roman',serif;text-align:center;">
                        ${themeDetails}
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 28px 32px 28px;">
                      <table width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td width="33.33%" style="padding:7px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;border-top:3px solid #e62b1e;">
                              <tr>
                                <td style="padding:18px 14px;text-align:center;">
                                  <p style="margin:0 0 7px 0;font-size:13px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Ideas</p>
                                  <p style="margin:0;font-size:12px;color:#777777;line-height:1.55;font-family:Georgia,'Times New Roman',serif;">Original thinking with the power to shift perspectives.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                          <td width="33.33%" style="padding:7px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;border-top:3px solid #e62b1e;">
                              <tr>
                                <td style="padding:18px 14px;text-align:center;">
                                  <p style="margin:0 0 7px 0;font-size:13px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Community</p>
                                  <p style="margin:0;font-size:12px;color:#777777;line-height:1.55;font-family:Georgia,'Times New Roman',serif;">A shared conference experience rooted in Amman.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                          <td width="33.33%" style="padding:7px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;border-top:3px solid #e62b1e;">
                              <tr>
                                <td style="padding:18px 14px;text-align:center;">
                                  <p style="margin:0 0 7px 0;font-size:13px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Experience</p>
                                  <p style="margin:0;font-size:12px;color:#777777;line-height:1.55;font-family:Georgia,'Times New Roman',serif;">A memorable stage, audience, and partner journey.</p>
                                </td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 34px 34px 34px;">
                      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0a;border-left:4px solid #e62b1e;">
                        <tr>
                          <td style="padding:22px 24px;text-align:left;">
                            <p style="margin:0 0 8px 0;font-size:12px;color:#e62b1e;text-transform:uppercase;letter-spacing:3px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Conference Direction</p>
                            <p style="margin:0;font-size:15px;color:#bbbbbb;line-height:1.75;font-family:Georgia,'Times New Roman',serif;">
                              TEDxAmman will announce the final theme and its full editorial direction through the official conference channels.
                            </p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>

            ${ctaBlock}

            <!-- SECTION: A Glimpse of TEDxAmman 2025 -->
            <tr>
              <td style="padding:0 50px 20px 50px;text-align:center;">
                <p style="margin:0;font-size:11px;color:#e62b1e;text-transform:uppercase;letter-spacing:5px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">A Glimpse of</p>
                <p style="margin:8px 0 0 0;font-size:28px;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-weight:300;letter-spacing:1px;"><span style="color:#e62b1e;font-weight:900;">TEDx</span><span style="color:#ffffff;font-weight:900;">Amman</span> <span style="color:#666666;font-weight:300;">2025</span></p>
                <div style="width:40px;height:2px;background-color:#333333;margin:15px auto 0 auto;"></div>
              </td>
            </tr>

            <!-- IMAGE GRID -->
            <tr>
              <td style="padding:20px 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic1" alt="Audience" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic2" alt="Drone Shot" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic4" alt="Stage" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic5" alt="Speaker" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic6" alt="Speaker Close" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic8" alt="Presenting" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic9" alt="Crowd" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic10" alt="Conference" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic11" alt="Moment" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic12" alt="Gathering" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic13" alt="TEDxAmman Moment 1" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic14" alt="TEDxAmman Moment 2" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 10px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
                  <tr>
                    <td width="49%" style="padding-right:4px;">
                      <img src="cid:pic15" alt="TEDxAmman Moment 3" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                    <td width="49%" style="padding-left:4px;">
                      <img src="cid:pic16" alt="TEDxAmman Moment 4" style="width:100%;height:auto;display:block;border-radius:3px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px 30px 40px;">
                <img src="cid:pic7" alt="Audience Panorama" style="width:100%;height:auto;display:block;border-radius:3px;" />
              </td>
            </tr>

            <!-- EXPLORE MORE SECTION -->
            <tr>
              <td style="padding:20px 40px 40px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:8px;overflow:hidden;">
                  <tr>
                    <td style="padding:30px 30px 10px 30px;text-align:center;">
                      <p style="margin:0;font-size:11px;color:#e62b1e;text-transform:uppercase;letter-spacing:4px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Explore More</p>
                      <p style="margin:8px 0 20px 0;font-size:16px;color:#999999;font-family:Georgia,'Times New Roman',serif;font-style:italic;">Discover the full <span style="color:#e62b1e;font-weight:900;">TEDx</span><span style="color:#ffffff;font-weight:900;">Amman</span> experience</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 30px 30px 30px;">
                      <table width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="padding:12px 20px;border-bottom:1px solid #222222;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                              <tr>
                                <td>
                                  <p style="margin:0;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:600;">📽️ &nbsp;TEDxAmman 2025 Highlight</p>
                                  <p style="margin:4px 0 0 0;font-size:12px;color:#666666;">Relive the magic of our flagship conference</p>
                                </td>
                                <td align="right"><a href="https://TEDxAmman.org/legacy" style="color:#e62b1e;font-size:13px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;text-decoration:none;font-weight:700;">Watch →</a></td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:12px 20px;border-bottom:1px solid #222222;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                              <tr>
                                <td>
                                  <p style="margin:0;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:600;">💡 &nbsp;About TEDxAmman ${conferenceYear} Theme</p>
                                  <p style="margin:4px 0 0 0;font-size:12px;color:#666666;">${themeName}</p>
                                </td>
                                <td align="right"><a href="https://TEDxAmman.org/theme" style="color:#e62b1e;font-size:13px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;text-decoration:none;font-weight:700;">Explore →</a></td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:12px 20px;border-bottom:1px solid #222222;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                              <tr>
                                <td>
                                  <p style="margin:0;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:600;">📸 &nbsp;TEDxAmman Media</p>
                                  <p style="margin:4px 0 0 0;font-size:12px;color:#666666;">Browse the complete photo and video gallery</p>
                                </td>
                                <td align="right"><a href="https://TEDxAmman.org/media" style="color:#e62b1e;font-size:13px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;text-decoration:none;font-weight:700;">View →</a></td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:12px 20px;">
                            <table width="100%" cellpadding="0" cellspacing="0">
                              <tr>
                                <td>
                                  <p style="margin:0;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:600;">🌐 &nbsp;View more on the TEDxAmman Website</p>
                                  <p style="margin:4px 0 0 0;font-size:12px;color:#666666;">Discover more about our community and events</p>
                                </td>
                                <td align="right"><a href="https://TEDxAmman.org/" style="color:#e62b1e;font-size:13px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;text-decoration:none;font-weight:700;">Visit →</a></td>
                              </tr>
                            </table>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- TED AND TEDx ECOSYSTEM LINKS -->
            <tr>
              <td style="padding:0 40px 42px 40px;">
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0b0b0b;border-radius:10px;overflow:hidden;border:1px solid #1f1f1f;">
                  <tr>
                    <td style="padding:32px 30px 14px 30px;text-align:center;background:linear-gradient(135deg,#0b0b0b 0%,#151515 55%,#080808 100%);">
                      <p style="margin:0;font-size:11px;color:#e62b1e;text-transform:uppercase;letter-spacing:4px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Continue Exploring</p>
                      <p style="margin:9px 0 0 0;font-size:24px;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-weight:300;line-height:1.25;">The TED and TEDxAmman idea journey</p>
                      <p style="margin:10px auto 0 auto;max-width:470px;font-size:13px;color:#777777;line-height:1.65;font-family:Georgia,'Times New Roman',serif;">A curated set of official links for the global TED platform, the TEDx talks library, and TEDxAmman's community channels.</p>
                      <div style="width:50px;height:2px;background-color:#e62b1e;margin:18px auto 0 auto;"></div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:16px 30px 14px 30px;">
                      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#151515;border:1px solid #262626;border-radius:8px;overflow:hidden;">
                        <tr>
                          <td style="padding:22px 24px;border-left:4px solid #e62b1e;">
                            <p style="margin:0 0 5px 0;font-size:12px;color:#e62b1e;text-transform:uppercase;letter-spacing:3px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Featured Milestone</p>
                            <p style="margin:0;font-size:17px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TEDxAmman Global Idea Search 2025</p>
                            <p style="margin:7px 0 0 0;font-size:12px;color:#777777;line-height:1.55;font-family:Georgia,'Times New Roman',serif;">A proud moment for Amman and the region, connecting local ideas with a global TED pathway.</p>
                          </td>
                          <td align="right" style="padding:22px 24px;white-space:nowrap;">
                            <a href="https://www.youtube.com/watch?v=zj1gx0yrz8o" style="background-color:#e62b1e;color:#ffffff;font-size:12px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;text-decoration:none;font-weight:800;padding:11px 18px;border-radius:24px;display:inline-block;letter-spacing:0.4px;">Watch Video</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:0 30px 28px 30px;">
                      <table width="100%" cellpadding="0" cellspacing="0">
                        <tr>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://www.ted.com" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Official</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TED Website</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Visit ted.com</span>
                            </a>
                          </td>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://www.youtube.com/ted" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Video</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TED YouTube</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Watch TED</span>
                            </a>
                          </td>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://www.youtube.com/user/TEDxTalks" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Ideas</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TEDx Talks</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Explore talks</span>
                            </a>
                          </td>
                        </tr>
                        <tr>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://www.instagram.com/ted" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Social</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TED Instagram</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Follow TED</span>
                            </a>
                          </td>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://www.instagram.com/tedx_amman/?hl=en" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Amman</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Instagram</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Follow us</span>
                            </a>
                          </td>
                          <td width="33.33%" style="padding:6px;">
                            <a href="https://TEDxAmman.org" style="display:block;text-decoration:none;background-color:#111111;border:1px solid #242424;border-radius:8px;padding:16px 13px;min-height:58px;">
                              <span style="display:block;margin:0 0 6px 0;font-size:11px;color:#777777;text-transform:uppercase;letter-spacing:2px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">Local</span>
                              <span style="display:block;font-size:15px;color:#ffffff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:800;">TEDxAmman</span>
                              <span style="display:block;margin-top:5px;font-size:12px;color:#e62b1e;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;">Visit website</span>
                            </a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- SIGN OFF -->
            <tr>
              <td style="padding:10px 50px 50px 50px;text-align:center;border-top:1px solid #1a1a1a;padding-top:40px;">
                <p style="margin:0;font-size:18px;color:#999999;line-height:1.7;font-family:Georgia,'Times New Roman',serif;font-style:italic;">With warm regards and great anticipation,</p>
                <p style="margin:15px 0 0 0;font-size:18px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:900;letter-spacing:0.5px;">
                  <span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span>
                  <span style="color:#444444;font-weight:300;"> Team</span>
                </p>
              </td>
            </tr>

            <!-- FOOTER -->
            <tr>
              <td style="background-color:#050505;padding:25px 40px;text-align:center;border-top:1px solid #1a1a1a;">
                <p style="margin:0;font-size:10px;color:#444444;letter-spacing:1px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
                  © ${conferenceYear} TEDxAmman · Independently organized TEDx conference under license from TED · TEDxAmman.org
                </p>
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: 'OK'
    };
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, headers, { error: 'Method not allowed' });
  }

  let adminUser: AuthorizedAdmin;

  try {
    adminUser = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Communications Lead'], { pages: ['/admin/sponsor-outreach'] });
  } catch (err: any) {
    const statusCode = err instanceof AdminAuthorizationError ? err.statusCode : 500;
    return jsonResponse(statusCode, headers, {
      error: statusCode === 500 ? 'Authentication is temporarily unavailable' : 'Unauthorized',
    });
  }

  let body: SponsorEmailRequest;

  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResponse(400, headers, { error: 'Invalid JSON body' });
  }

  try {
    const sponsorName = cleanText(body.sponsorName, 120);
    const industry = cleanText(body.industry, 80);
    const recipientNames = cleanText(body.recipientNames, 180);
    const requestedTone = cleanText(body.emailTone, 20);
    const emailTone: SponsorEmailComposition['emailTone'] = ['formal', 'warm', 'concise'].includes(requestedTone)
      ? requestedTone as SponsorEmailComposition['emailTone']
      : 'warm';
    const composition: SponsorEmailComposition = {
      emailTone,
      customOpening: cleanText(body.customOpening, 1000),
      partnershipFocus: cleanText(body.partnershipFocus, 1000),
      nextStep: cleanText(body.nextStep, 700),
      ctaLabel: cleanText(body.ctaLabel, 60),
      ctaUrl: safeHttpsUrl(body.ctaUrl),
    };

    const testMode = Boolean(body.testMode);
    const preview = Boolean(body.preview);

    if (!sponsorName) {
      return jsonResponse(400, headers, { error: 'Sponsor name is required' });
    }

    const { data: siteRow, error: settingsError } = await supabase
      .from('site_settings')
      .select('conference_date, conference_timezone, theme_name, theme_details, date_surprise_mode, date_surprise_text, venue_name, venue_url')
      .eq('id', 1)
      .maybeSingle();
    if (settingsError) {
      return jsonResponse(503, headers, { error: 'Conference settings are temporarily unavailable' });
    }
    const conferenceDate = new Date(siteRow?.conference_date || '2027-07-10T09:00:00+03:00');
    const conferenceYear = conferenceDate.getFullYear();
    const dateIsPrivate = siteRow?.date_surprise_mode !== false;
    const dateDisplay = dateIsPrivate
      ? cleanText(siteRow?.date_surprise_text, 160) || `${conferenceYear} · Date to be announced`
      : new Intl.DateTimeFormat('en-GB', {
          timeZone: cleanText(siteRow?.conference_timezone, 80) || 'Asia/Amman',
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(conferenceDate);
    const conferenceSettings: SponsorConferenceSettings = {
      year: conferenceYear,
      themeName: siteRow?.theme_name || 'To Be Announced',
      themeDetails: siteRow?.theme_details || 'The TEDxAmman conference theme will be announced soon.',
      dateDisplay,
      venueName: cleanText(siteRow?.venue_name, 180) || 'Roman Theatre, Downtown Amman',
      venueUrl: safeHttpsUrl(siteRow?.venue_url),
      dateIsPrivate,
    };
    const htmlContent = buildSponsorEmail(sponsorName, industry, recipientNames, conferenceSettings, composition);

    const safeSponsorSubject = cleanSubjectText(sponsorName);

    const requestedSubject = cleanSubjectText(cleanText(body.subjectOverride, 140));
    const baseSubject = requestedSubject || `TEDxAmman ${conferenceYear} Partnership × ${safeSponsorSubject}`;
    const subject = testMode && !preview ? `[TEST] ${baseSubject}` : baseSubject;

    const internalCcList = [
      'sponsorship@tedxamman.org',
      'a.alnazer@tedxamman.org',
      't.sarayji@tedxamman.org',
      'management@tedxamman.org',
      'team-management@tedxamman.org'
    ];

    const internalBccList = [
      'ahmadghazinazer@gmail.com',
      'tareqsarayji@gmail.com',
      'tedxammanarchive@gmail.com'
    ];

    let toList: string[] = [];
    let ccList: string[] = [];
    let bccList: string[] = [];

    if (testMode) {
      toList = normalizeEmailList(body.testEmail);
      if (toList.length === 0 && !preview) {
        return jsonResponse(400, headers, { error: 'A valid test email is required in test mode' });
      }
    } else {
      toList = normalizeEmailList(body.recipientEmails);
      const rawManualCc = cleanText(body.manualCcEmail, 254).toLowerCase();
      if (rawManualCc && !isValidEmail(rawManualCc)) {
        return jsonResponse(400, headers, { error: 'The additional CC email address is invalid' });
      }

      ccList = uniqueEmails([
        ...internalCcList,
        ...(body.includeDudin ? ['dudin@unfpa.org'] : []),
        ...(rawManualCc ? [rawManualCc] : []),
      ]);
      bccList = uniqueEmails(internalBccList);

      if (toList.length === 0 && !preview) {
        return jsonResponse(400, headers, { error: 'At least one valid recipient email is required' });
      }
    }

    const toField = toList.join(', ');
    const ccField = ccList.join(', ');
    const bccField = bccList.join(', ');

    if (preview) {
      return jsonResponse(200, headers, {
        success: true,
        preview: true,
        subject,
        to: toField || '[Preview only: no recipient selected]',
        cc: ccField || undefined,
        bcc: bccField || undefined,
        html: prepareEmailPresentation(htmlContent,subject).html
      });
    }

    const attachments: Array<{
      filename: string;
      content: Buffer;
      cid: string;
    }> = [];

    for (let i = 1; i <= 16; i += 1) {
      const filename = `pic${i}.jpg`;
      const assetPath = resolveEmailAssetPath(filename);

      if (assetPath) {
        attachments.push({
          filename: `TEDxAmman_${i}.jpg`,
          content: fs.readFileSync(assetPath),
          cid: `pic${i}`
        });
      } else {
        console.warn(`Image not found for ${filename}`);
      }
    }

    const transporter = await getRawTransporter();

    const mailOptions: any = {
      from: `"TEDxAmman Partnerships" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: toField,
      subject,
      html: htmlContent,
      attachments
    };

    if (ccField) mailOptions.cc = ccField;
    if (bccField) mailOptions.bcc = bccField;

    const logMetadata = {
      sponsorName,
      industry,
      recipientNames,
      subject,
      testMode,
      includeDudin: !testMode && Boolean(body.includeDudin),
      manualCcEmail: !testMode ? cleanText(body.manualCcEmail, 254).toLowerCase() || null : null,
      cc: ccList,
      recipients: toList,
      composition: {
        emailTone: composition.emailTone,
        hasSubjectOverride: Boolean(requestedSubject),
        hasCustomOpening: Boolean(composition.customOpening),
        hasPartnershipFocus: Boolean(composition.partnershipFocus),
        hasCustomNextStep: Boolean(composition.nextStep),
        ctaLabel: composition.ctaLabel || null,
        ctaUrl: composition.ctaUrl || null,
      },
      conferenceSnapshot: conferenceSettings,
    };

    // Create the immutable trace before SMTP delivery. If logging is unavailable,
    // the email is intentionally not sent so an untracked admin action cannot occur.
    const { data: emailLog, error: emailLogError } = await supabase.from('email_logs').insert({
      sent_to: toList[0],
      email_type: 'SPONSOR_OUTREACH',
      sent_by_admin_id: adminUser.id || adminUser.sub || null,
      delivery_status: testMode ? 'TEST_SENDING' : 'SENDING',
      metadata: logMetadata,
    }).select('id').single();

    if (emailLogError || !emailLog) {
      console.error('Failed to create required sponsorship email log:', emailLogError);
      return jsonResponse(503, headers, { error: 'Email delivery is temporarily unavailable because the audit record could not be created' });
    }

    const requestIp = event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'] || '';
    const userAgent = event.headers['user-agent'] || '';
    const { error: auditStartError } = await supabase.from('audit_logs').insert({
      admin_id: adminUser.id,
      action: testMode ? 'SPONSOR_OUTREACH_TEST_INITIATED' : 'SPONSOR_OUTREACH_INITIATED',
      entity_type: 'email_log',
      entity_id: emailLog.id,
      new_value_json: {
        sent_to: toList,
        cc: ccList,
        sponsor_name: sponsorName,
        subject,
        test_mode: testMode,
        composition: logMetadata.composition,
        conference_snapshot: conferenceSettings,
      },
      reason: testMode ? 'Administrator initiated a sponsorship test email' : 'Administrator initiated a sponsorship outreach email',
      ip_address: requestIp.slice(0, 45),
      user_agent: userAgent.slice(0, 1000),
    });

    if (auditStartError) {
      await supabase.from('email_logs').update({ delivery_status: 'AUDIT_FAILED' }).eq('id', emailLog.id);
      console.error('Failed to create required sponsorship audit entry:', auditStartError);
      return jsonResponse(503, headers, { error: 'Email delivery was stopped because the required audit entry could not be created' });
    }

    try {
      const delivery = await transporter.sendMail(mailOptions);
      if (delivery.rejected?.length) throw new Error('SMTP rejected one or more recipients. Check provider delivery records before resending.');
    } catch (sendError: any) {
      await Promise.all([
        supabase.from('email_logs').update({
          delivery_status: testMode ? 'TEST_FAILED' : 'FAILED',
          metadata: { ...logMetadata, failure: cleanText(sendError?.message, 300) },
        }).eq('id', emailLog.id),
        supabase.from('audit_logs').insert({
          admin_id: adminUser.id,
          action: testMode ? 'SPONSOR_OUTREACH_TEST_FAILED' : 'SPONSOR_OUTREACH_FAILED',
          entity_type: 'email_log',
          entity_id: emailLog.id,
          reason: cleanText(sendError?.message, 500) || 'SMTP delivery failed',
          ip_address: requestIp.slice(0, 45),
          user_agent: userAgent.slice(0, 1000),
        }),
      ]);
      throw sendError;
    }

    await Promise.all([
      supabase.from('email_logs').update({ delivery_status: testMode ? 'TEST_SENT' : 'SENT' }).eq('id', emailLog.id),
      supabase.from('audit_logs').insert({
        admin_id: adminUser.id,
        action: testMode ? 'SPONSOR_OUTREACH_TEST_SENT' : 'SPONSOR_OUTREACH_SENT',
        entity_type: 'email_log',
        entity_id: emailLog.id,
        new_value_json: { sent_to: toList, cc: ccList, sponsor_name: sponsorName, test_mode: testMode },
        reason: testMode ? 'Sponsorship test email delivered by SMTP' : 'Sponsorship outreach email delivered by SMTP',
        ip_address: requestIp.slice(0, 45),
        user_agent: userAgent.slice(0, 1000),
      }),
    ]);
    return jsonResponse(200, headers, {
      success: true,
      message: testMode
        ? `Test email sent to ${toField}`
        : `Email sent to ${toField}`,
      to: toField,
      cc: ccField || undefined
    });
  } catch (err: any) {
    console.error('Sponsor outreach error:', err);

    return jsonResponse(500, headers, {
      error: err?.message || 'Failed to send sponsor outreach email'
    });
  }
};
