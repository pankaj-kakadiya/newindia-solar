// Fixed lists for the Saurashtra Solar Abhiyan registration form and admin tab.
// Editable page text, phone, districts and calculator settings live in lib/abhiyan-content.ts (cms_settings 'abhiyan').

import {DEFAULT_ABHIYAN_CONTENT} from './abhiyan-content'

export const ABHIYAN_DISTRICTS = DEFAULT_ABHIYAN_CONTENT.districts

export const ROLES = [
  {key: 'sarpanch', gu: 'સરપંચ'},
  {key: 'upsarpanch', gu: 'ઉપસરપંચ'},
  {key: 'talati_member', gu: 'તલાટી / પંચાયત સભ્ય'},
  {key: 'leader', gu: 'ગામના આગેવાન'},
  {key: 'other', gu: 'અન્ય'},
] as const

export const HOMES_BANDS = ['10–25', '25–50', '50–100', '100+', 'ખબર નથી'] as const
export const BILL_BANDS = ['₹500 સુધી', '₹500–1,500', '₹1,500–3,000', '₹3,000+'] as const
