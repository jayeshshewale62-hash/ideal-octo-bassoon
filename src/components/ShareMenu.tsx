import { Check, Link2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { copyText, nativeShare, NETWORK_LABEL, networkUrl, trackShare, type ShareNetwork } from "@/lib/share";

const NETWORKS: ShareNetwork[] = ["x", "whatsapp", "telegram", "facebook", "reddit"];

/**
 * A share button: the native share sheet on phones, otherwise a small menu of networks plus
 * "Copy link". `contentType` labels the GA4 `share` event (clock, rally, savior, flex).
 */
export default function ShareMenu({
  text,
  url,
  title,
  contentType,
  itemId,
  className,
  children,
  align = "center",
  full = false,
}: {
  text: string;
  url: string;
  title?: string;
  contentType: string;
  itemId?: string;
  className: string;
  children: ReactNode;
  align?: "center" | "start";
  /** Stretch to the container's width. */
  full?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function onClick() {
    if (await nativeShare({ title, text, url })) {
      trackShare("native", contentType, itemId);
      return;
    }
    setOpen((o) => !o);
  }

  async function copy() {
    if (await copyText(`${text} ${url}`)) {
      trackShare("copy", contentType, itemId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <div ref={wrap} className={full ? "relative flex w-full" : "relative inline-flex"}>
      <button type="button" onClick={onClick} aria-expanded={open} aria-controls={open ? menuId : undefined} className={className}>
        {children}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className={`absolute top-full z-40 mt-2 w-56 rounded-2xl border border-white/15 bg-[#0b0f19]/95 p-1.5 shadow-2xl backdrop-blur ${
            align === "center" ? "left-1/2 -translate-x-1/2" : "left-0"
          }`}
        >
          {NETWORKS.map((n) => (
            <a
              key={n}
              role="menuitem"
              href={networkUrl(n, text, url)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackShare(n, contentType, itemId);
                setOpen(false);
              }}
              className="flex h-10 items-center rounded-xl px-3 text-sm font-semibold text-slate-200 transition hover:bg-white/[0.08] hover:text-white"
            >
              Share on {NETWORK_LABEL[n]}
            </a>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={copy}
            className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-emerald-300 transition hover:bg-white/[0.08]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>
      )}
    </div>
  );
}
