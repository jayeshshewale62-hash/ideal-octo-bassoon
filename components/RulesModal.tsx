"use client";
import Modal from "./Modal";

const RULES: [string, string, string][] = [
  ["⏱️", "One global clock", "Everyone on earth sees the same 60-minute countdown, synced to the server to the tenth of a second."],
  ["🛡️", "$2 — Reset to 60:00", "Resets the clock and puts your name, message, link and video in the homepage spotlight until someone else saves."],
  ["👑", "$10 — Mega Savior", "Same reset, plus a gold crown and animated gold frame. Maximum flex."],
  ["💀", "$1 — Sabotage", "Shaves 5:00 off the clock and shakes every screen. Can never push the clock below 00:10 — the panic floor."],
  ["🏆", "Hall of Fame", "The longest anyone has held the spotlight before being dethroned. Beat #1 and you're a legend."],
  ["🔒", "If it hits 00:00", "The site locks forever. The last savior is immortalized as the Final Savior. No more saves. Ever."],
];

export default function RulesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="How it works" eyebrow="The rules" accent="slate">
      <ul className="space-y-2.5">
        {RULES.map(([icon, title, body]) => (
          <li key={title} className="flex gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5">
            <span className="text-2xl leading-none">{icon}</span>
            <div>
              <div className="font-display font-bold tracking-tight text-white">{title}</div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-slate-400">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
        Payments are processed by Dodo Payments (Merchant of Record). Purchases are for a digital, ephemeral spotlight
        placement and are non-refundable once applied. Messages and links are moderated; abusive content is removed.
      </p>
    </Modal>
  );
}
