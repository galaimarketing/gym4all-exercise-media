# gym4all-exercise-media

Sharper **still** images for Gym4all hosted (Hobby-safe).

**720×720** WebP via LocalSR **ESRGAN HFA2k ×4** from the original Gym Visual 180×180 drawings.

## CDN layout (jsDelivr)

The full `still/` tree here is ~112 MB. jsDelivr’s GitHub soft limit is ~50 MB: individual hot files usually work, but a cold miss that falls back to the whole package can **403**. Production therefore serves stills from three shard repos, each under ~50 MB:

| Shard | IDs | Package | Size (approx.) |
|------|-----|---------|----------------|
| s0 | 0000–2499 | [galaimarketing/gym4all-stills-s0](https://github.com/galaimarketing/gym4all-stills-s0) | ~41 MB |
| s1 | 2500–4999 | [galaimarketing/gym4all-stills-s1](https://github.com/galaimarketing/gym4all-stills-s1) | ~41 MB |
| s2 | 5000+ | [galaimarketing/gym4all-stills-s2](https://github.com/galaimarketing/gym4all-stills-s2) | ~30 MB |

URL pattern (hosted `VITE_IMG_BASE`):

```text
https://cdn.jsdelivr.net/gh/galaimarketing/gym4all-stills-s{shard}@main/still/<id>.webp
```

Examples:

```text
https://cdn.jsdelivr.net/gh/galaimarketing/gym4all-stills-s0@main/still/0001.webp
https://cdn.jsdelivr.net/gh/galaimarketing/gym4all-stills-s1@main/still/3721.webp
https://cdn.jsdelivr.net/gh/galaimarketing/gym4all-stills-s2@main/still/6234.webp
```

This repo remains the **source of truth** (full pack + upscale scripts). After regenerating `still/`, re-copy into the three shard repos and push.

See `NOTICE.md`, `RESEARCH.md`, and `batch-localsr-hfa2k.mjs`.
