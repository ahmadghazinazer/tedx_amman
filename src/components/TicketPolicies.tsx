const sections = [
  {
    title: 'General',
    rules: [
      'Attendees must be at least 12 years old.',
      'Ticket resale is strictly prohibited.',
      'Tickets are non-refundable unless the organizers cancel the entire event. Transfers require prior written approval from the TEDxAmman team.',
      'The organizer accepts no liability for injury, illness, death, or loss or damage to personal effects arising from or in connection with the event.',
      'Check the event date, time, location and age requirement before attending.',
      'Arrive early. Late entry may be refused without compensation.',
      'Professional cameras and video recorders are prohibited.',
      'By attending, you consent to photo, audio and video recording for media use. Purchasing a ticket confirms your consent to being filmed or recorded as part of the audience.',
      'Purchase tickets through the official website. TEDxAmman is not responsible for duplicates or fraud.',
      'Animals and pets are prohibited.',
    ],
  },
  {
    title: 'Entry Policy',
    rules: [
      'Organizers may refuse entry or remove anyone who disrupts the event, affects others’ enjoyment or refuses a security check.',
      'Re-entry is prohibited for security reasons.',
      'Each barcode admits one entry. A duplicate barcode may prevent admission.',
      'Wear the wristband provided at entry throughout the event. Removing it may result in ejection without compensation.',
    ],
  },
  {
    title: 'Security',
    rules: [
      'Attendees and their belongings are subject to search as a condition of entry. Prohibited or dangerous items will be confiscated.',
      'Prohibited items include illegal substances, weapons, sharp tools, flammable materials, laser pens, large bags, glass, outside food or drinks, professional cameras and drones.',
    ],
  },
];

export function TicketPolicies({ collapsible = false }: { collapsible?: boolean }) {
  return <>{sections.map(({ title, rules }) => {
    const list = <ul className="list-disc pl-5 space-y-2 text-sm text-gray-300 leading-relaxed marker:text-zinc-600">
      {rules.map(rule => <li key={rule}>{rule}</li>)}
      {title === 'General' && <li>By booking, you accept the <a href="/legal#terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">TEDxAmman website Terms &amp; Conditions</a>.</li>}
    </ul>;
    return collapsible
      ? <details key={title} className="tickets-policy"><summary>{title}<span aria-hidden="true">+</span></summary>{list}</details>
      : <section key={title}><h3 className="text-ted-red font-bold uppercase tracking-widest text-sm mb-3">{title}</h3>{list}</section>;
  })}</>;
}
