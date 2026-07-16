export const CITY_NAMES = [
  'Manila',
  'Quezon City',
  'Makati',
  'Cebu City',
  'Davao City',
  'Zamboanga City',
  'Cagayan de Oro',
  'Iloilo City',
  'Baguio',
  'Antipolo',
  'General Santos',
  'Bacolod',
] as const

export type CityName = (typeof CITY_NAMES)[number]
