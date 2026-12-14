/**
 * Shared by the on-page FAQ accordion and the FAQPage JSON-LD (lib/schema.ts), so the two always match.
 * Keep each answer a direct, factual 35–50 word paragraph that a search snippet can quote whole.
 */
export const FAQ: { q: string; a: string }[] = [
  {
    q: "What is dontletitdie.online?",
    a: "dontletitdie.online is a real-time 60-minute countdown shared by the whole internet. Everyone on earth sees the same clock, and creators pay to reset it and take the homepage spotlight. If it ever reaches 00:00, the season ends, the last savior becomes its Final Savior, and a new season begins.",
  },
  {
    q: "How does the 60-minute rule work?",
    a: "The clock never shows more than 60:00. Any creator can pay $2 to reset it to a full 60:00. If nobody saves it in time, it reaches 00:00 and the season ends. The next season opens 30 minutes later, frozen at 60:00 until its first save.",
  },
  {
    q: "What do I get for a $2 save?",
    a: "A $2 save resets the clock to 60:00 and puts your name, @handle, message, profile link and optional video in the homepage spotlight until someone else saves. You also get a permanent profile page at dontletitdie.online/savior/your-id to link from your bio.",
  },
  {
    q: "What is the $10 Mega Savior?",
    a: "Mega Savior is the same reset to 60:00 and the same homepage spotlight, plus a gold crown, an animated gold frame around your spotlight card and a gold entry in the live battle log, so your listing stands out until the next save.",
  },
  {
    q: "What does a $1 sabotage do?",
    a: "A $1 sabotage takes 5:00 off the global clock and shakes every screen. A 10-second panic floor means it can never push the clock below 00:10. Each person can sabotage once every 3 minutes, checked before checkout, so you are never charged for a blocked sabotage.",
  },
  {
    q: "Can saving the clock send organic traffic to my channel?",
    a: "Yes. While you hold the spotlight, every visitor sees your card with a Visit Creator button linking to your YouTube, Twitch, TikTok, Instagram or X profile, and every click is counted live. Your savior profile page is indexed by search engines and works as a link for your bio.",
  },
  {
    q: "Is payment secure and are taxes handled?",
    a: "Payments are processed by Dodo Payments as Merchant of Record, with global cards, Apple Pay and Google Pay, and international VAT and sales tax handled for you. The clock only changes after a cryptographically verified payment confirmation reaches our server.",
  },
  {
    q: "What happens if the clock hits 00:00?",
    a: "The season is over. The clock freezes at 00:00.0 and the creator in the spotlight becomes that season's Final Savior, kept forever in the Past Seasons record. After a 30-minute break the next season opens at 60:00, and the first $2 save starts it.",
  },
];
