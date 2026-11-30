/** Approved announcement copy. Planned items must never be represented as confirmed. */
const aftersDateTime = "Friday, 9 July 2027 at 7:00 PM (Amman time)";
const aftersVenue = "one of Amman’s most luxurious hotels";
const aftersDescription = `Join invited TEDxAmman speakers, VIP guests and partners for a gala at ${aftersVenue}. Over a gourmet dinner and live entertainment, there’s time to meet the speakers and exchange ideas before the conference.`;

export const EVENT_2027 = {
  name: "TEDxAmman 2027",
  theme: "Beyond Why",
  introduction:
    "We spent 2025 asking why. In 2027, we explore what we do with the answer.",
  description:
    "The theme explores how curiosity becomes action, how ideas shape our communities, and how understanding changes who we become.",
  plannedDate: "10 July 2027",
  dateISO: "2027-07-10",
  timezone: "Asia/Amman",
  location: "Amman, Jordan",
  expectedAttendance: "4,000+ people",
  pillars: [
    {
      title: "BEYOND YPS — Youth, Peace & Security",
      description:
        "The primary pillar: youth participation, peacebuilding, resilience and stronger communities.",
    },
    {
      title: "BEYOND INTELLIGENCE — AI, Technology & the Future",
      description:
        "Practical innovation, future skills, responsible technology, and science and climate solutions.",
    },
    {
      title: "BEYOND SELF — People, Identity & Community",
      description:
        "Belonging, mental health, creativity, leadership and personal growth that contributes to others.",
    },
  ],
  venues: [
    {
      name: "Roman Theatre",
      description:
        "Main TEDx Talks, musical performances and evening light show.",
    },
    {
      name: "Hashemite Square",
      description:
        "Partners Village, interactive experiences, technology demonstrations and cultural activities.",
    },
    {
      name: "Odeon Theatre",
      description: "VIP lounge, partner hospitality and networking.",
    },
  ],
  programme:
    "Idea-led talks by potential Jordanian, regional and international speakers; a dedicated YPS session; an innovation session; practical activations; and live musical and artistic performances. Speakers and performing artists remain subject to confirmation.",
  aftersDateTime,
  aftersDescription,
  aftersTicket: `Your ticket includes admission to The Afters on ${aftersDateTime} at ${aftersVenue}.`,
  afters: `The Afters is included exclusively with Networking Class + Luxury Dinner on ${aftersDateTime}. ${aftersDescription}`,
  impact:
    "Professional multi-camera recording, digital knowledge content and a post-event impact report. Eligible talks will be submitted through TED’s official publication process.",
};
export const EVENT_2027_TEXT = `${EVENT_2027.name} — Event Details
Theme: ${EVENT_2027.theme}
${EVENT_2027.introduction}
${EVENT_2027.description}

The three pillars
${EVENT_2027.pillars
  .map(
    (p, i) => `${i + 1}. ${p.title}
${p.description}`,
  )
  .join("\n")}

Planned date: ${EVENT_2027.plannedDate}
Location: ${EVENT_2027.location}
Expected attendance: ${EVENT_2027.expectedAttendance}

Planned venues
${EVENT_2027.venues.map((v) => `${v.name}: ${v.description}`).join("\n")}

Programme
${EVENT_2027.programme}

The Afters
${EVENT_2027.afters}

Content and lasting impact
${EVENT_2027.impact}`;
