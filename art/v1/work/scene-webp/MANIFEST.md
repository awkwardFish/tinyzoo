# Scene WebP drop — art request 9

Staged for the GitHub agent. **Do not push from this folder.** Target branch: `scene-webp` (new, from latest `main`). Do not merge to `main`.

## What this is

Lossy WebP copies of every layered scene layer, written next to the PNG/JPG masters at the same pixel size (alpha kept on cutouts). Masters are unchanged and are **not** in this drop.

Settings (PIL / libwebp):

- Opaque skies (`sky-portrait.webp`, `sky-landscape.webp`, from the JPEG plates): quality **90**, method 6.
- Cutouts (`far`, `mid`, `fg-left`, `fg-right`, and the monkey-finale tree parts): quality **90**, `alpha_quality` **92**, method 6, `exact=True`.

No resized / suffix variants. Far, mid and sky are already ~3× phone size (1170×2532 / 2532×1170). Some foreground plates are larger than they are drawn (e.g. hippo fg is 1834 px tall, drawn at 658 px in portrait @3×), but the full-resolution WebPs already sit under the 1 MB/scene budget, so a smaller derivative is not needed.

## Per-scene size (one sky + far + mid + both fg)

A game loads only the sky for the current orientation, so portrait and landscape are listed separately.

### Used now (games and hub)

| Scene | Portrait (PNG/JPG) | Landscape (PNG/JPG) | Portrait WebP | Landscape WebP | Ratio |
|---|---:|---:|---:|---:|---:|
| elephant | 4.71 MB | 4.72 MB | 0.51 MB | 0.51 MB | 11% |
| monkey | 4.51 MB | 4.53 MB | 0.59 MB | 0.60 MB | 13% |
| hippo | 6.81 MB | 6.82 MB | 0.89 MB | 0.90 MB | 13% |
| hub | 4.01 MB | 4.04 MB | 0.43 MB | 0.44 MB | 11% |

At Chrome Slow 4G (180 KB/s), the elephant scene alone falls from **26.8 s to 2.9 s** (0.51 MB vs 4.71 MB). Monkey 25.6 s → 3.3 s. Hippo 38.7 s → 5.1 s. Hub meadow 22.8 s → 2.5 s.

### Later animal scenes (not yet loaded by a live game)

| Scene | Portrait (PNG/JPG) | Landscape (PNG/JPG) | Portrait WebP | Landscape WebP | Ratio |
|---|---:|---:|---:|---:|---:|
| giraffe | 4.27 MB | 4.30 MB | 0.53 MB | 0.55 MB | 12% |
| lion | 3.89 MB | 3.90 MB | 0.42 MB | 0.42 MB | 11% |
| panda | 6.55 MB | 6.57 MB | 0.84 MB | 0.85 MB | 13% |
| penguin | 3.18 MB | 3.20 MB | 0.28 MB | 0.29 MB | 9% |
| turtle | 4.54 MB | 4.57 MB | 0.48 MB | 0.50 MB | 11% |

### Monkey-finale tree parts (art request 3; add only if its masters are on main)

All 7 parts: PNG **1.96 MB** → WebP **0.33 MB** (17%). These replace earlier local lossless WebPs. Add `art/v1/scenes/monkey-finale/` only if its PNG masters and `layout.json` are already on main.

## Visual QA (3× phone)

Composites were rebuilt from `layout.json` at 1170×2532 and 2532×1170, then compared PNG/JPG vs WebP. Stills live on the art machine, not in this drop:

`/workspace/tinyzoo/art/v1/work/scenes-webp/qa/`

Headline numbers (full composite, RGB):

| Scene | Orient | Mean abs | p99 | Max | Pixels >5 |
|---|---|---:|---:|---:|---:|
| elephant | portrait | 0.774 | 3 | 17 | 0.25% |
| elephant | landscape | 1.082 | 5 | 54 | 1.16% |
| monkey | portrait | 0.694 | 3 | 23 | 0.22% |
| monkey | landscape | 1.007 | 5 | 39 | 1.19% |
| hippo | portrait | 0.837 | 4 | 20 | 0.29% |
| hippo | landscape | 1.166 | 5 | 36 | 1.49% |
| hub | portrait | 0.794 | 4 | 18 | 0.47% |
| hub | landscape | 1.085 | 5 | 19 | 1.29% |

