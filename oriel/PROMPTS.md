# Oriel: image prompts

Make one image per scene, save it in `oriel/img/` with the file name shown, and the site uses it automatically. You don't need to change any code.

**Tips**
- Use a wide format: **16:9** (Midjourney: `--ar 16:9`; other tools have a "landscape" or "widescreen" option). Aim for at least 2400 px wide.
- Keep the same style across all five scenes. In Midjourney, add `--sref` with the image from scene 1 to the later prompts so they match. In other tools, upload scene 1 as a "style reference."
- Image tools often get lettering wrong. If "ORIEL" comes out misspelled, make the image without text and ask me to add the name on top, or fix it in Canva or Photoshop.
- Save as `.jpg` at around 80% quality so the site loads fast (under 600 KB each if you can).

Style line to end every prompt with:
> golden hour, warm amber light, cinematic, photorealistic architectural photography, shot on Hasselblad, high detail, luxurious, calm, no people in focus

---

### 1 · Arrival → `img/scene-1.jpg`
Aerial drone view at golden hour of a modern tropical coastal city like Lagos (Victoria Island), a lagoon and the Atlantic in the distance, palm-lined boulevards, glass towers. In the centre, an elegant mid-rise building with warm stone and bronze fins, its terraces draped in greenery, the word "ORIEL" in slim gold letters near the top, its lobby glowing amber. *(+ style line)*

### 2 · The Maison → `img/scene-2.jpg`
Street-level view of the same building's entrance: a tall façade of warm travertine and fluted bronze, the word "ORIEL" in large, slim, gold serif capitals across the front, floor-to-ceiling glass showing a glowing amber perfume boutique inside, palms and soft shadows across the stone. *(+ style line)*

### 3 · The Atelier → `img/scene-3.jpg`
Inside the perfume house: a perfumer's atelier with a curved wooden "perfume organ" holding hundreds of small amber glass vials, brass details, walnut shelves, warm pools of lamplight, raw ingredients in bowls (vanilla pods, oud wood, dried rose petals), soft depth of field. *(+ style line)*

### 4 · The Collection → `img/scene-4.jpg`
A dark, warm studio still life: on the right half of the frame, four luxury square glass perfume bottles with heavy gold caps, filled with amber, pale sea-blue, deep burgundy and honey-gold liquid, on a travertine plinth, dramatic side light, soft reflections. Leave the left half calm and dark for text. *(+ style line)*

> Once this photo is in, the drawn bottle on this scene hides automatically.

### 5 · Visit → `img/scene-5.jpg`
The same building entrance at blue hour/night: the gold "ORIEL" lettering softly lit, the boutique glowing warm through the glass, palm silhouettes, a quiet wet street reflecting the lights. Leave the lower centre calm for text. *(+ style line, swap "golden hour" for "blue hour")*

---

## Optional: real camera motion (video)

To get the "website or reality?" effect from the TikTok, turn each image into a short slow clip in **Runway**, **Kling** or **Sora** (image-to-video, 5–8 s, prompt: *"very slow cinematic push-in, subtle movement of palms and light, no cuts"*). Export as `.mp4` (1080p, under 8 MB), save as `img/scene-1.mp4` etc., and set `video: "img/scene-1.mp4"` for that chapter at the top of the script in `index.html`. The photo is still used while the video loads.

An ambient sound loop (soft city, fountain, music) can go in `img/ambience.mp3`. Set `BRAND.sound` to that path and a "Sound off / on" button appears.
