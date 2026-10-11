# TEDxAmman 2025 ambient footage

Web derivatives of the five user-supplied DJI recordings. Originals stay untouched outside the deployed asset bundle.

| Asset | Source recording | Treatment | Web size |
| --- | --- | --- | --- |
| venue-desktop.mp4 | DJI_20251004205803_0168_D.MP4 | 1920×1080, 25 fps, full 28.68 s | 10.51 MB |
| venue-mobile.mp4 | Same venue recording | Centre portrait crop, 720×1280, 25 fps | 3.92 MB |
| autostrad.mp4 | DJI_20251004233336_0321_D.MP4 | 1280×720, 25 fps, full 42.02 s clip | 10.72 MB |
| lights-and-ideas.mp4 | DJI_20251004235022_0350_D.MP4 | 1280×720, 25 fps, full clip | 6.61 MB |
| speakers-desktop.mp4 | DJI_20251004212211_0196_D.MP4 | 1920×1080, 25 fps, full 36 s | 11.25 MB |
| speakers-mobile.mp4 | Same speaker recording | Centre portrait crop, 720×1280, 25 fps, full 36 s | 3.99 MB |
| violin.mp4 | DJI_20251004222826_0241_D.MP4 | First 4 seconds removed, 1280×720, 25 fps | 6.35 MB |

All files use H.264 High / yuv420p, 2-second keyframe intervals, and MP4 faststart (moov before mdat). Only the main video stream is retained: no audio, DJI telemetry or thumbnail streams. Mild contrast and saturation adjustment: `eq=contrast=1.1:saturation=1.08:brightness=-0.01`.

Encoding: ffmpeg libx264, preset slow, CRF 24 (mobile 25), maximum bitrate 4 Mbps for desktop venue / 2 Mbps for other clips, buffer twice the maximum bitrate. Poster WebPs use the first encoded frame, converted with Sharp at quality 85.

`AmbientVideo` attaches the selected source only when its frame intersects the viewport, pauses offscreen and in hidden tabs, and uses posters for reduced motion, data saving and autoplay restrictions. The mobile venue source switches at 767 px. Autostrad, violin and lights-and-ideas assets are shared between the archive and Media pages so the browser can reuse cached files.

Vite emits hashed assets into dist/assets; the existing Netlify immutable asset-cache rule applies. No function proxies or original 4K camera files are required for playback. Nothing is deployed by this change.

The Speakers opening uses `contrast=1.12:saturation=1.06:brightness=-0.01`, with the same H.264/faststart settings and desktop/mobile bitrate ceilings as the venue. It is captioned as footage from the 2025 stage; the proposed 2027 speaker profiles remain below the opening film.

## Community and gala films

Six supplied ALSHAIKH clips were visually reviewed. They show gala conversations and traditional hospitality, guest arrivals, applause, a community group moment and welcoming drummers. These are ground-level films, not drone footage. All are retained at full duration, encoded at 1280×720 / 25 fps, H.264 yuv420p, CRF 24 with a 1.8 Mbps maximum rate, two-second keyframes and faststart. Audio, data streams and metadata are removed. JPEG posters are taken from the encoded footage. The community group clip has a modest contrast/saturation adjustment.

| Web asset | Original | Size |
|---|---|---|
| afters-conversations.mp4 | ALSHAIKH0784.MP4 | 0.70 MB |
| afters-hospitality.mp4 | ALSHAIKH0715S03 copy.MP4 | 1.98 MB |
| gathering-arrivals.mp4 | ALSHAIKH0711.MP4 | 2.43 MB |
| audience-applause.mp4 | ALSHAIKH0180S03.MP4 | 1.58 MB |
| community-moments.mp4 | ALSHAIKH0040.MP4 | 2.78 MB |
| welcome-rhythms.mp4 | ALSHAIKH0036S03.MP4 | 2.33 MB |

Home, Media and the 2025 archive share these exact assets. Home displays a scroll-snap carousel; offscreen films pause and are not fetched until visible. A pause control is provided for each collection; reduced-motion and data-saving settings show posters instead.
