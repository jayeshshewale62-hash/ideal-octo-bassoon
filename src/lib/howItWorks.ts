// Copy for the "How it works" section (homepage) and the pricing table (homepage + /rules).
// Written to be quoted as-is by search snippets and AI answers: keep it factual and in line with
// /rules, the FAQ (lib/faq.ts) and the prices in lib/schema.ts.

export const WHAT_IS =
  "dontletitdie.online is a live 60-minute countdown shared by the whole internet. Creators pay $2 to reset it to 60:00 and take the homepage spotlight with their YouTube, Instagram, X, TikTok or Twitch link, or $10 as a gold Mega Savior. Anyone can pay $1 to shave 5 minutes off. At 00:00, the season ends.";

export const STEPS: { action: string; text: string }[] = [
  {
    action: "Watch the live clock",
    text: "Every visitor worldwide sees the same synced 60-minute countdown ticking toward 00:00.",
  },
  {
    action: "Save for $2 or $10",
    text: "Any creator can reset the timer to 60:00 and take over the homepage spotlight with their channel link, message and optional video.",
  },
  {
    action: "Sabotage for $1",
    text: "Anyone can shave 5 minutes off the timer, but a 10-second panic floor means it never drops below 00:10.",
  },
  {
    action: "Lock the season at zero",
    text: "If the clock reaches 00:00, the season freezes and its Final Savior is kept forever in the record. A new season opens 30 minutes later.",
  },
];

export const PRICING: { action: string; price: string; effect: string }[] = [
  {
    action: "Standard Save",
    price: "$2.00",
    effect: "Resets the clock to 60:00. Your name, link, message and optional video take the homepage spotlight until the next save.",
  },
  {
    action: "Mega Savior",
    price: "$10.00",
    effect: "The same reset to 60:00 and spotlight, plus a gold crown, a gold spotlight frame and a gold battle-log entry.",
  },
  {
    action: "Sabotage",
    price: "$1.00",
    effect: "Takes 5:00 off the clock, never below 00:10. No spotlight. Each person can sabotage once every 3 minutes.",
  },
];
