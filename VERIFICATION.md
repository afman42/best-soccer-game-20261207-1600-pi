# Hand-in verification

Verified game source: commit `2ece556` (Lantern League).

## Dossier

Re-ran the requested command with Node v24.22.1:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It exited successfully and wrote `out/dossier.json` with no refusals.

- Schema: `makefun/dossier/v1`; cover index: 0; images: 4.
- Dossier size: 1,098,362 bytes; source text is complete, without truncation.
- SHA-256: `a041887f4c8e50464e96cb8bee95eea7ba0228bf02e7d76ea48989161d4bc276`.
- Bytes match `buildDossier('out', caps)` and a separate rebuild from the source repository using the runner's exact caps.
- Copied `game/` and `screenshots/` files match their sources byte-for-byte; embedded dossier images match the shipped screenshots.
- Vendored builder SHA-256 remains `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`.

## Real screenshot renders

Re-rendered every query in `shots.json` using the installed Chromium binary, directly from `game/index.html` through `file://`, at 1280×800 with device scale 1. Captures used `--headless --screenshot`, `--virtual-time-budget=1500`, `--disable-gpu`, `--disable-background-networking`, `--hide-scrollbars`, and `--no-proxy-server`.

Applied the original permitted PNG compression: Pillow MEDIANCUT, 128 colors, no dithering, optimized PNG. Each fresh result is byte-identical to the corresponding shipped image. All images decode correctly; raw captures contain over 10,000 distinct colors, and the action/penalty captures contain green pitch pixels rather than a blank canvas.

| Screenshot | Scene | Bytes | Fresh render comparison |
|---|---|---:|---|
| `1-start.png` | Title | 135,171 | Byte-identical |
| `2-play.png` | Mid-match action | 240,548 | Byte-identical |
| `3-end.png` | Full-time, Tide 3–2 Ember | 160,343 | Byte-identical |
| `4-penalty.png` | Penalty shootout | 239,325 | Byte-identical |

Every screenshot is 1280×800 and below the 262,144-byte cap. No game or screenshot corrections were required. Generated `out/` artifacts remain ignored; this verification record is committed with the entry. No push or makefun submit/bundle/check was performed.
