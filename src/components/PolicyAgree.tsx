/** Required checkbox in the checkout modals: agree to the Listing Moderation Policy. */
export default function PolicyAgree({
  checked,
  onChange,
  invalid = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  invalid?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-[13px] leading-snug text-slate-300 transition ${
        invalid ? "border-red-400/70 bg-red-500/10" : "border-white/10 bg-black/30 hover:border-white/20"
      }`}
    >
      <input
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={invalid}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-400"
      />
      <span>
        I agree to the{" "}
        <a href="/moderation" target="_blank" rel="noopener" className="font-semibold text-emerald-300 underline hover:text-emerald-200">
          Listing Moderation Policy
        </a>{" "}
        and confirm my submission contains no prohibited content.
      </span>
    </label>
  );
}
