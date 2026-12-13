export const depreciationMethods = [
  { value: 'Straight-Line', label: 'straightLine' },
  { value: 'Declining Balance', label: 'decliningBalance' },
  { value: 'Accelerated', label: 'accelerated' },
  { value: 'Units of Production', label: 'unitsOfProduction' },
] as const

export const defaultDepreciationMethod = depreciationMethods[0].value

export function isDepreciationMethod(value: unknown): value is (typeof depreciationMethods)[number]['value'] {
  return depreciationMethods.some((method) => method.value === value)
}
