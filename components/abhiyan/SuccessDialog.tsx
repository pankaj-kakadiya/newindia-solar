'use client'

import {useEffect, useRef, useState} from 'react'
import {CheckCircle2, Gift, MessageCircle, Phone, Share2, X} from 'lucide-react'
import {abhiyanFiller, telHref, type AbhiyanContent} from '../../lib/abhiyan-content'
import type {Registered} from './RegistrationForm'
import s from './abhiyan.module.css'

const SITE = 'https://newindiasolar.com'

/** Shown after a registration: confirmation, reference number, what happens next, and sharing with the village. */
export default function SuccessDialog({result, content, whatsappToTeam, onClose}: {result: Registered; content: AbhiyanContent; whatsappToTeam: string; onClose: () => void}) {
  const box = useRef<HTMLDivElement>(null)
  const [shared, setShared] = useState(false)
  const f = abhiyanFiller(content)
  const link = `${SITE}/camp?utm_source=share&utm_medium=whatsapp&utm_campaign=registration_share`
  const shareText = f(`☀️ ${content.hero.eyebrow}\nમેં હમણાં જ ${result.village ? result.village + ' ' : ''}માટે મફત સોલાર કેમ્પનું રજીસ્ટ્રેશન કર્યું.\n${'{benchmark}'} નું 2.18 kW સોલાર – પાત્ર પરિવારે ભરવાના ફક્ત {pay} (SC/ST {pay_sc}).\nગામમાં 50 કનેક્શન થાય તો 50 સ્ટ્રીટલાઇટ મફત!\nતમે પણ 1 મિનિટમાં રજીસ્ટર કરો 👇\n${link}\n📞 {phone}`)

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => {if (e.key === 'Escape') onClose()}
    window.addEventListener('keydown', onKey)
    return () => {document.body.style.overflow = prev; window.removeEventListener('keydown', onKey)}
  }, [onClose])

  async function nativeShare() {
    try {
      if (navigator.share) {await navigator.share({title: content.hero.eyebrow, text: shareText}); setShared(true); return}
    } catch {/* closed by the person */}
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener')
    setShared(true)
  }

  return (
    <div className={s.modalBackdrop} role="presentation" onClick={onClose}>
      <div className={s.modal} role="dialog" aria-modal="true" aria-labelledby="reg-done-title" tabIndex={-1} ref={box} onClick={e => e.stopPropagation()}>
        <button type="button" className={s.modalClose} aria-label="બંધ કરો" onClick={onClose}><X size={20} /></button>
        <div className={s.modalIcon}><CheckCircle2 size={56} aria-hidden="true" /></div>
        {result.saved ? (
          <>
            <h3 id="reg-done-title">{content.form.successTitle}</h3>
            <p className={s.modalLead}>{result.name ? `${result.name}, ` : ''}{result.type === 'village' ? content.form.successVillage : content.form.successHome}</p>
            {result.ref && <p className={s.modalRef}>રજીસ્ટ્રેશન નંબર <b>{result.ref}</b><small>ફોન આવે ત્યારે આ નંબર કહેજો</small></p>}
          </>
        ) : (
          <>
            <h3 id="reg-done-title">છેલ્લું પગલું!</h3>
            <p className={s.modalLead}>નીચેના લીલા બટનથી તમારી વિગત WhatsApp પર મોકલો. અમારી ટીમ તમને જલ્દી ફોન કરશે.</p>
            <a className={s.btnWa} href={whatsappToTeam} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp પર વિગત મોકલો</a>
          </>
        )}

        <ol className={s.modalSteps}>
          <li><b>1</b> અમારી ટીમ ફોન કરશે</li>
          <li><b>2</b> {result.type === 'village' ? 'ગામમાં કેમ્પની તારીખ નક્કી થશે' : 'કેમ્પ / અરજીની વિગત મળશે'}</li>
          <li><b>3</b> કેમ્પમાં જ PM સૂર્ય ઘર અરજી</li>
        </ol>

        <div className={s.modalShare}>
          <p><Gift size={18} aria-hidden="true" /> ગામમાં 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત. પડોશીઓ અને ગામના ગ્રુપમાં શેર કરો!</p>
          <a className={s.btnWa} href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" onClick={() => setShared(true)}>
            <MessageCircle size={18} aria-hidden="true" /> WhatsApp ગ્રુપમાં શેર કરો
          </a>
          <button type="button" className={s.btnGhost} onClick={nativeShare}><Share2 size={17} aria-hidden="true" /> બીજી રીતે શેર કરો</button>
          {shared && <small className={s.modalThanks}>આભાર! 🙏</small>}
        </div>

        <div className={s.modalFoot}>
          {result.saved && <a href={whatsappToTeam} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} aria-hidden="true" /> અમને WhatsApp કરો</a>}
          <a href={telHref(content.phone)}><Phone size={16} aria-hidden="true" /> {content.phone}</a>
          <button type="button" onClick={onClose}>બંધ કરો</button>
        </div>
      </div>
    </div>
  )
}
