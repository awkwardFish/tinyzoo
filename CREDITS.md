# Credits

## Character art

The eight animal characters were created for tinyZoo in a soft clay style matching the approved title-screen reference. Source masters live in `art/masters/`. `scripts/cutout.py` removes the cream backdrop, trims each character, and writes transparent WebP files under `src/assets/characters/`.

The attached production master PNGs were not present in this build environment, so these characters were drawn to match that approved look rather than cut from the original files. Drop replacement masters into `art/masters/` and rerun the script if the original plates become available.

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
