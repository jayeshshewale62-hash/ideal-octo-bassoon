---
title: "How to Add the Live Clock to OBS or Streamlabs as a Browser Source"
seoTitle: "Add a Website to OBS as a Browser Source: Live Clock Guide"
description: "Step-by-step: put the internet's 60-minute clock on stream in OBS Studio or Streamlabs with a browser source, plus the best size, cropping, sound and refresh settings."
published: 2026-12-25T04:00:00Z
keyword: "add website to obs browser source"
tags: ["Streaming", "OBS", "Guide"]
thumbTitle: "Put the clock on your stream"
thumbIcon: "🎛️"
thumbAccent: "sky"
thumbAlt: "A streaming control panel next to a 60:00 clock with the headline: Put the clock on your stream"
takeaways:
  - "To show dontletitdie.online on stream, add a Browser source in OBS Studio or Streamlabs with the URL https://dontletitdie.online/ at 1920 × 1080."
  - "The page re-syncs with the server every 3 seconds, and every 1.5 seconds in the last 20 seconds, so the clock on stream matches everyone else's."
  - "The site's sound starts muted on every load; turn it on with the source's Interact window and tick \"Control audio via OBS\"."
  - "Pay for saves or sabotages from your normal browser or phone; the result appears in the OBS source within seconds."
faq:
  - q: "How do I add a website to OBS?"
    a: "In OBS Studio, click the + under Sources, choose Browser, name the source and paste the page's address into the URL field. Set the width and height (1920 × 1080 works well for dontletitdie.online), click OK, then resize or crop the source in your scene."
  - q: "Does the clock in OBS stay in sync with the real one?"
    a: "Yes. The page checks the server every 3 seconds, and every 1.5 seconds when 20 seconds or less are left, so the clock on your stream shows the same time as everyone else's. Saves, sabotages and the spotlight update on their own."
  - q: "How do I get the site's sound into my stream?"
    a: "Tick “Control audio via OBS” in the browser source settings so the sound shows up in your audio mixer. The site's sound starts muted on every load, so right-click the source, choose Interact and click the sound button in the header to turn it on."
  - q: "Can I save or sabotage the clock from inside OBS?"
    a: "It's better not to. Use your normal browser or phone for checkout, where your payment details and wallet are. The browser source is for showing the clock; whatever you do in your normal browser appears on stream within a few seconds."
  - q: "Does this work in Streamlabs Desktop too?"
    a: "Yes. In Streamlabs Desktop, click + in the Sources panel, choose Browser Source, paste the address, set the size and add it to your scene. The settings are almost the same as in OBS Studio, including width, height, custom CSS and refreshing the source."
---

**To add the live clock to your stream, create a Browser source in OBS Studio (or a Browser Source in Streamlabs), paste `https://dontletitdie.online/` as the URL, set the size to 1920 × 1080, and crop it to the part you want.** The page keeps itself in sync with the server, so your viewers see the same countdown as everyone else on the internet.

This guide covers the exact steps, the settings that matter, and a few layout ideas. If you want ideas for what to do once the clock is on screen, see [7 stream ideas built around a live countdown](/blog/countdown-stream-ideas).

## What you need

- **OBS Studio** or **Streamlabs Desktop** (both have a built-in browser source).
- The address of the live clock: `https://dontletitdie.online/`.
- Nothing else: no plugin, no account and no API key. The clock is a public web page.

## Step by step in OBS Studio

1. **Open the scene** where you want the clock.
2. **Add a source.** Click the **+** under the Sources panel and choose **Browser**.
3. **Name it**, for example "Live clock", and click OK.
4. **Paste the URL:** `https://dontletitdie.online/`
5. **Set the size.** Width `1920`, height `1080`. The page is responsive, so a wide size gives you the desktop layout with the clock, the buttons, the reaction dock and the Saviors vs. Saboteurs bar all in the first screen.
6. **Audio (optional).** Tick **Control audio via OBS** if you want the site's sound effects in your mixer.
7. Click **OK**. The page loads in your scene.
8. **Resize and crop.** Drag the corners to scale it. Hold **Alt** (Option on a Mac) while dragging an edge to crop, or use **Edit Transform** for exact numbers.

## Step by step in Streamlabs Desktop

1. In the **Sources** panel, click **+**.
2. Choose **Browser Source** and give it a name.
3. Paste `https://dontletitdie.online/` as the URL.
4. Set the width to `1920` and the height to `1080`.
5. Click **Done**, then resize and crop it in the editor the same way as in OBS.

## Recommended settings

| Setting | Recommended value | Why |
| --- | --- | --- |
| URL | `https://dontletitdie.online/` | The live homepage with the clock and spotlight |
| Width × height | 1920 × 1080 | Desktop layout, whole arena in view |
| Control audio via OBS | On, if you want sound | Puts the site's sound in your mixer |
| Shutdown source when not visible | Off | Keeps the page loaded and synced when you switch scenes |
| Refresh browser when scene becomes active | Optional | A fresh load is handy if the source sat hidden for hours |
| Page permissions | Default | The clock needs no special permissions |

The clock itself never drifts: the page checks the server every 3 seconds, and every 1.5 seconds once 20 seconds or less are left, so the time, the spotlight and the battle log update on their own.

## Turning the sound on

The site's sound starts **muted** every time the page loads, so it never blasts out unexpectedly. To turn it on inside OBS:

1. Right-click the browser source and choose **Interact**.
2. In the window that opens, click the **sound button** in the site's header.
3. Close the Interact window.

Because the page starts muted on every load, you'll need to do this again after the source refreshes. If you'd rather keep your stream quiet, leave it off; the shake on every sabotage is visible anyway.

## Layout ideas

### Full-screen "clock cam"

Use the whole 1920 × 1080 page as its own scene and put your face cam in a corner. Good for a dedicated "Chat vs. the World" segment.

### Clock as an overlay

Crop to just the countdown and the buttons and place it over your gameplay. The big digits are readable even when scaled down to a third of the screen.

### Clock plus battle log

Scroll the Interact window down to the live battle log, crop to the log, and show it in a side panel so viewers can see every save and sabotage as it happens. Note that if the source refreshes, it reloads at the top of the page.

## Saving or sabotaging while you're live

You can, but do it from your **normal browser or your phone**, not from inside OBS. Checkout uses your saved cards, Apple Pay or Google Pay, which live in your regular browser. Whatever you do there shows up in the OBS source within a few seconds, because both are reading the same clock.

When you save, your card takes the homepage spotlight, so it appears in your own browser source too: a nice moment on stream. Everything a save includes is in [how to save the clock](/blog/how-to-save-the-clock), and the sabotage rules are in [sabotage explained](/blog/sabotage-explained).

## Sharing the clock with chat

Give chat the link so they can watch on their own devices and join in. The **Share Live Clock** button next to the clock opens your share sheet on a phone, or copies a link with the current time on a desktop, ready to paste into chat or Discord.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| The source is blank | Check the URL starts with `https://`, then right-click the source and choose **Refresh**. |
| The layout looks squashed | Set the width and height in the source properties instead of stretching the source in the scene. |
| No sound | Tick **Control audio via OBS**, check the mixer, and turn the site's sound on with **Interact**. |
| The clock looks frozen at 60:00 | A new season waits at 60:00 until its first save. Check the live site: if it shows the same, nothing's wrong. |
| The page looks out of date after hours hidden | Turn off **Shutdown source when not visible**, or refresh the source. |

That's it: one browser source, one URL, and the whole internet's clock is on your stream. [Open the live clock](/) to see where it's at right now, or read [the rules](/rules) before you go live.
