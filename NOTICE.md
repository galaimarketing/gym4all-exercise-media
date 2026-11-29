# Gym4all exercise stills

**720×720** WebP of openGym / Gym Visual catalogue stills for https://gym4all.vercel.app.

Pipeline (LocalSR / [HerRei/local-upscale](https://github.com/HerRei/local-upscale)):

1. Source: openGym catalogue stills at 180×180
2. Upscale with **ESRGAN 4× HFA2k** (LocalSR Illustration Best, CC BY 4.0, Philip Hofmann)
3. WebP q≈88

No generative rewrite beyond HFA2k’s line-art reconstruction. Clips remain upstream 180 MP4s.

**CDN:** the full pack in this repo exceeds jsDelivr’s ~50 MB GitHub limit. Hosted Gym4all loads stills from shard repos `galaimarketing/gym4all-stills-s0` (0000–2499), `s1` (2500–4999), and `s2` (5000+). See `README.md`.

See `RESEARCH.md` and `batch-localsr-hfa2k.mjs`.
