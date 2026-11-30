# Art requests

## Layered parts and Rive animations (art/v1)

The parts and Rive animations for all 8 animals under `art/v1/` are APPROVED by Erez and ready for integration. Each animal has its own state machine. Triggers: `tap`, `happy`, `greet`. The monkey state machine also has a bool input `holdBalloon`.

Nothing here is wired into the game yet. Each animal is `art/v1/animals/<animal>/` (`parts/*.png`, `parts.json`, `assembled.png`) and `art/v1/rive/<animal>/` (`.riv`, spec, README, sample MP4s, contact sheet). Shared Rive tools are in `art/v1/rive/_kit/`. Scenes are `art/v1/scenes/<scene>/`. Contact sheets are `art/v1/sheets/`. Part lists and layout rules are in `art/v1/MANIFEST.md`.
