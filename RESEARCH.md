# Fixing Gym Visual illustration stills with code

## Why they look blurry

Catalogue stills are **~180×180** WebP with compression on hard ink edges.
List thumbs and detail cards stretch those pixels on retina, so edges look soft.

## Options evaluated

| Approach | Result |
|---|---|
| Real-ESRGAN Anime 6B (LocalSR Quick) | Cleanest lines; more “AI polish” / style rewrite — previously rejected |
| **ESRGAN HFA2k (LocalSR Best)** | Sharp line art, flat fills kept — **shipped** |
| Dual-pass HFA2k → Real-ESRGAN ×2 → 1440 | Crisp on huge screens; ~660 MB pack / multi-hour — deferred |
| Bilateral + Lanczos 512 | Faithful but soft vs HFA2k |
| Vectorize (vtracer) | Crisp but posterizes shading |
| AscendAPI / ExerciseDB paid HD | Separate licensed media |

## What we ship

LocalSR CLI (`localsr process`) with **`esrgan_hfa2k_x4`** → **720²** WebP q≈88.

Tooling: https://github.com/HerRei/local-upscale  
Model: [4xHFA2k](https://github.com/Phhofm/models/releases/tag/4xHFA2k) (CC BY 4.0)

Batch: `node batch-localsr-hfa2k.mjs`
