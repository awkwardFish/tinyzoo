# Credits

## Character art

The eight animal characters are cutouts of the approved 1024×1024 clay masters. Source plates live in `art/masters/`. `scripts/cutout.py` removes the cream backdrop, trims each character, and writes transparent WebP files under `src/assets/characters/`.

The zoo, savanna, and jungle backdrops are the approved painted scenes, stored as WebP under `src/assets/backgrounds/`.

## Font

Fredoka by Milena Brandão, used via the `@fontsource/fredoka` package.

- License: SIL Open Font License 1.1
- Source: https://fonts.google.com/specimen/Fredoka

## Sound and music

All sound effects and the background tune are original and synthesized in the browser with the Web Audio API. No third-party audio files are shipped.

## Voice

Spoken lines are played with the device Web Speech API (English). The words live in `src/audio/lines.ts`. If a device has no speech voice, the game still shows the hand pointer and animations.

## Code

tinyZoo application code in this repository is original.
