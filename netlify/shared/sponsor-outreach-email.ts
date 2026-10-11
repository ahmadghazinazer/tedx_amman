import { EVENT_2027 } from '../../src/content/event2027';
import { escapeHtml } from './public-request';

/** The audit snapshot and visible copy share the announced event source. */
export const sponsorConferenceSnapshot = {
  ...EVENT_2027,
  year: 2027,
  themeName: EVENT_2027.theme,
  themeDetails: EVENT_2027.description,
  dateDisplay: EVENT_2027.plannedDate,
  venueName: EVENT_2027.venues.map(v => v.name).join(', '),
  venueUrl: 'https://tedxamman.org/location',
  dateIsPrivate: false,
};

export type SponsorEmailComposition = {
  emailTone: 'formal' | 'warm' | 'concise';
  customOpening: string;
  partnershipFocus: string;
  nextStep: string;
  ctaLabel: string;
  ctaUrl: string;
};

const cleanText = (value: string, maxLength: number) => value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);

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

export function buildSponsorEmail(
  sponsorNameRaw: string,
  industryRaw: string,
  recipientNamesRaw = '',
  composition: SponsorEmailComposition
): string {
  const sponsorName = escapeHtml(cleanText(sponsorNameRaw, 120));
  const industry = cleanText(industryRaw, 80);
  const recipientNames = cleanText(recipientNamesRaw, 180);
  const conferenceYear = 2027;
  const themeName = escapeHtml(EVENT_2027.theme);
  const dateDisplay = escapeHtml(EVENT_2027.plannedDate);
  const venueName = escapeHtml(EVENT_2027.venues.map(v => v.name).join(', '));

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
  const themeCopy = `The ${conferenceYear} conference theme is <strong style="color:#ffffff;">${themeName}</strong>.`;
  const scheduleCopy = `The planned conference date is ${dateDisplay}, in Amman, Jordan.`;
  const venueCopy = `Our three planned spaces are <strong style="color:#ffffff;">${venueName}</strong>.`;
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

