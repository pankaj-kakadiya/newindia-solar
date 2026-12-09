// Light-bill → rooftop solar size, cost and subsidy estimate for Gujarat homes.
// Assumptions are shown to the visitor on the calculator page; final figures come from the survey and DISCOM.

import {calcSuryaGharSubsidy, SURYA_GHAR_RULES, type HouseholdCategory, type SubsidyBreakdown} from './surya-ghar-campaign'

export const CALC_DEFAULTS = {
  /** Average ₹ per unit used to turn a bill into units and units into savings (Gujarat residential, approx.). */
  ratePerUnit: 6,
  /** Units generated per kW per day in Saurashtra (2.18 kW ≈ 9 units/day). */
  unitsPerKwPerDay: 4.1,
  minKw: 1,
  maxKw: 10,
} as const

export type CalcInput = {
  mode: 'bill' | 'units'
  /** Monthly bill in ₹ (mode = bill) or monthly units (mode = units). */
  value: number
  category: HouseholdCategory
  ratePerUnit?: number
  unitsPerKwPerDay?: number
}

export type CalcOption = SubsidyBreakdown & {
  monthlyUnits: number
  monthlySaving: number
  yearlySaving: number
  paybackMonths: number | null
  coverPercent: number
}

export type CalcResult = {
  monthlyUnits: number
  neededKw: number
  /** Best-fit size for the consumption (rounded to 0.5 kW, min 1, max 10). */
  recommended: CalcOption
  /** 2.18 kW with the Gujarat top-up — shown when it is not already the recommendation. */
  stateOffer: CalcOption | null
}

const round = (n: number) => Math.round(n)

export function monthlyGeneration(kw: number, unitsPerKwPerDay: number = CALC_DEFAULTS.unitsPerKwPerDay) {
  return kw * unitsPerKwPerDay * 30
}

function option(kw: number, category: HouseholdCategory, monthlyUnits: number, rate: number, yieldPerKw: number): CalcOption {
  const s = calcSuryaGharSubsidy(kw, category)
  const gen = monthlyGeneration(kw, yieldPerKw)
  const usedUnits = Math.min(gen, monthlyUnits || gen)
  const monthlySaving = round(usedUnits * rate)
  return {
    ...s,
    monthlyUnits: round(gen),
    monthlySaving,
    yearlySaving: monthlySaving * 12,
    paybackMonths: monthlySaving > 0 ? Math.max(1, Math.ceil(s.householdPays / monthlySaving)) : null,
    coverPercent: monthlyUnits > 0 ? Math.min(100, round((gen / monthlyUnits) * 100)) : 100,
  }
}

export function calculateSolar(input: CalcInput): CalcResult | null {
  const rate = input.ratePerUnit && input.ratePerUnit > 0 ? input.ratePerUnit : CALC_DEFAULTS.ratePerUnit
  const yieldPerKw = input.unitsPerKwPerDay && input.unitsPerKwPerDay > 0 ? input.unitsPerKwPerDay : CALC_DEFAULTS.unitsPerKwPerDay
  const value = Number(input.value)
  if (!Number.isFinite(value) || value <= 0) return null
  const monthlyUnits = round(input.mode === 'bill' ? value / rate : value)
  if (monthlyUnits <= 0) return null
  const neededKw = monthlyUnits / monthlyGeneration(1, yieldPerKw)
  const stateKw = SURYA_GHAR_RULES.stateLimitKw
  let kw = Math.ceil(neededKw * 2) / 2
  kw = Math.min(CALC_DEFAULTS.maxKw, Math.max(CALC_DEFAULTS.minKw, kw))
  // Homes that need up to ~2.18 kW get the 2.18 kW Abhiyan system (household pays only 10%).
  if (neededKw <= stateKw + 0.15) kw = stateKw
  const recommended = option(kw, input.category, monthlyUnits, rate, yieldPerKw)
  const stateOffer = kw === stateKw ? null : option(stateKw, input.category, monthlyUnits, rate, yieldPerKw)
  return {monthlyUnits, neededKw: Math.round(neededKw * 100) / 100, recommended, stateOffer}
}
