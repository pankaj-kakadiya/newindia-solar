// Saurashtra Solar Abhiyan ("ghar ghar solar") — public offer facts used on the website.
// Keep these in line with the Reel 11 / Reel 12 ad scripts and the camp-team pitch.
// Subsidy numbers come from calcSuryaGharSubsidy (lib/surya-ghar-campaign.ts).

export const ABHIYAN = {
  nameGu: 'સૌરાષ્ટ્ર સોલાર અભિયાન',
  nameEn: 'Saurashtra Solar Abhiyan',
  taglineGu: 'ઘર ઘર સોલાર',
  phoneDisplay: '99099 77507',
  phoneTel: '+919909977507',
  whatsapp: '919909977507',
  email: 'support@newindiasolar.com',
  systemKw: 2.18,
  panels: '4 × 545 Wp DCR',
  panelBrands: 'Adani / Waaree / Veda / Asot',
  campsUntilGu: '15 ફેબ્રુઆરી',
} as const

// Saurashtra districts first, then nearby districts the team also covers.
export const ABHIYAN_DISTRICTS = [
  {en: 'Rajkot', gu: 'રાજકોટ'},
  {en: 'Jamnagar', gu: 'જામનગર'},
  {en: 'Junagadh', gu: 'જૂનાગઢ'},
  {en: 'Bhavnagar', gu: 'ભાવનગર'},
  {en: 'Amreli', gu: 'અમરેલી'},
  {en: 'Gir Somnath', gu: 'ગીર સોમનાથ'},
  {en: 'Porbandar', gu: 'પોરબંદર'},
  {en: 'Devbhumi Dwarka', gu: 'દેવભૂમિ દ્વારકા'},
  {en: 'Morbi', gu: 'મોરબી'},
  {en: 'Botad', gu: 'બોટાદ'},
  {en: 'Surendranagar', gu: 'સુરેન્દ્રનગર'},
  {en: 'Kutch', gu: 'કચ્છ'},
  {en: 'Other', gu: 'અન્ય'},
] as const

export const ROLES = [
  {key: 'sarpanch', gu: 'સરપંચ'},
  {key: 'upsarpanch', gu: 'ઉપસરપંચ'},
  {key: 'talati_member', gu: 'તલાટી / પંચાયત સભ્ય'},
  {key: 'leader', gu: 'ગામના આગેવાન'},
  {key: 'other', gu: 'અન્ય'},
] as const

export const HOMES_BANDS = ['10–25', '25–50', '50–100', '100+', 'ખબર નથી'] as const
export const BILL_BANDS = ['₹500 સુધી', '₹500–1,500', '₹1,500–3,000', '₹3,000+'] as const

export const DOCUMENTS_GU = [
  'છેલ્લું લાઇટ બિલ',
  'આધાર કાર્ડ',
  'PAN કાર્ડ',
  'કેન્સલ ચેક / પાસબુક',
  'મિલકત વેરા બિલ',
  'પાસપોર્ટ સાઇઝ ફોટો',
  'મોબાઇલ અને ઇમેઇલ',
] as const

export const INCLUDED_GU = [
  {title: '4 × 545 Wp DCR પેનલ', sub: 'Adani / Waaree / Veda / Asot – તમારી પસંદ'},
  {title: '2 kW ઓન-ગ્રિડ ઇન્વર્ટર', sub: 'Wi-Fi એપ સાથે • 10 વર્ષ ઉત્પાદક વોરંટી'},
  {title: 'HDGI સ્ટ્રક્ચર', sub: 'હોટ-ડિપ ગેલ્વેનાઇઝ્ડ, પવન સામે મજબૂત'},
  {title: 'ACDB / DCDB', sub: 'ન્યૂ ઇન્ડિયા બનાવટ'},
  {title: 'કોપર કેબલ, અર્થિંગ, લાઇટનિંગ એરેસ્ટર', sub: 'મીટર સુધી 30 મીટર કેબલ સામેલ'},
  {title: 'નેટ મીટર + પોર્ટલ અરજી', sub: '5 વર્ષ ફ્રી સર્વિસ • દર 6 મહિને ચેક-અપ'},
] as const

export const STEPS_GU = [
  {title: 'ઓનલાઇન રજીસ્ટર', body: 'આ પેજ પર ગામ અથવા તમારા ઘરની વિગત ભરો – ફક્ત 1 મિનિટ.'},
  {title: 'ટીમનો ફોન', body: 'અમારી ટીમ ફોન કરીને કેમ્પની તારીખ અને જગ્યા નક્કી કરશે.'},
  {title: 'ગામમાં કેમ્પ', body: 'કેમ્પમાં જ PM સૂર્ય ઘર અરજી – કાગળિયાંમાં પણ મદદ.'},
  {title: '2–3 દિવસમાં ફિટિંગ', body: 'વીજ કંપનીની મંજૂરી અને ધાબું તૈયાર હોય પછી સોલાર ફિટ.'},
] as const

export const FAQ_GU = [
  {q: 'કેમ્પ માટે કોઈ ફી છે?', a: 'ના, કેમ્પ અને રજીસ્ટ્રેશન મફત છે. પાત્ર પરિવારે સોલાર માટે ફક્ત ₹10,810 (SC/ST ₹5,405) એક જ વાર ભરવાના.'},
  {q: 'વ્યક્તિગત રજીસ્ટ્રેશન અને ગામના કેમ્પમાં શું ફરક છે?', a: 'ગામનો કેમ્પ સરપંચ / આગેવાન આખા ગામ માટે નોંધાવે છે અને કેમ્પ ગામમાં જ લાગે છે. વ્યક્તિગત રજીસ્ટ્રેશન ફક્ત તમારા ઘર માટે છે – અમારી ટીમ સીધો તમારો સંપર્ક કરશે.'},
  {q: 'મીટર બાપુજીના નામે છે અથવા કાગળિયાં અધૂરાં છે તો?', a: 'ચિંતા ના કરો. કેમ્પમાં આવા કેસ ભેગા કરીને વીજ કચેરી અને બેંક સાથે સુધારા કરાવવામાં મદદ કરીએ છીએ.'},
  {q: 'વધારાનો કોઈ ચાર્જ લાગે?', a: 'ભાવપત્રક મુજબનું બધું કિંમતમાં સામેલ છે. ફક્ત જરૂર પડે તો – મીટર સુધી 30 મીટરથી વધુ કેબલ, ઊંચું સ્ટ્રક્ચર કે ધાબાનું રિપેર – તેનો ચાર્જ લેખિતમાં નક્કી કરીને જ.'},
  {q: 'સબસિડી ક્યારે આવે અને ચેક ક્યારે જમા થાય?', a: 'કમિશનિંગ પછી સબસિડી સીધી તમારા બેંક ખાતામાં આવે છે. તમને જાણ કર્યા પછી જ ન્યૂ ઇન્ડિયા ચેક જમા કરે છે.'},
  {q: 'વીજ કંપની મંજૂરી ના આપે તો?', a: 'વીજ કંપની ટેકનિકલ મંજૂરી ના આપે તો ₹10,810 પૂરા પરત.'},
] as const

export function whatsappHref(text: string) {
  return `https://wa.me/${ABHIYAN.whatsapp}?text=${encodeURIComponent(text)}`
}
