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