Sky gradients (stretched ×10 banding strips) show no new banding versus the JPEG plates. Leaf and reed cutouts match at 3×; ×10 difference images are faint residual noise, not a shape change. High per-layer max diffs on finale leaves were in near-transparent fringe pixels (visible-alpha max was 31–41, p99 3–11).

Key stills:

- Full 1× (of 3×) side-by-sides: `*-portrait-full-1x.jpg`, `*-landscape-full-1x.jpg`
- 3× crops (sky, horizon, mid-ground, fg-left): `*-{orient}-crops-3x.jpg` and the per-crop files
- Sky banding strips: `*-{orient}-sky-banding.jpg`
- Finale parts: `finale-crops-1to1.jpg`, `finale-*-3x.jpg`

## Files in this drop (checksums)

| Path | WxH | Source | Source bytes | WebP bytes | SHA-256 |
|---|---:|---|---:|---:|---|
| `art/v1/scenes/elephant/far.webp` | 2560×967 | PNG 1909.7 KB | 1,955,537 | 206,444 | `58adb63843f971ff6a183026fff49c58c31460786e61b678a59341d1f557b88f` |
| `art/v1/scenes/elephant/mid.webp` | 2560×517 | PNG 1488.4 KB | 1,524,141 | 144,864 | `2d4d236c567c441b5f0df2ffb12a1f16a810dedfe3c01d23b382ca983e4206a9` |
| `art/v1/scenes/elephant/fg-left.webp` | 967×975 | PNG 645.2 KB | 660,634 | 69,108 | `8ba12417f73ff55094ba8567700f794ee1b212dec7985c81bd9cbc078feef873` |
| `art/v1/scenes/elephant/fg-right.webp` | 967×975 | PNG 644.5 KB | 659,981 | 69,412 | `31c45c82c44e34437f37963b8d6a0f0dadf8b73f8025972839a7c6294a788d8b` |
| `art/v1/scenes/elephant/sky-portrait.webp` | 1440×2560 | JPG 132.6 KB | 135,779 | 41,628 | `63f1d9e3b898cc32619d6b59e040628e0eeed7b622b61c748e5ebf0644779c43` |
| `art/v1/scenes/elephant/sky-landscape.webp` | 2560×1440 | JPG 149.7 KB | 153,340 | 49,466 | `34bc0ace2c5ef4c12fdef658a2461355bfbd485e2fc3a17ca2ed37d306bd586b` |
| `art/v1/scenes/monkey/far.webp` | 2560×777 | PNG 1401.1 KB | 1,434,705 | 123,510 | `79491507c7f0e381b4362a3e5f404a31ad0d36cda1f5705f7253202b17be9403` |
| `art/v1/scenes/monkey/mid.webp` | 2560×576 | PNG 1193.9 KB | 1,222,543 | 103,876 | `43222f1005636bfd5312e20a9bfaf69373e873c95bf413a3392971ae41b3f382` |
| `art/v1/scenes/monkey/fg-left.webp` | 1228×1298 | PNG 942.8 KB | 965,401 | 170,784 | `75b58c2104298471cac1d1de1369d51cb1d6c992bdf7d2ddea1dd5a11ccde27e` |
| `art/v1/scenes/monkey/fg-right.webp` | 1228×1298 | PNG 939.7 KB | 962,297 | 170,010 | `af6d8849810babe89a54292ebaa8de8c9e146d3413843a3d8190aed11774e4d5` |
| `art/v1/scenes/monkey/sky-portrait.webp` | 1440×2560 | JPG 136.4 KB | 139,640 | 47,148 | `acf452544299f08c25e4967323dee62816d58d3ac8befb5adfca959144b07422` |
| `art/v1/scenes/monkey/sky-landscape.webp` | 2560×1440 | JPG 163.5 KB | 167,386 | 59,608 | `375ee119f4a09be804173ca72d2a35aa30d0a4ac8f485fc92280904390962ad7` |
| `art/v1/scenes/hippo/far.webp` | 2560×953 | PNG 1954.7 KB | 2,001,649 | 199,734 | `e0874917f276cad95881c9cb25206ed1ac6ebf7e3a384c088210997b62689d18` |
| `art/v1/scenes/hippo/mid.webp` | 2560×691 | PNG 1550.7 KB | 1,587,910 | 118,298 | `f6eafae7be2f2ade6e1a80cf9c792697b552b19c8978e73a363470c38017f3e4` |
| `art/v1/scenes/hippo/fg-left.webp` | 1246×1834 | PNG 1658.9 KB | 1,698,763 | 286,404 | `7a04cd97c15c269c85c18df14501d709760656e0c76ece200b7644b529697e9e` |
| `art/v1/scenes/hippo/fg-right.webp` | 1246×1834 | PNG 1663.2 KB | 1,703,078 | 283,296 | `e68a77e391d9f28529f37cbe0e1668ad4df52ea8fc54eed882fb87d60eaf0b64` |
| `art/v1/scenes/hippo/sky-portrait.webp` | 1440×2560 | JPG 144.9 KB | 148,384 | 49,074 | `3d478767811a8bcf3757610100c07b84abfa6c7ef90f18e0938441f0e3adf139` |
| `art/v1/scenes/hippo/sky-landscape.webp` | 2560×1440 | JPG 157.8 KB | 161,539 | 53,066 | `b52a18f069d64a31c3ac9dcfdc16a19f1f8e8ce8c24912ff5c799035626b0ded` |
| `art/v1/scenes/hub/far.webp` | 2560×619 | PNG 1434.0 KB | 1,468,425 | 139,354 | `87b88f98a422f101aee8e78107929717d300a14ae7f42043989a5dd3d55d26f2` |
| `art/v1/scenes/hub/mid.webp` | 2560×517 | PNG 1393.7 KB | 1,427,109 | 133,326 | `0890e72f4f76366c5a0239698892ac4520c7a5a7cba29de29aa54b73dc067a30` |
| `art/v1/scenes/hub/fg-left.webp` | 864×708 | PNG 571.8 KB | 585,547 | 67,770 | `e1cd1f570d6078058cb7062b2af4b3a4bdef5ef859115ab85dbd60f5397f064f` |
| `art/v1/scenes/hub/fg-right.webp` | 864×708 | PNG 571.5 KB | 585,190 | 67,988 | `a6d03621cb766267a99882707c9ba40be037858d7f4a912279ba5bcb6262703a` |
| `art/v1/scenes/hub/sky-portrait.webp` | 1440×2560 | JPG 135.8 KB | 139,020 | 44,238 | `7a9c5107dbbd263a60d45116e9bf920cbad48fb0dfdff61e9547047fb667f7c8` |
| `art/v1/scenes/hub/sky-landscape.webp` | 2560×1440 | JPG 163.9 KB | 167,787 | 55,900 | `6d4671c187b25322973b252f39abe71daff04a42d8e14c9cc1c671384db9b7a3` |
| `art/v1/scenes/giraffe/far.webp` | 2560×811 | PNG 1809.3 KB | 1,852,770 | 225,552 | `bb332bceac3f1f0453deb1c42d0ab0a63cbc668a3740ebf57d474f36b93b7720` |
| `art/v1/scenes/giraffe/mid.webp` | 2560×391 | PNG 1095.7 KB | 1,122,001 | 121,036 | `3bd209adf9883f25126a5c7bd0643cb26bb5e02459448efcfa6734dbc737b9bf` |
| `art/v1/scenes/giraffe/fg-left.webp` | 968×810 | PNG 664.2 KB | 680,161 | 81,880 | `780b01e04dbab50f4a2878b75de4258ff946fc275e6ac0fde8070be4d23966ee` |
| `art/v1/scenes/giraffe/fg-right.webp` | 968×810 | PNG 663.4 KB | 679,295 | 82,774 | `de1eaef10cbefb8d9ee550f167d6d02b2471f75dcf044a8376b27ab790556485` |
| `art/v1/scenes/giraffe/sky-portrait.webp` | 1440×2560 | JPG 142.6 KB | 146,025 | 48,102 | `23f2a3d6d0e5204a837a467da34f0249a91a80200f17fc952d8ae69aacfbaadf` |
| `art/v1/scenes/giraffe/sky-landscape.webp` | 2560×1440 | JPG 172.5 KB | 176,687 | 61,568 | `99a28cf11b150d2a02275eb4e001e26d8e148967b1084947e637e7eb9b349100` |
| `art/v1/scenes/lion/far.webp` | 2560×617 | PNG 1427.5 KB | 1,461,751 | 128,304 | `2c093ec35cadecc3d3a646c628290c5697fee9924ea828572da1eccb871f9b2a` |
| `art/v1/scenes/lion/mid.webp` | 2560×355 | PNG 818.5 KB | 838,177 | 73,100 | `d78171387acbdfac264934f0152e63d335fec1bc4db8d553766f68a0031a7a8d` |
| `art/v1/scenes/lion/fg-left.webp` | 1319×861 | PNG 798.0 KB | 817,146 | 93,614 | `4a75f94a410c71483ef5b4aaf1b5c09909a5b2054e828e2d24f8e8be0f4191e3` |
| `art/v1/scenes/lion/fg-right.webp` | 1319×861 | PNG 795.5 KB | 814,553 | 94,178 | `3ba7774d58d512e5cf848bfb9949890f22127d9e91fe715540bfdbece91c5225` |
| `art/v1/scenes/lion/sky-portrait.webp` | 1440×2560 | JPG 144.5 KB | 148,015 | 47,790 | `6cf5c070a5f5cba6058ac0849e8f879a80d446ade0f553ef2af7b032597d994d` |
| `art/v1/scenes/lion/sky-landscape.webp` | 2560×1440 | JPG 153.4 KB | 157,114 | 49,358 | `d9c3085073ee1ca8486475267af45791ddb3af281939d43c08547bf0e37a0eb3` |
| `art/v1/scenes/panda/far.webp` | 2560×825 | PNG 1996.8 KB | 2,044,763 | 175,672 | `f64cf2212d1397331fa4e832266087cea2f6c46f43927ab1e1fc70b555030610` |
| `art/v1/scenes/panda/mid.webp` | 2560×737 | PNG 1842.6 KB | 1,886,829 | 241,566 | `8b75c8dcf89a108030c6d6dfbae4795c5bdcc75a6cd91b89760a718d76c468e3` |
| `art/v1/scenes/panda/fg-left.webp` | 1188×1730 | PNG 1368.2 KB | 1,401,058 | 214,846 | `878df54d325fcb8f1066b7d9e7eaa541551e57e5a557476986e7274fd19b9bf2` |
| `art/v1/scenes/panda/fg-right.webp` | 1188×1730 | PNG 1369.8 KB | 1,402,665 | 208,210 | `200239e9902e89b54a090924526abc14a1be02434f920305bbdf0eb1867593b5` |
| `art/v1/scenes/panda/sky-portrait.webp` | 1440×2560 | JPG 133.0 KB | 136,148 | 44,954 | `98b3e1a2a0e7d050bb68b057910286f23cf3aac1047946eb8528c8fc0a7e4bea` |
| `art/v1/scenes/panda/sky-landscape.webp` | 2560×1440 | JPG 151.8 KB | 155,433 | 49,816 | `22701db76d786014a7756d7e6e7470a257417f5565ed4b2e00f03faf2cb0ea17` |
| `art/v1/scenes/penguin/far.webp` | 2560×609 | PNG 918.9 KB | 940,968 | 68,974 | `77d05afbd6e311351a2f8730cd0ab7dc7a358d8ffd9a4686d0851e143ec0d6ed` |
| `art/v1/scenes/penguin/mid.webp` | 2560×597 | PNG 842.6 KB | 862,831 | 55,648 | `e338d079608634a6de04e9018faf12cfa49a3be3091c6afb545c0552421bd211` |
| `art/v1/scenes/penguin/fg-left.webp` | 1150×832 | PNG 682.0 KB | 698,325 | 65,382 | `2500e436e8ab4bf324206fee0846ccfcdcacf97811286a1bfbbc53275276add1` |
| `art/v1/scenes/penguin/fg-right.webp` | 1150×832 | PNG 679.9 KB | 696,268 | 66,892 | `d69aaef81893388e5af65a0b61e80a447f8bbfb155278daae9320c09a468636a` |
| `art/v1/scenes/penguin/sky-portrait.webp` | 1440×2560 | JPG 133.4 KB | 136,585 | 41,778 | `75d9eb01be948f76878efc1ac84955aa46c8c35f86171c0438513db31a985d2a` |
| `art/v1/scenes/penguin/sky-landscape.webp` | 2560×1440 | JPG 152.5 KB | 156,151 | 47,108 | `7ead78af0390c66df6446e5ef157c5e727136d1a45655b1c622a2a0c3bae558d` |
| `art/v1/scenes/turtle/far.webp` | 2560×807 | PNG 852.0 KB | 872,397 | 71,944 | `33c80f6ac8c0f7d85764325bd37ee237a4006ca1220dfc07cddb0472796d791c` |
| `art/v1/scenes/turtle/mid.webp` | 2560×446 | PNG 785.6 KB | 804,460 | 43,702 | `1958cbc4d20a99a3ae8c1276b5e0b7926cb3d3f5d0a3083115c8cbc421bb29ec` |
| `art/v1/scenes/turtle/fg-left.webp` | 1324×1608 | PNG 1421.4 KB | 1,455,469 | 172,896 | `e4377d207d7e450ed9c87973777040e8e7ce44630b100b8a775e0bfa4b8a201e` |
| `art/v1/scenes/turtle/fg-right.webp` | 1324×1608 | PNG 1426.0 KB | 1,460,260 | 171,348 | `5a763cb552b9a75c50c79bed05927fcbe2b957a5c0f1c26e7910995023430cc8` |
| `art/v1/scenes/turtle/sky-portrait.webp` | 1440×2560 | JPG 162.4 KB | 166,254 | 47,812 | `139d8a1f605075758c8ad480b31190b93753448ca4f8a29bb5f3793d3d330c02` |
| `art/v1/scenes/turtle/sky-landscape.webp` | 2560×1440 | JPG 189.7 KB | 194,299 | 64,196 | `3b9c7232343bf8bcb2408f7bdf673883ffce22ea0fb8700dcffff44086ae0048` |
| `art/v1/scenes/monkey-finale/branch.webp` | 1600×640 | PNG 147.0 KB | 150,551 | 20,998 | `6f7af84b3df68bb67284c06b702a4833776a2ccd30d2dbc8bc43e3425a7c4cbe` |
| `art/v1/scenes/monkey-finale/leaves-cluster-a.webp` | 848×822 | PNG 683.8 KB | 700,253 | 123,444 | `744ccc1322c78306fcf96e16b2d8723a612bc162c931bb79e7f8a5828068cb6b` |
| `art/v1/scenes/monkey-finale/leaves-cluster-b.webp` | 508×493 | PNG 287.7 KB | 294,599 | 62,448 | `f5b0e311da2951b2de20811608f12a396047197eae3f69d4a811750223cef7e8` |
| `art/v1/scenes/monkey-finale/leaves-tip.webp` | 587×587 | PNG 367.1 KB | 375,952 | 77,094 | `fb22738e03dbfa4355c417610a026e6cd58f38fa53fd9a48bcaa7faa644df4fc` |
| `art/v1/scenes/monkey-finale/trunk-base.webp` | 1328×848 | PNG 175.4 KB | 179,590 | 20,382 | `b33dd753ef9319b56dea4bb4c201694224c62efb396c48068dbf6e551f2d75b1` |
| `art/v1/scenes/monkey-finale/trunk-tile.webp` | 752×1600 | PNG 247.6 KB | 253,527 | 25,010 | `f0d2c0d67bb2248fdc0568bf1bec8bde9d492d4033055e5545752a90f931272a` |
| `art/v1/scenes/monkey-finale/trunk-top.webp` | 752×880 | PNG 101.6 KB | 104,008 | 13,716 | `ff6e435cc4fe3f6362bd83510bc174a10fc883cd3d8baeb85cf8f6bdf65e9b24` |

**61 WebP files.** SHA-256 is of the staged bytes.

Encode report: `/workspace/tinyzoo/art/v1/work/scenes-webp/report/encode-report.json`.
