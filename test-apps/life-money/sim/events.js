/**
 * Forty life events. Effects are declarative so the engine stays free of story code.
 * The first choice is the cautious one a headless life takes.
 * Scams explain red flags. They never explain how to run one.
 */

export const EVENT_FIELDS = ["id", "title", "when", "story", "choices"];

export const SCAM_DEBRIEF = [
  "A return promised far above government bonds and shares is a warning, not a gift.",
  "Pressure to bring family or friends in is a second warning.",
  "There were no audited statements you could read. The payments were not backed by a business, a bond, or a fund you could check, and then they stopped.",
];

function ev(partial) {
  return Object.assign({ once: false, weight: 1 }, partial);
}

function choice(id, label, detail, effects) {
  return { id, label, detail, effects: effects || [] };
}

export const EVENTS = [
  ev({
    id: "merit-fever",
    title: "Merit and a fever",
    when: "parents",
    weight: 2,
    story: "A parent is ill and the household chat asks for help. A few thousand baht a month would cover the clinic and the bus. Refusing is allowed. It changes the bond, and it changes the chance of a later inheritance.",
    choices: [
      choice("visit", "Send 3,000 once", "A visit and a small gift. Bonds rise a little.", [
        { op: "cash", amount: -3000 },
        { op: "stat", stat: "bonds", delta: 3 },
      ]),
      choice("pledge", "Send 5,000 a month", "The pledge joins your essential bills. Bonds rise, and a later inheritance is a little more likely.", [
        { op: "pledge", amount: 5000 },
        { op: "stat", stat: "bonds", delta: 6 },
        { op: "flag", key: "supportedParents", value: true },
      ]),
      choice("refuse", "Say you cannot", "Bonds fall.", [
        { op: "stat", stat: "bonds", delta: -8 },
        { op: "flag", key: "refusedParents", value: true },
      ]),
    ],
  }),
  ev({
    id: "songkran-crash",
    title: "Songkran crash",
    when: "motorcycle",
    weight: 2,
    story: "Songkran traffic. The bike needs a shop. A helmet, which you can set on the life-choices screen, softens the injury.",
    choices: [
      choice("small-repair", "Pay a small repair, 8,000", "The bike rolls again. Health dips.", [
        { op: "cash", amount: -8000 },
        { op: "stat", stat: "health", delta: -4 },
        { op: "helmet" },
      ]),
      choice("full-repair", "Restore it properly", "8,000–25,000 at the shop, and a harder health hit if you rode without a helmet.", [
        { op: "cash", min: -25000, max: -8000 },
        { op: "stat", stat: "health", delta: -10 },
        { op: "helmet" },
      ]),
    ],
  }),
  ev({
    id: "dengue",
    title: "Dengue",
    when: "always",
    weight: 2,
    story: "A fever that does not bluff. Formal jobs keep a short sick cover through Social Security or CSMBS. Informal work loses the month.",
    choices: [
      choice("rest", "Rest and use the cover you have", "Insured and civil-service households pay a small public-hospital bill, or none. Informal work loses a month of pay.", [
        { op: "sick" },
        { op: "stat", stat: "health", delta: -6 },
      ]),
      choice("private-room", "Ask for a private room", "CSMBS and Social Security do not make a private room free.", [
        { op: "sick" },
        { op: "cash", amount: -12000 },
        { op: "stat", stat: "health", delta: -3 },
      ]),
    ],
  }),
  ev({
    id: "csmbs-year",
    title: "CSMBS year",
    when: "csmbs",
    weight: 1,
    story: "A civil-service household's public-hospital bill is waived this year. A private room is still extra. The cover is the quiet part of a kharatchakan salary.",
    choices: [
      choice("public", "Stay with the public ward", "The bill is waived.", [
        { op: "stat", stat: "health", delta: 2 },
      ]),
      choice("private", "Pay for a private room", "About 15,000 for comfort the scheme does not buy.", [
        { op: "cash", amount: -15000 },
        { op: "stat", stat: "happiness", delta: 2 },
      ]),
    ],
  }),
  ev({
    id: "flooded-floor",
    title: "Flooded ground floor",
    when: "ground-floor",
    weight: 2,
    story: "Water takes the ground floor. A stall, a shophouse, or a family shop loses stock. An upper-floor condo is spared — that is why this card did not arrive for a high room.",
    choices: [
      choice("clear", "Clear what you can, about 20,000", "You save some stock and lose a layer of it.", [
        { op: "cash", amount: -20000 },
        { op: "stat", stat: "happiness", delta: -3 },
      ]),
      choice("replace", "Replace the stock", "Somewhere between 20,000 and 150,000, depending on what the water took.", [
        { op: "cash", min: -150000, max: -20000 },
        { op: "stat", stat: "happiness", delta: -2 },
      ]),
    ],
  }),
  ev({
    id: "drought-year",
    title: "Drought year",
    when: "rice-or-rubber",
    weight: 2,
    story: "The rain is late. Rice and rubber income halves for the year.",
    choices: [
      choice("endure", "Work the year as it is", "Income from the trees or the paddy is cut in half.", [
        { op: "mod", key: "drought", years: 1 },
      ]),
      choice("off-farm", "Spend the spare points on off-farm work", "You add a hard side season. Happiness dips.", [
        { op: "mod", key: "drought", years: 1 },
        { op: "hustle", id: "night-stall", points: 2 },
        { op: "stat", stat: "happiness", delta: -3 },
      ]),
    ],
  }),
  ev({
    id: "durian-spike",
    title: "Durian price spike",
    when: "durian",
    weight: 1,
    story: "The price at the shed doubles for bearing trees. Young trees still earn nothing.",
    choices: [
      choice("sell", "Sell the harvest", "Bearing orchards double for a year. If your trees are still young, the card is only news.", [
        { op: "mod", key: "durianSpike", years: 1 },
        { op: "stat", stat: "happiness", delta: 3 },
      ]),
      choice("hold", "Hold for a later price", "You might miss the spike. The fruit does not wait kindly.", [
        { op: "stat", stat: "happiness", delta: -1 },
      ]),
    ],
  }),
  ev({
    id: "rubber-slump",
    title: "Rubber price slump",
    when: "rubber",
    weight: 1,
    story: "The sheet price falls. Tapping income drops by half for two years.",
    choices: [
      choice("tap", "Keep tapping", "Two thin years.", [
        { op: "mod", key: "rubberSlump", years: 2 },
      ]),
      choice("pause", "Pause and take other work", "You still feel the slump, and you open a side hustle.", [
        { op: "mod", key: "rubberSlump", years: 2 },
        { op: "hustle", id: "rider", points: 2 },
      ]),
    ],
  }),
  ev({
    id: "wage-notice",
    title: "New minimum-wage notice",
    when: "factory",
    weight: 1,
    story: "The daily floor steps up. Employers trim overtime to pay for it. Bottom jobs move. The notice is not a raise for a salaried desk.",
    choices: [
      choice("stay", "Stay on the line", "The base nudges up. Overtime eases off.", [
        { op: "mod", key: "wageBump", years: 1 },
      ]),
      choice("look", "Look at other work", "Happiness rises a little. The pay change is the same.", [
        { op: "mod", key: "wageBump", years: 1 },
        { op: "stat", stat: "happiness", delta: 1 },
      ]),
    ],
  }),
  ev({
    id: "raise-round",
    title: "Raise round",
    when: "formal",
    weight: 2,
    story: "Formal desks are budgeting raises near 5% this year. The career ladder already walks from the start band to the mid band. This card is a small extra step, and it waits a year after you change jobs.",
    choices: [
      choice("accept", "Take the step", "About 2% on top of the ladder, if you have been in the seat a year. Capped so it cannot stack into a director's pay.", [
        { op: "raise" },
      ]),
      choice("push", "Ask for more", "Sometimes you get the same 2%. Sometimes the conversation costs a little happiness.", [
        { op: "raise" },
        { op: "stat", stat: "happiness", delta: -1 },
      ]),
    ],
  }),
  ev({
    id: "dept-freeze",
    title: "Department freeze",
    when: "civil",
    weight: 1,
    story: "The department skips a step this year. The pension clock still turns. The salary clock waits.",
    choices: [
      choice("wait", "Wait the year out", "One ladder step is skipped.", [
        { op: "mod", key: "freeze", years: 1 },
      ]),
      choice("tutor", "Tutor on the side", "Tutoring takes time. The freeze still happens.", [
        { op: "mod", key: "freeze", years: 1 },
        { op: "hustle", id: "tutoring", points: 1 },
      ]),
    ],
  }),
  ev({
    id: "private-hospital",
    title: "Shift to a private hospital",
    when: "nurse-or-public-doctor",
    weight: 1,
    once: true,
    story: "A private hospital offers a jump in pay. CSMBS and the civil pension path stop if you go.",
    choices: [
      choice("stay", "Stay public", "The scale, the cover, and the pension path remain.", []),
      choice("jump", "Take the private offer", "Pay jumps. The civil cover ends.", [
        { op: "private-shift" },
      ]),
    ],
  }),
  ev({
    id: "licence-exam",
    title: "Licence exam",
    when: "exam-ready",
    weight: 2,
    story: "Lawyer, CPA, guide, or insurance. A pass opens the job. A fail costs the fee and the year of waiting.",
    choices: [
      choice("sit", "Sit the exam", "The fee is about 8,000. A pass is a coin toss plus your preparation, simplified here to a little better than half.", [
        { op: "exam", fee: 8000, pass: 0.62 },
      ]),
      choice("later", "Wait a year", "No fee. No licence yet.", []),
    ],
  }),
  ev({
    id: "masters-offer",
    title: "Master's offer",
    when: "can-master",
    weight: 1,
    story: "Two years, two time points, and tuition. A master's lifts a civil-service start into the low 20,000s. It does not grant a medical licence.",
    choices: [
      choice("later", "Not this year", "You keep the time points.", []),
      choice("accept", "Enrol", "About 80,000 a year at a public faculty, for two years.", [
        { op: "school", kind: "master" },
      ]),
    ],
  }),
  ev({
    id: "online-course",
    title: "Online course",
    when: "always",
    weight: 2,
    story: "One time point and a fee. A coin flip toward a freelance tier or a small raise. It never grants a medical, law, or guide licence.",
    choices: [
      choice("skip", "Skip it", "You keep the point.", []),
      choice("take", "Take the course", "About 4,000, one point, and a coin flip.", [
        { op: "course" },
      ]),
    ],
  }),
  ev({
    id: "partner-meet",
    title: "Partner",
    when: "no-partner",
    weight: 2,
    story: "Someone could share the household. Any two adults may. Shared rent, a bond, and either a second income or a person at home.",
    choices: [
      choice("stay", "Stay as you are", "Nothing changes at home.", []),
      choice("earn", "Share with a partner who works", "Rent falls a little. Their pay is theirs, and their tax is theirs.", [
        { op: "partner", mode: "earn" },
      ]),
      choice("home", "Share with a partner at home", "They cover young children. There is no second pay.", [
        { op: "partner", mode: "home" },
      ]),
    ],
  }),
  ev({
    id: "sin-sod",
    title: "Sin sod talk",
    when: "partner",
    weight: 1,
    once: true,
    story: "The families are discussing sin sod — a gift from one family to the other, often partly returned as household cash. The talk runs from 100,000 to 1,000,000. You choose what to return.",
    choices: [
      choice("modest", "A modest gift, 100,000, mostly returned", "You pay 100,000 and 70,000 comes back as joint cash.", [
        { op: "cash", amount: -30000 },
        { op: "stat", stat: "bonds", delta: 4 },
      ]),
      choice("mid", "A mid gift you partly return", "You pay 400,000 and half returns as joint cash.", [
        { op: "cash", amount: -200000 },
        { op: "stat", stat: "bonds", delta: 6 },
      ]),
      choice("keep-out", "Ask to skip it", "Some families agree. Bonds take a small dent.", [
        { op: "stat", stat: "bonds", delta: -3 },
      ]),
    ],
  }),
  ev({
    id: "wedding",
    title: "Wedding",
    when: "partner",
    weight: 1,
    once: true,
    story: "A planner's bands, before any sin sod: a small party, a medium one, or a large one. Happiness rises. A loan is offered with the large one.",
    choices: [
      choice("home", "A party at home, 40,000", "Food, clothes, and a long table.", [
        { op: "cash", amount: -40000 },
        { op: "stat", stat: "happiness", delta: 6 },
        { op: "stat", stat: "bonds", delta: 4 },
      ]),
      choice("medium", "A medium hall", "About 800,000. Joy, and a lighter wallet.", [
        { op: "cash", amount: -800000 },
        { op: "stat", stat: "happiness", delta: 8 },
      ]),
      choice("loan", "A large party on a loan", "About 1,700,000, financed. The Gate feels the payment.", [
        { op: "wedding-loan" },
        { op: "stat", stat: "happiness", delta: 8 },
        { op: "stat", stat: "bonds", delta: 2 },
      ]),
    ],
  }),
  ev({
    id: "pregnancy",
    title: "A child",
    when: "partner",
    weight: 2,
    story: "A child would take time points and, at a private hospital, somewhere between 50,000 and 200,000. A public birth under a scheme is a much smaller bill. The tax allowance is 30,000 for a first child and 60,000 for a later child born from 2018.",
    choices: [
      choice("not-now", "Not this year", "The household stays as it is.", []),
      choice("public", "A public birth", "A small bill if a scheme covers you. The child arrives.", [
        { op: "cash", amount: -8000 },
        { op: "child", school: "public" },
      ]),
      choice("private", "A private package", "About 130,000, inside the common Bangkok band.", [
        { op: "cash", amount: -130000 },
        { op: "child", school: "public" },
        { op: "stat", stat: "happiness", delta: 2 },
      ]),
    ],
  }),
  ev({
    id: "school-choice",
    title: "School",
    when: "has-child",
    weight: 2,
    story: "Public school is close to free plus uniforms and activities. Thai private schools are often 150,000–400,000 a year. International tuition runs much higher. The choice changes the Gate's essential bill.",
    choices: [
      choice("public", "Public school", "About 6,000 a year for uniforms and activities, in this sim.", [
        { op: "school", tier: "public" },
      ]),
      choice("private", "Thai private school", "About 250,000 a year for each child in school. The Gate rises.", [
        { op: "school", tier: "private" },
        { op: "stat", stat: "happiness", delta: 2 },
      ]),
      choice("international", "International school", "About 600,000 a year in this sim, inside a real range that runs far higher. The Gate rises a lot.", [
        { op: "school", tier: "international" },
        { op: "stat", stat: "happiness", delta: 2 },
      ]),
    ],
  }),
  ev({
    id: "child-abroad",
    title: "Child abroad plan",
    when: "older-child",
    weight: 1,
    story: "A multi-year plan to send a child abroad. Happiness and reputation rise only if the household can pay without informal debt.",
    choices: [
      choice("no", "Keep school here", "The plan stays a conversation.", []),
      choice("yes", "Start the fund", "About 400,000 a year. If you sign an informal loan to do it, the warmth does not arrive.", [
        { op: "abroad" },
      ]),
    ],
  }),
  ev({
    id: "divorce",
    title: "Divorce",
    when: "partner",
    weight: 1,
    story: "The household splits. Assets split. Two roofs replace one. Bonds reset.",
    choices: [
      choice("mend", "Try to mend it", "A hard season, and the household stays.", [
        { op: "stat", stat: "happiness", delta: -4 },
        { op: "stat", stat: "bonds", delta: -3 },
      ]),
      choice("split", "Separate", "Cash and listed holdings split. You pay a full rent again.", [
        { op: "divorce" },
      ]),
    ],
  }),
  ev({
    id: "parent-dies",
    title: "A parent dies",
    when: "parents-older",
    weight: 1,
    story: "A death in the family. What arrives may be a shophouse, a bundle of gold, some cash, or a debt. CSMBS cover for that parent ends. There is no income tax on the inheritance itself in this sim; selling jewellery still loses the spread.",
    choices: [
      choice("accept", "Receive what is left", "The roll is the family's, not a strategy.", [
        { op: "inherit" },
        { op: "stat", stat: "happiness", delta: -8 },
        { op: "stat", stat: "bonds", delta: -4 },
      ]),
      choice("sibling", "Ask a sibling to settle the papers", "You still feel the loss. Nothing is booked in your name this year.", [
        { op: "stat", stat: "happiness", delta: -6 },
        { op: "stat", stat: "bonds", delta: 2 },
      ]),
    ],
  }),
  ev({
    id: "gold-inheritance",
    title: "Inheritance, in gold",
    when: "parents-older",
    weight: 1,
    story: "A small bundle of gold jewellery, a cultural and simple gift. It spends badly: the ornament spread is wide. It sits quietly if you keep it.",
    choices: [
      choice("keep", "Keep it", "Two baht-weight of ornament, at the shop's wide spread.", [
        { op: "gold", weight: 2, kind: "gold-ornament" },
        { op: "stat", stat: "bonds", delta: 3 },
      ]),
      choice("sell", "Sell it this week", "You receive the buy-back, which is well under the display price.", [
        { op: "gold-sell" },
      ]),
    ],
  }),
  ev({
    id: "payday-gold",
    title: "Payday gold",
    when: "always",
    weight: 2,
    story: "A relative urges one baht-weight of gold on payday. Harmless if cash remains. Dangerous on a card.",
    choices: [
      choice("no", "Smile and buy nothing", "The relative is disappointed for a day.", [
        { op: "stat", stat: "bonds", delta: -1 },
      ]),
      choice("cash", "Buy one baht-weight with cash", "You pay the shop's ask. If the wallet cannot cover it, the button does nothing and you will see why.", [
        { op: "gold", weight: 1, kind: "gold-bar", cashOnly: true },
      ]),
      choice("card", "Buy it on the card", "The metal is real. The 16% card is the expensive part.", [
        { op: "gold-on-card" },
      ]),
    ],
  }),
  ev({
    id: "lottery-habit",
    title: "Lottery habit",
    when: "always",
    weight: 2,
    story: "Tickets are 80 baht. The expected value is negative. A low happiness month makes the queue look kinder. Underground betting is a cash drain and a legal risk, never a strategy — this card does not offer it.",
    choices: [
      choice("none", "Buy none", "You walk past the stall.", []),
      choice("two", "Buy two tickets", "160 baht. A tiny chance of a small prize. The habit is the cost.", [
        { op: "lottery", tickets: 2 },
      ]),
      choice("stack", "Buy a stack", "The sim caps a stack at 20 tickets so a sad month cannot empty the year.", [
        { op: "lottery", tickets: 20 },
      ]),
    ],
  }),
  ev({
    id: "card-minimum",
    title: "Credit-card minimum",
    when: "has-card",
    weight: 2,
    story: "The card balance compounds near 16% effective. Paying the minimum keeps the balance alive. A conversion to a five-year term loan is on the table.",
    choices: [
      choice("aggressive", "Pay it down", "Extra cash above a six-month reserve goes to the card.", [
        { op: "debt-policy", value: "aggressive" },
      ]),
      choice("minimum", "Pay only the minimum", "The balance lingers. Happiness takes a small hit each year you live this way.", [
        { op: "debt-policy", value: "minimum" },
        { op: "stat", stat: "happiness", delta: -2 },
      ]),
      choice("convert", "Convert to a 5-year term", "The rate drops toward 12% effective and the payment becomes a schedule. Read the quote on the year card.", [
        { op: "convert-card" },
      ]),
    ],
  }),
  ev({
    id: "title-loan",
    title: "Car-title loan",
    when: "has-car",
    weight: 1,
    story: "Fast cash near the 24% ceiling, secured on the only vehicle. If you miss payments, the car is the collateral.",
    choices: [
      choice("no", "Keep the title", "You leave with the same cash you walked in with.", []),
      choice("yes", "Borrow against the car", "Half the car's current value, 24% effective, two years. The star for staying clear of informal debt still cares about handshake loans; this one is legal and still harsh.", [
        { op: "title-loan" },
      ]),
    ],
  }),
  ev({
    id: "handshake-loan",
    title: "Handshake loan",
    when: "always",
    weight: 1,
    story: "Cash today, a monthly rate in the teens, nothing you can show a court with any comfort. The year-ahead multiple is the whole lesson.",
    choices: [
      choice("no", "Do not sign", "You keep the problem you already have.", []),
      choice("yes", "Take 20,000 at 10% a month", "If it rolls for a year with no principal paid, 20,000 becomes about 62,800. That multiple is why this is a trap.", [
        { op: "handshake", amount: 20000, monthlyRate: 0.10 },
      ]),
    ],
  }),
  ev({
    id: "zero-down-car",
    title: "Zero-down car",
    when: "no-car",
    weight: 1,
    story: "A city car between 600,000 and 1,100,000. The poster says a low flat rate. A 3% flat rate is about 5.6% effective. The Gate rises by the payment.",
    choices: [
      choice("walk", "Keep walking and riding", "No new payment.", []),
      choice("modest", "A 700,000 car at 3% flat, 5 years", "You will see the effective rate on the loan before it posts.", [
        { op: "buy-car", price: 700000, flat: 0.03, years: 5 },
      ]),
      choice("dear", "A 1,100,000 car at 4% flat, 5 years", "A larger payment. The effective rate is higher than the poster.", [
        { op: "buy-car", price: 1100000, flat: 0.04, years: 5 },
      ]),
    ],
  }),
  ev({
    id: "motorcycle-offer",
    title: "A motorcycle",
    when: "no-motorcycle",
    weight: 1,
    story: "40,000–80,000. It enables delivery work, and it enables the Songkran crash. The legal ceiling on a motorcycle loan is about 23% effective.",
    choices: [
      choice("no", "Not this year", "You stay on foot and on the train.", []),
      choice("used", "Buy a used bike for 45,000 cash", "If the wallet is short, the purchase does not happen.", [
        { op: "buy-moto", price: 45000 },
      ]),
      choice("loan", "Finance 70,000 at 18% effective", "Under the 23% ceiling, and still a costly way to start a gig.", [
        { op: "buy-moto", price: 70000, finance: true },
      ]),
    ],
  }),
  ev({
    id: "viral-clip",
    title: "Viral clip",
    when: "creator",
    weight: 2,
    story: "A clip lifts the channel to several times its usual views for a year, then decays. Brands offer somewhere between 15,000 and 150,000 if the numbers are real.",
    choices: [
      choice("post", "Let it run", "Ad money scales up for a year. A brand may call.", [
        { op: "mod", key: "viral", years: 1 },
        { op: "brand-deal" },
      ]),
      choice("ignore", "Stay off the trend", "Reputation holds. The spike passes.", []),
    ],
  }),
  ev({
    id: "algorithm-winter",
    title: "Algorithm winter",
    when: "creator",
    weight: 1,
    story: "The feed cools. Ad income from the channel falls by about 70% for a year.",
    choices: [
      choice("wait", "Keep posting", "A thin year.", [
        { op: "mod", key: "winter", years: 1 },
      ]),
      choice("brand", "Chase a small brand post", "You might replace a slice of the loss. Reputation is the price of a clumsy one.", [
        { op: "mod", key: "winter", years: 1 },
        { op: "cash", min: 0, max: 25000 },
        { op: "stat", stat: "reputation", delta: -2 },
      ]),
    ],
  }),
  ev({
    id: "commission-snap",
    title: "Platform commission snap-back",
    when: "food-app",
    weight: 1,
    story: "A delivery app's commission is back near 30% plus VAT on the fee. A stall that lives on app orders feels it.",
    choices: [
      choice("absorb", "Absorb it", "About 15% off the stall or cafe year, as a stand-in for losing a slice of app orders.", [
        { op: "mod", key: "commission", years: 1 },
      ]),
      choice("counter", "Push the counter trade", "You spend more time. The app takes less of you.", [
        { op: "mod", key: "commission", years: 1 },
        { op: "stat", stat: "happiness", delta: -2 },
        { op: "stat", stat: "health", delta: -2 },
      ]),
    ],
  }),
  ev({
    id: "condo-oversupply",
    title: "Condo oversupply",
    when: "owns-condo",
    weight: 1,
    story: "Asking prices freeze for three years and vacancy rises. A gross yield that looked fine loses the empty month.",
    choices: [
      choice("hold", "Hold the room", "Price drift pauses for three years. Vacancy is higher.", [
        { op: "mod", key: "condoFreeze", years: 3 },
      ]),
      choice("cut-rent", "Cut the rent and keep a tenant", "Income falls a little. Vacancy hurts less.", [
        { op: "mod", key: "condoFreeze", years: 3 },
        { op: "rent-cut" },
      ]),
    ],
  }),
  ev({
    id: "new-rail",
    title: "New rail line",
    when: "always",
    weight: 1,
    story: "A fictional station opens. Rents in its story rise 10–20%. A room you bought last year reprices on the chart. This is a story station, not a real project.",
    choices: [
      choice("watch", "Watch the chart", "Bangkok condo prices and rents get a small lift.", [
        { op: "rail" },
      ]),
      choice("skeptical", "Assume the leaflet is early", "You do nothing. The chart still moves for everyone.", [
        { op: "rail" },
      ]),
    ],
  }),
  ev({
    id: "pandemic-shock",
    title: "A pandemic-style shock",
    when: "always",
    weight: 1,
    once: true,
    story: "Tourism, cabin crew, guides, and cafes crash for two years. Delivery and online shops spike, then settle. Health takes a season of care.",
    choices: [
      choice("careful", "Cut spending and wait", "Two hard years for tourism work. Gig delivery and online shops see a spike.", [
        { op: "mod", key: "pandemic", years: 2 },
        { op: "stat", stat: "happiness", delta: -4 },
        { op: "stat", stat: "health", delta: -3 },
      ]),
      choice("spend", "Keep the same lifestyle", "The shock still hits income. The wallet empties faster.", [
        { op: "mod", key: "pandemic", years: 2 },
        { op: "comfort-lock" },
        { op: "stat", stat: "happiness", delta: -2 },
      ]),
    ],
  }),
  ev({
    id: "crypto-winter",
    title: "Crypto winter",
    when: "holds-crypto",
    weight: 1,
    story: "The coin index falls about 60%. The tax exemption may already have expired — the invest screen prints the year it ends.",
    choices: [
      choice("hold", "Hold", "The index drops. You do not lock in a sale.", [
        { op: "crypto-drop" },
      ]),
      choice("sell", "Sell", "You leave at the fallen price. Tax follows the year's rule.", [
        { op: "crypto-drop" },
        { op: "crypto-sell" },
      ]),
    ],
  }),
  ev({
    id: "esg-law",
    title: "Law change on Thai ESG",
    when: "esg-era",
    weight: 2,
    once: true,
    story: "From 2027 the deduction cap steps down to 100,000. Units you already locked stay locked. New top-ups have less room.",
    choices: [
      choice("read", "Read the new cap", "The ledger uses 100,000 from 2027 whether or not you open this card. The card is the explanation.", [
        { op: "stat", stat: "happiness", delta: 0 },
      ]),
      choice("note", "Note it and carry on", "The cap change is already in the ledger.", []),
    ],
  }),
  ...[
    {
      id: "scam-pitch",
      title: "A pitch that is too smooth",
      story: "A friend of a friend shows you a chat group: 3% a month, guaranteed, paid on the first. The screenshots of payouts look real. They want an answer tonight.",
      tell: "Three percent a month is over 40% a year. A government bond pays about 2% a year.",
      weight: 1,
    },
    {
      id: "scam-trading-app",
      title: "The trading app",
      story: "An advert shows a smiling investor and a trading app that is not on any Thai licensed list. Your balance in the app grows fast. Withdrawing needs a ‘tax fee’ first.",
      tell: "A real broker is on the SEC list, and nobody charges a fee to release your own money.",
      weight: 0.6,
    },
    {
      id: "scam-romance",
      title: "A sweet stranger",
      story: "Weeks of kind messages from someone you have never met in person. Now there is an emergency: a parcel stuck at customs, and only a transfer can free it.",
      tell: "Someone you have never met asking for money is the whole warning.",
      weight: 0.5,
    },
    {
      id: "scam-celebrity-coin",
      title: "A celebrity coin",
      story: "A clip shows a famous face praising a new coin that ‘can only go up’. The coin trades on an exchange you cannot find in the licence list.",
      tell: "A famous face in an advert can be faked, and ‘can only go up’ is never true of any price.",
      weight: 0.5,
    },
    {
      id: "scam-job-fee",
      title: "A job that wants a fee",
      story: "An overseas job offer pays three times your salary. First you pay for a visa, then a training kit, then a ‘deposit’.",
      tell: "A real employer pays you. A job that charges you first is selling you nothing.",
      weight: 0.5,
    },
  ].map((row) => ev({
    id: row.id,
    title: row.title,
    when: "always",
    weight: row.weight,
    scam: true,
    story: row.story,
    debrief: [row.tell].concat(SCAM_DEBRIEF),
    choices: [
      choice("decline", "Decline", "You keep the money. A pushy pitch can still sour a day.", [
        { op: "stat", stat: "happiness", delta: -1 },
      ]),
      choice("small", "Send 20,000", "You lose most or all of what you send. Then you get the debrief.", [
        { op: "scam", amount: 20000 },
        { op: "debrief" },
      ]),
      choice("recruit", "Send 50,000 and tell the family", "A larger loss. Reputation falls because other people were pulled in. Bonds fall with it.", [
        { op: "scam", amount: 50000 },
        { op: "stat", stat: "reputation", delta: -12 },
        { op: "stat", stat: "bonds", delta: -6 },
        { op: "flag", key: "recruitedScam", value: true },
        { op: "debrief" },
      ]),
    ],
  })),
];

export function eventById(id) {
  for (let i = 0; i < EVENTS.length; i += 1) {
    if (EVENTS[i].id === id) return EVENTS[i];
  }
  return null;
}
