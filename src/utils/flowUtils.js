/**
 * Utilitários do fluxo de investigação (FICHA, MANDADO, precisão).
 * Compatível com o estado salvo antigo (crime_${id}) e com os dados de caso existentes.
 */

export const MAX_ATTEMPTS = 3

const norm = (s) => (s ?? '').toString().trim().replace(/\s+/g, ' ')

export const suspectValue = (s) => (typeof s === 'object' ? (s.name ?? s.displayName ?? '') : String(s))
export const optionValue = (v) => (typeof v === 'string' ? v : (v?.type ?? v?.name ?? v?.value ?? ''))

export function getSuspects(crime) {
  if (!crime) return []
  return crime.suspectsWithRecords || (crime.suspects || []).map(s =>
    typeof s === 'object' ? s : { name: s, criminalRecord: 'Sem antecedentes' }
  )
}

/** Remove acentos e caixa para comparação de nomes. */
export function foldText(s) {
  return (s ?? '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const ALIBI_WORDS = /\b(em casa|confirmad[oa]s?|alibi|nao saiu|nao estava n[oa]|assist\w* tv)\b/

/**
 * Sugere (nunca aplica) descartar um suspeito quando um texto revelado cita o nome dele
 * junto de palavras de álibi. Retorna [{ suspect, source, text }].
 */
export function suggestDiscards(crime, state) {
  if (!crime) return []
  const suspects = getSuspects(crime)
  const marks = state?.fichaMarks?.suspects || {}
  const dismissed = state?.dismissedSuggestions || []
  const texts = []
  for (const t of state?.cluesRevealed || []) {
    const clue = (crime.clues || []).find(c => c.type === t)
    if (clue) texts.push({ source: `PISTA ${clue.type}`, text: clue.text || '', isAlibi: clue.type === 'ALIBI' })
  }
  for (const i of state?.witnessesViewed || []) {
    const w = (crime.witnesses || [])[i]
    if (w) texts.push({ source: `DEPOIMENTO ${String(i + 1).padStart(2, '0')}`, text: w.statement || '', isAlibi: false })
  }

  const out = []
  for (const s of suspects) {
    const value = suspectValue(s)
    if (marks[value] === 'x') continue
    if (dismissed.includes(value)) continue
    const display = foldText(s.displayName || value.split(',')[0])
    const first = display.split(' ')[0]
    const full = foldText(value)
    for (const t of texts) {
      const f = foldText(t.text)
      const mentions =
        (full && new RegExp(`\\b${escapeRe(full)}\\b`).test(f)) ||
        (display && new RegExp(`\\b${escapeRe(display)}\\b`).test(f)) ||
        (first && first.length >= 3 && new RegExp(`\\b${escapeRe(first)}\\b`).test(f))
      if (!mentions) continue
      if (!(t.isAlibi || ALIBI_WORDS.test(f))) continue
      out.push({ suspect: value, label: s.displayName || value, source: t.source, text: t.text })
      break
    }
  }
  return out
}

/** Reconstrói o registro cronológico para estados salvos antes do novo fluxo. */
export function getRegistro(crime, state) {
  if (Array.isArray(state?.registro) && state.registro.length > 0) return state.registro
  const legacy = []
  for (const t of state?.cluesRevealed || []) legacy.push({ kind: 'clue', id: t })
  for (const i of state?.witnessesViewed || []) legacy.push({ kind: 'witness', id: i })
  return legacy
}

/** Precisão baseada apenas em tentativas erradas (abrir pistas/testemunhas não penaliza). */
export function computeAccuracyByAttempts(solved, attempts) {
  if (!solved) return 0
  const wrong = Math.max(0, (attempts || 1) - 1)
  return Math.max(0, Math.round(100 - wrong * (100 / MAX_ATTEMPTS)))
}

/** Quais partes da acusação não conferem. */
export function wrongParts(crime, suspect, location, method) {
  const sol = crime?.solution || {}
  const parts = []
  if (norm(suspect) !== norm(sol.suspect)) parts.push('SUSPEITO')
  if (norm(location) !== norm(sol.location)) parts.push('LOCAL')
  if (norm(method) !== norm(sol.method)) parts.push('METODO')
  return parts
}

export function wrongFeedback(parts) {
  if (parts.length === 0) return 'MANDADO CUMPRIDO. CASO RESOLVIDO!'
  if (parts.length === 1) return `${parts[0]} NAO CONFERE COM AS EVIDENCIAS.`
  if (parts.length === 2) return `${parts[0]} E ${parts[1]} NAO CONFEREM COM AS EVIDENCIAS.`
  return 'SUSPEITO, LOCAL E METODO NAO CONFEREM. REVISE A FICHA.'
}
