/**
 * Spoken lines. Nothing in the play UI depends on a child being able to read;
 * these are said aloud and mirrored only for screen readers.
 */
export const LINES = {
  welcome: 'Welcome to tiny zoo! Tap the big green button.',
  hub: 'Tap an animal to play.',
  sleep: 'Shh. This friend is sleeping.',
  elephantIntro: 'Look carefully!',
  elephantHint: 'Tap a card.',
  elephantClear: 'You found them!',
  elephantWin: 'Hooray! The elephant is so happy. Here is a sticker.',
  monkeyIntro: 'Pop the balloons! Tap them.',
  monkeyHint: 'Tap a balloon.',
  monkeyWin: 'Hooray! The monkey loved that. Here is a sticker.',
  monkeyRetry: "Let's try again!",
  hippoIntro: 'Help Hippo! Slide the toys out!',
  hippoHint: 'Each toy to its door!',
  hippoClear: 'All out! The tray is empty!',
  hippoWin: 'Hooray! Hippo has all her toys. Here is a rubber duck!',
  // Penguin ski has no voice at all (Erez, playtest 1): these three exist only because every game
  // module names its lines. play.ts never speaks them for penguin.
  penguinIntro: "Whee! Let's go skiing!",
  penguinHint: 'Whee!',
  penguinWin: 'Hooray! The penguin made it across. Here is a sticker.',
} as const

export type LineId = keyof typeof LINES
