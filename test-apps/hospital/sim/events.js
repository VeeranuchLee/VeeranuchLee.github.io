/** Choice cards and the lines Auntie Pim would recognise. Effects live in the simulation. */

export const EVENT_DEFS = {
  "velvet-offer": {
    title: "Velvet Shock in the porch",
    story:
      "Someone has collapsed. The roster may pay 12,000 S times a weight of 4, two months from now, if the expensive-case pool still has room. A visiting surgeon will take the case for a private doctor fee of 40,000 S. At the usual cut, 34,000 S leaves tonight. Your own salaried doctors can take it instead.",
    books:
      "Accrue min(12,000 × 4, pool left) = up to 48,000, cash on day + 60. Visitor: 0.85 × 40,000 = 34,000 paid now. A famous cut would be only 8% kept, 0.92 × 40,000 = 36,800 paid out. ICU nurses, drugs, and the bed are still yours.",
    choices: [
      { id: "staff", label: "Our own doctors", auto: true },
      { id: "visitor", label: "Pay the visitor 34,000 S", auto: false },
    ],
  },
  rival: {
    title: "A rival clinic",
    story: "A new clinic across the market is taking the paying patients. The roster list does not move this week. Next year's sign-ups might.",
    books: "Self-pay arrivals × 0.8 for 60 days. Roster admit rate is unchanged. Reputation − 6.",
    choices: [{ id: "ok", label: "Noted", auto: true }],
  },
  inflation: {
    title: "The wholesaler's letter",
    story: "Gauze, drugs, and oxygen all cost more. The letter does not apologise.",
    books: "Drug costs × 1.12 from today.",
    choices: [{ id: "ok", label: "Noted", auto: true }],
  },
  "rate-cut": {
    title: "The expensive-case rate is cut",
    story:
      "The office that pays for heavy roster admissions has reset the rate from 12,000 S to 8,000 S for the rest of the year. Anything already promised and not yet paid is written down. Anyone you already paid in full does not give it back.",
    books: "New accruals use 8,000 × AdjRW. Open high-cost receivables shrink to the same rate. Cash already paid to a surgeon stays paid.",
    choices: [{ id: "ok", label: "Take the cut", auto: true }],
  },
  overrun: {
    title: "The region overran",
    story:
      "Every hospital in the region coded more inpatient weight than the budget held. The commons office pays the same 8,350 S per AdjRW, times a smaller factor, until the year turns. Claims you have already filed shrink with it.",
    books: "commons inpatient = AdjRW × 8,350 × budget factor. Factor × 0.88 for the rest of the year. Open commons inpatient receivables × 0.88.",
    choices: [{ id: "ok", label: "Noted", auto: true }],
  },
  registration: {
    title: "Registration week",
    story: "People may change their roster hospital this week. Reputation and what you spent on the town bring next year's names. They do not change who is already in a bed.",
    books: "N next year ≈ N × retention + sign-ups from marketing. This week's admit rate uses the new N only after you accept.",
    choices: [{ id: "ok", label: "Open the books", auto: true }],
  },
  survey: {
    title: "Hearthmark survey",
    story: "Surveyors walk the wards. A calm house with enough nurses can earn the seal, or keep it. A thin, rushed house can lose it.",
    books: "Tier 1 / 2 / 3 pays covenant admissions at 7,000 / 10,000 / 13,000 per AdjRW. The seal lasts a year. Losing it while you still hold roster or commons ends the run.",
    choices: [{ id: "ok", label: "Walk with them", auto: true }],
  },
  upcode: {
    title: "A kinder weight",
    story:
      "Someone in records suggests coding the covenant coughs a little heavier. The payment would rise. The patients would not be sicker. Surveys notice that shape.",
    books: "Paid AdjRW × 1.25 for 90 days on covenant admissions. If the paid mean jumps 15% and the true tier does not, the audit claws back 12% of that quarter.",
    choices: [
      { id: "honest", label: "Code what you saw", auto: true },
      { id: "upcode", label: "Lift the weights", auto: false },
    ],
  },
};

const SCRIPTS = {
  2: [{ day: 40, id: "velvet-offer" }, { day: 200, id: "rival" }],
  3: [{ day: 220, id: "inflation" }, { day: 300, id: "overrun" }],
  4: [{ day: 70, id: "upcode" }, { day: 260, id: "rival" }],
  5: [
    { day: 60, id: "inflation" },
    { day: 100, id: "rival" },
    { day: 150, id: "rate-cut" },
  ],
};

export function scriptedOn(scenarioId, day) {
  const list = SCRIPTS[scenarioId] || [];
  return list.filter((row) => row.day === day).map((row) => row.id);
}

export function eventDef(id) {
  return EVENT_DEFS[id] || null;
}
