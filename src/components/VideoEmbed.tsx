import { ExternalLink, Play } from "lucide-react";
import { useState } from "react";
import { parseRef, VIDEO_LABEL, VIDEO_PLATFORM, videoEmbedUrl, videoPageUrl, videoShape } from "@/lib/video";
import { PLATFORM_META, PlatformGlyph } from "./platform";

const FRAME: Record<ReturnType<typeof videoShape>, string> = {
  wide: "aspect-video w-full",
  tall: "mx-auto aspect-[9/16] w-full max-w-[340px]",
  post: "mx-auto aspect-[4/5] w-full max-w-[420px]",
};

/**
 * Click-to-load embed for a featured video from any platform. Until the visitor clicks, only a
 * static placeholder is shown (a YouTube thumbnail, or a branded card), so no third-party player
 * or tracker loads with the page.
 */
export default function VideoEmbed({ videoRef, title, preview = false }: { videoRef: string; title: string; preview?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const video = parseRef(videoRef);
  if (!video) return null;
  const platform = VIDEO_PLATFORM[video.kind];
  const meta = PLATFORM_META[platform];
  const label = VIDEO_LABEL[video.kind];
  const shape = videoShape(video.kind);

  return (
    <div
      className="relative rounded-2xl border border-white/10 bg-black p-1.5"
      style={{ boxShadow: `0 0 60px -10px ${meta.glow}` }}
    >
      <div className={`relative overflow-hidden rounded-xl bg-slate-950 ${FRAME[shape]}`}>
        {playing && !preview ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={videoEmbedUrl(video, typeof window === "undefined" ? "" : window.location.hostname)}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full"
            aria-label={`Play ${label}: ${title}`}
            disabled={preview}
          >
            {video.kind === "youtube" ? (
              <img
                src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                alt={title}
                loading="lazy"
                decoding="async"
                width={480}
                height={360}
                className="h-full w-full object-cover opacity-80 transition duration-300 group-hover:scale-[1.02] group-hover:opacity-100"
              />
            ) : (
              <span
                className="absolute inset-0"
                style={{ background: `radial-gradient(120% 90% at 50% 30%, ${meta.glow}, transparent 70%), #05070d` }}
              >
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-semibold text-white">
                  <PlatformGlyph platform={platform} className="h-3.5 w-3.5" /> {label}
                </span>
              </span>
            )}
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <span
              className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl text-white transition group-hover:scale-110 group-active:scale-95"
              style={{ background: platform === "x" ? "#1d1d1f" : meta.color, boxShadow: `0 10px 40px -5px ${meta.glow}` }}
            >
              <Play className={`ml-1 h-7 w-7 ${platform === "tiktok" ? "text-black" : ""}`} fill="currentColor" />
            </span>
            {preview && (
              <span className="absolute bottom-3 left-0 right-0 text-center text-[11px] text-slate-300">Preview · plays on the live site</span>
            )}
          </button>
        )}
      </div>
      {!preview && video.kind !== "youtube" && (
        <a
          href={videoPageUrl(video)}
          target="_blank"
          rel="noopener noreferrer ugc"
          className="mt-1.5 flex items-center justify-center gap-1 py-1 text-[11px] text-slate-400 transition hover:text-white"
        >
          Not loading? Watch on {meta.label} <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}
