import { Play } from "lucide-react";
import { useState } from "react";

/**
 * Click-to-load YouTube facade: a static i.ytimg.com thumbnail until the user clicks,
 * so the heavy player never touches LCP / PageSpeed.
 */
export default function YouTubeFacade({ videoId, title, preview = false }: { videoId: string; title: string; preview?: boolean }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative rounded-2xl border border-white/10 bg-black p-1.5 shadow-[0_0_60px_-10px_rgba(255,0,51,.45)]">
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-950">
        {playing && !preview ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full"
            aria-label={`Play video: ${title}`}
            disabled={preview}
          >
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt={title}
              loading="lazy"
              decoding="async"
              width={480}
              height={360}
              className="h-full w-full object-cover opacity-80 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-100"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-[#FF0033] text-white shadow-[0_10px_40px_-5px_rgba(255,0,51,.8)] transition group-hover:scale-110 group-active:scale-95">
              <Play className="ml-1 h-7 w-7" fill="currentColor" />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
