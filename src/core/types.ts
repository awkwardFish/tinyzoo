export const ANIMALS = [
  'elephant',
  'penguin',
  'lion',
  'monkey',
  'giraffe',
  'panda',
  'hippo',
  'turtle',
] as const

export type AnimalId = (typeof ANIMALS)[number]

export function isAnimalId(value: string): value is AnimalId {
  return (ANIMALS as readonly string[]).includes(value)
}
