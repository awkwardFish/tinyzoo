/**
 * Spoken lines. Nothing in the play UI depends on a child being able to read;
 * these are said aloud and mirrored only for screen readers.
 */
export const LINES = {
  welcome: 'Welcome to tiny zoo! Tap the big green button.',
  hub: 'Tap an animal to play.',
  sleep: 'Shh. This friend is sleeping.',
  elephantIntro: 'Find the pictures that match. Tap a card.',
  elephantHint: 'Tap a card.',
  elephantClear: 'You found them!',
  elephantWin: 'Hooray! The elephant is so happy. Here is a sticker.',
  monkeyIntro: 'Pop the balloons! Tap them.',
  monkeyHint: 'Tap a balloon.',
  monkeyWin: 'Hooray! The monkey loved that. Here is a sticker.',
} as const

export type LineId = keyof typeof LINES
