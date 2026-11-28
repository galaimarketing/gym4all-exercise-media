# Fixing Gym Visual illustration stills with code

## Why they look blurry

Catalogue stills are **~180×180** WebP with compression sitting on hard ink edges.
List thumbs (~52 CSS px) and detail cards stretch those pixels on retina, so edges look soft.

No free algorithm invents true anatomical detail that was never in the file.

## Code options we evaluated

| Approach | Tooling | Result on these assets |
|---|---|---|
| Generative AI upscale (Real-ESRGAN / waifu2x) | ncnn-vulkan | Sharper but **rewrites** muscle grain / rack lines — rejected |
| Photo swap (free-exercise-db) | name match | Real photos look muddy at thumb size — rejected |
| **Vectorize** then rasterize | **vtracer** CLI / potrace | Infinitely crisp edges, but **posterizes** shading — different look |
| Unsharp after Lanczos | ImageMagick / sharp | Research on line art: **worsens** uneven stroke weight |
| **Bilateral denoise → Lanczos enlarge** | OpenCV | Keeps the same drawing; reduces block noise; denser for retina |

## What we ship

`bilateralFilter` (mild) → `INTER_LANCZOS4` to **512²** → WebP q=90.

No generative AI, no photo swaps, no unsharp.

## True HD path

License higher-res Gym Visual (or store animation packs). That is the only way to get native sharp detail without changing the art.
