import { useState, useEffect, useMemo } from 'react'
import {
  MAX_ATTEMPTS,
  computeAccuracyByAttempts,
  getRegistro,
  getSuspects,
  optionValue,
  suggestDiscards,
  suspectValue,
  wrongFeedback,
  wrongParts
} from '../utils/flowUtils'
import { sfx } from '../utils/sfx'
import './Investigation.css'
import './Home.css'
import './InvestigationDos.css'
import './InvestigationFlow.css'

const TUTORIAL_KEY = 'nexo_tutorial_v1'

const COMMANDS = [
  { id: 'investigar', label: 'INVESTIGAR' },
  { id: 'interrogar', label: 'INTERROGAR' },
  { id: 'ficha', label: 'FICHA' },
  { id: 'mandado', label: 'MANDADO' }
]

const MARK_CYCLE = ['', 'x', '!']
const markGlyph = (m) => (m === 'x' ? '[X]' : m === '!' ? '[!]' : '[ ]')

function readTutorialDone() {
  try { return localStorage.getItem(TUTORIAL_KEY) === 'done' } catch (_) { return false }
}

function Investigation({
  crime,
  state,
  onDiscoverClue,
  onViewWitness,
  onMakeAccusation,
  onBack,
  onViewResult,
  onUpdateFicha,
  x7
}) {
  const [panel, setPanel] = useState('investigar')
  const [tutorialActive, setTutorialActive] = useState(() => !readTutorialDone())
  const [fichaSeen, setFichaSeen] = useState(false)

  // MANDADO
  const [mSuspect, setMSuspect] = useState(null)
  const [mLocation, setMLocation] = useState(null)
  const [mMethod, setMMethod] = useState(null)
  const [warrantFor, setWarrantFor] = useState(null) // suspeito com mandado emitido
  const [denied, setDenied] = useState(null) // { reasons: [] }
  const [feedback, setFeedback] = useState(null) // { text, kind }

  const suspects = useMemo(() => getSuspects(crime), [crime])
  const clues = crime.clues || []
  const witnesses = crime.witnesses || []
  const locations = (crime.locations || []).map(optionValue)
  const methods = (crime.methods || []).map(optionValue)

  const cluesRevealed = state.cluesRevealed || []
  const witnessesViewed = state.witnessesViewed || []
  const marks = state.fichaMarks || { suspects: {}, locations: {}, methods: {} }
  const registro = getRegistro(crime, state)

  const maxAttempts = (x7 && typeof window !== 'undefined' && window.innerWidth >= 768) ? 999 : MAX_ATTEMPTS
  const attempts = Math.max(0, state.attempts || 0)
  const remainingAttempts = Math.max(0, maxAttempts - attempts)
  const caseEnded = !!state.solved || !!state.failed || (remainingAttempts <= 0 && !state.solved)

  const caseNumber = crime.caseNumber || String(crime.id).slice(-4).padStart(4, '0')

  const finishTutorial = () => {
    setTutorialActive(false)
    try { localStorage.setItem(TUTORIAL_KEY, 'done') } catch (_) {}
  }

  const openPanel = (id) => {
    if (id !== panel) sfx.tab()
    setPanel(id)
    if (id === 'ficha') setFichaSeen(true)
    if (id === 'mandado' && tutorialActive) finishTutorial()
    setDenied(null)
  }

  // ---------- marcas da FICHA ----------
  const cycleMark = (group, key) => {
    if (!onUpdateFicha) return
    const current = marks[group]?.[key] || ''
    const next = MARK_CYCLE[(MARK_CYCLE.indexOf(current) + 1) % MARK_CYCLE.length]
    sfx.mark(next)
    const groupMarks = { ...(marks[group] || {}) }
    if (next === '!') {
      // só um principal por grupo
      for (const k of Object.keys(groupMarks)) if (groupMarks[k] === '!') groupMarks[k] = ''
    }
    groupMarks[key] = next
    onUpdateFicha({ fichaMarks: { ...marks, [group]: groupMarks } })
  }

  const setMark = (group, key, value) => {
    if (!onUpdateFicha) return
    onUpdateFicha({ fichaMarks: { ...marks, [group]: { ...(marks[group] || {}), [key]: value } } })
  }

  const suggestions = useMemo(() => suggestDiscards(crime, state), [crime, state])

  const dismissSuggestion = (suspect) => {
    if (!onUpdateFicha) return
    const prev = state.dismissedSuggestions || []
    if (!prev.includes(suspect)) onUpdateFicha({ dismissedSuggestions: [...prev, suspect] })
  }

  const notDiscardedSuspects = suspects.filter(s => (marks.suspects?.[suspectValue(s)] || '') !== 'x')

  // ---------- próximo passo ----------
  const nextStep = (() => {
    if (caseEnded) return state.solved ? '> Caso resolvido. Veja o RESULTADO.' : '> Caso encerrado. Veja o RESULTADO.'
    if (warrantFor) return `> Mandado emitido para ${warrantFor.split(',')[0]}. Confirme LOCAL e METODO.`
    if (cluesRevealed.length === 0 && witnessesViewed.length === 0) return '> Comece em INVESTIGAR e revele uma pista. Leia tambem o CASO.'
    if (tutorialActive && !fichaSeen) return '> Abra a FICHA para ver o que foi anotado e marcar suspeitos.'
    if (notDiscardedSuspects.length > 1) return `> ${notDiscardedSuspects.length} suspeitos ainda nao descartados. Cruze pistas e depoimentos na FICHA.`
    if (notDiscardedSuspects.length === 1) return '> Resta 1 suspeito nao descartado. Peca o MANDADO.'
    return '> Todos os suspeitos estao descartados. Revise as marcas na FICHA.'
  })()

  // ---------- MANDADO ----------
  const requestWarrant = () => {
    if (!mSuspect) {
      sfx.deny()
      setFeedback({ text: 'SELECIONE UM SUSPEITO PARA O MANDADO.', kind: 'warning' })
      return
    }
    if (caseEnded) return
    const reasons = []
    if ((marks.suspects?.[mSuspect] || '') === 'x') {
      reasons.push(`VOCE MARCOU ${mSuspect.split(',')[0].toUpperCase()} COMO DESCARTADO [X] NA FICHA.`)
    }
    if (notDiscardedSuspects.length > 1) {
      reasons.push(`EVIDENCIAS INSUFICIENTES: ${notDiscardedSuspects.length} SUSPEITOS AINDA NAO DESCARTADOS NA FICHA.`)
    }
    if (reasons.length > 0) {
      sfx.deny()
      setDenied({ reasons })
      return
    }
    sfx.stamp()
    setWarrantFor(mSuspect)
    setFeedback({ text: 'MANDADO EMITIDO.', kind: 'success' })
  }

  const confirmCapture = () => {
    if (!warrantFor || !mLocation || !mMethod) {
      sfx.deny()
      setFeedback({ text: 'SELECIONE LOCAL E METODO.', kind: 'warning' })
      return
    }
    if (remainingAttempts <= 0 || caseEnded) {
      setFeedback({ text: 'TENTATIVAS ESGOTADAS. CASO ENCERRADO.', kind: 'error' })
      return
    }
    const ok = onMakeAccusation(warrantFor, mLocation, mMethod)
    if (ok) sfx.success()
    if (!ok) {
      if (remainingAttempts - 1 <= 0) sfx.fail()
      else sfx.wrong()
      const parts = wrongParts(crime, warrantFor, mLocation, mMethod)
      const left = remainingAttempts - 1
      setFeedback({
        text: `${wrongFeedback(parts)}${left > 0 ? ` TENTATIVAS RESTANTES: ${left}.` : ' TENTATIVAS ESGOTADAS.'}`,
        kind: 'error',
        parts
      })
      if (parts.includes('SUSPEITO')) setWarrantFor(null)
    }
  }

  const accuracy = computeAccuracyByAttempts(state.solved, attempts)

  // ================= RENDER =================
  const renderCaseBrief = () => (
    <div className="flow-block">
      <div className="flow-block-title">CASO</div>
      <div className="flow-text">
        {(crime.description || []).map((line, i) => (
          <div key={i} className={line === '' ? 'flow-blank' : ''}>{line}</div>
        ))}
      </div>
    </div>
  )

  const renderInvestigar = () => (
    <>
      {renderCaseBrief()}
      <div className="flow-block">
        <div className="flow-block-title">PISTAS DA INVESTIGACAO ({cluesRevealed.length}/{clues.length})</div>
        <div className="flow-list">
          {clues.map((clue) => {
            const revealed = cluesRevealed.includes(clue.type)
            return (
              <div key={clue.type} className={`flow-clue ${revealed ? 'is-revealed' : ''}`}>
                {revealed ? (
                  <div className="flow-clue-text"><span className="flow-tag">[{clue.type}]</span> {clue.text}</div>
                ) : (
                  <button type="button" className="flow-row-btn" data-sfx="scan" onClick={() => onDiscoverClue(clue.type)}>
                    &gt; REVELAR {clue.type}.DAT
                  </button>
                )}
              </div>
            )
          })}
        </div>
        {cluesRevealed.length > 0 && (
          <div className="flow-note">Tudo o que voce revelar fica anotado na FICHA.</div>
        )}
      </div>
    </>
  )

  const renderInterrogar = () => (
    <div className="flow-block">
      <div className="flow-block-title">TESTEMUNHAS ({witnessesViewed.length}/{witnesses.length} DEPOIMENTOS)</div>
      {witnesses.length === 0 && <div className="flow-note">[ NENHUMA TESTEMUNHA NESTE CASO ]</div>}
      <div className="flow-list">
        {witnesses.map((w, i) => {
          const viewed = witnessesViewed.includes(i)
          return (
            <div key={i} className="flow-witness">
              <div className="flow-witness-name">
                TESTEMUNHA #{String(i + 1).padStart(2, '0')}: {w.name}
                {w.cargo && !String(w.name).includes(w.cargo) ? ` (${w.cargo})` : ''}
              </div>
              {viewed ? (
                <div className="flow-text">DEPOIMENTO: {w.statement}</div>
              ) : (
                <button type="button" className="flow-row-btn" data-sfx="scan" onClick={() => onViewWitness(i)}>
                  &gt; INTERROGAR
                </button>
              )}
            </div>
          )
        })}
      </div>
      <div className="flow-note">Alguns depoimentos podem ser falsos. Cruze com as pistas na FICHA.</div>
    </div>
  )

  const renderMarkRow = (group, key, label, extra) => {
    const m = marks[group]?.[key] || ''
    return (
      <div key={key} className={`flow-mark-row ${m === 'x' ? 'is-discarded' : ''} ${m === '!' ? 'is-main' : ''}`}>
        <button
          type="button"
          className="flow-mark-btn"
          onClick={() => cycleMark(group, key)}
          data-sfx="custom"
          aria-label={`Marcar ${label}`}
        >
          {markGlyph(m)}
        </button>
        <div className="flow-mark-body">
          <div className="flow-mark-label">{label}</div>
          {extra}
        </div>
      </div>
    )
  }

  const renderFicha = () => (
    <>
      <div className="flow-block">
        <div className="flow-block-title">REGISTRO ({registro.length})</div>
        {registro.length === 0 && (
          <div className="flow-note">[ NENHUM REGISTRO AINDA. USE INVESTIGAR E INTERROGAR. ]</div>
        )}
        <div className="flow-list">
          {registro.map((entry, idx) => {
            if (entry.kind === 'clue') {
              const clue = clues.find(c => c.type === entry.id)
              if (!clue) return null
              return (
                <div key={idx} className="flow-registro-item">
                  <span className="flow-tag">{String(idx + 1).padStart(2, '0')} PISTA {clue.type}:</span> {clue.text}
                </div>
              )
            }
            const w = witnesses[entry.id]
            if (!w) return null
            return (
              <div key={idx} className="flow-registro-item">
                <span className="flow-tag">{String(idx + 1).padStart(2, '0')} DEPOIMENTO {String(entry.id + 1).padStart(2, '0')} ({w.name}):</span> {w.statement}
              </div>
            )
          })}
        </div>
      </div>

      {suggestions.length > 0 && !caseEnded && (
        <div className="flow-block flow-suggest">
          <div className="flow-block-title">SUGESTOES</div>
          {suggestions.map((s) => (
            <div key={s.suspect} className="flow-suggest-item">
              <div className="flow-text">
                {s.source} cita {s.label} com um alibi. Descartar {s.label}?
              </div>
              <div className="flow-actions">
                <button type="button" className="flow-btn" data-sfx="custom" onClick={() => { sfx.mark('x'); setMark('suspects', s.suspect, 'x'); dismissSuggestion(s.suspect) }}>
                  DESCARTAR [X]
                </button>
                <button type="button" className="flow-btn secondary" onClick={() => dismissSuggestion(s.suspect)}>
                  MANTER
                </button>
              </div>
            </div>
          ))}
          <div className="flow-note">Atencao: um alibi pode ser falso.</div>
        </div>
      )}

      <div className="flow-block">
        <div className="flow-block-title">QUADRO DE SUSPEITOS · NAO DESCARTADOS: {notDiscardedSuspects.length}/{suspects.length}</div>
        {suspects.map((s) => {
          const value = suspectValue(s)
          return renderMarkRow('suspects', value, s.displayName || value, (
            <div className="flow-suspect-details">
              {s.cargo && <div>CARGO: {s.cargo}</div>}
              <div>HISTORICO: {s.criminalRecord}</div>
              {s.caracteristica && <div>CARACTERISTICA: {s.caracteristica}</div>}
              {s.comportamento && <div>COMPORTAMENTO: {s.comportamento}</div>}
              {s.veiculo && <div>VEICULO: {s.veiculo}</div>}
            </div>
          ))
        })}
      </div>

      <div className="flow-block">
        <div className="flow-block-title">LOCAL</div>
        {locations.map((l) => renderMarkRow('locations', l, l))}
      </div>

      <div className="flow-block">
        <div className="flow-block-title">METODO</div>
        {methods.map((m) => renderMarkRow('methods', m, m))}
      </div>

      <div className="flow-note">Toque na marca para alternar: [ ] possivel · [X] descartado · [!] principal</div>
    </>
  )

  const renderChoice = (label, picked, mark, onPick, key) => (
    <button
      type="button"
      key={key}
      className={`flow-choice ${picked ? 'is-picked' : ''} ${mark === 'x' ? 'is-discarded' : ''} ${mark === '!' ? 'is-main' : ''}`}
      onClick={onPick}
    >
      <span className="flow-choice-mark">{markGlyph(mark)}</span> {picked ? '[*] ' : '> '}{label}
    </button>
  )

  const renderMandado = () => {
    if (caseEnded) {
      return (
        <div className="flow-block">
          <div className="flow-block-title">CASO ENCERRADO</div>
          <div className={`flow-feedback ${state.solved ? 'success' : 'error'}`}>
            {state.solved ? 'CASO RESOLVIDO COM SUCESSO!' : 'CASO ENCERRADO. VOCE FALHOU.'}
          </div>
          <div className="flow-box">
            <div className="flow-box-title">{state.solved ? 'SUA ACUSACAO (CORRETA)' : 'SUA ULTIMA ACUSACAO'}</div>
            <div>SUSPEITO: {state.hypothesis?.suspect || 'N/A'}</div>
            <div>LOCAL: {state.hypothesis?.location || 'N/A'}</div>
            <div>METODO: {state.hypothesis?.method || 'N/A'}</div>
          </div>
          <div className="flow-text">TENTATIVAS UTILIZADAS: {Math.min(attempts, maxAttempts)}/{maxAttempts > 3 ? '∞' : maxAttempts}</div>
          <div className="flow-text">PRECISAO FINAL: {accuracy}%</div>
          <div className="flow-actions">
            <button type="button" className="flow-btn" onClick={onViewResult}>&gt; RESULTADO</button>
            <button type="button" className="flow-btn secondary" onClick={onBack}>&gt; VOLTAR AO INICIO</button>
          </div>
        </div>
      )
    }

    if (denied) {
      return (
        <div className="flow-block flow-denied accusation-feedback error">
          <div className="flow-block-title flow-denied-title">MANDADO NEGADO</div>
          {denied.reasons.map((r, i) => <div key={i} className="flow-text">- {r}</div>)}
          <div className="flow-note">Revise a FICHA ou prossiga por sua conta e risco.</div>
          <div className="flow-actions">
            <button type="button" className="flow-btn" onClick={() => { setDenied(null); openPanel('ficha') }}>&gt; REVISAR FICHA</button>
            <button
              type="button"
              className="flow-btn secondary"
              onClick={() => { sfx.stamp(); setDenied(null); setWarrantFor(mSuspect); setFeedback(null) }}
            >
              EMITIR MESMO ASSIM
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="flow-block accusation-form-dos flow-mandado">
        {!warrantFor ? (
          <>
            <div className="flow-block-title">MANDADO · ETAPA 1/2: SUSPEITO</div>
            <div className="flow-text">TENTATIVAS: {maxAttempts > 3 ? attempts : `${attempts}/${maxAttempts} (${remainingAttempts} ${remainingAttempts === 1 ? 'RESTANTE' : 'RESTANTES'})`}</div>
            <div className="flow-list">
              {suspects.map((s, i) => {
                const value = suspectValue(s)
                return renderChoice(s.displayName || value, mSuspect === value, marks.suspects?.[value] || '', () => { setMSuspect(value); setFeedback(null) }, `s-${i}`)
              })}
            </div>
            <div className="flow-note">As marcas [ ] [X] [!] vem da sua FICHA.</div>
            <div className="flow-actions">
              <button type="button" className="flow-btn" data-sfx="custom" onClick={requestWarrant}>PEDIR MANDADO</button>
            </div>
          </>
        ) : (
          <>
            <div className="flow-block-title">MANDADO EMITIDO · ETAPA 2/2: CAPTURA</div>
            <div className="flow-text">SUSPEITO: <span className="flow-bright">{warrantFor}</span></div>
            <div className="flow-subtitle">LOCAL</div>
            <div className="flow-list">
              {locations.map((l, i) => renderChoice(l, mLocation === l, marks.locations?.[l] || '', () => { setMLocation(l); setFeedback(null) }, `l-${i}`))}
            </div>
            <div className="flow-subtitle">METODO</div>
            <div className="flow-list">
              {methods.map((m, i) => renderChoice(m, mMethod === m, marks.methods?.[m] || '', () => { setMMethod(m); setFeedback(null) }, `m-${i}`))}
            </div>
            <div className="flow-actions">
              <button type="button" className="flow-btn" data-sfx="custom" onClick={confirmCapture}>CONFIRMAR CAPTURA</button>
              <button type="button" className="flow-btn secondary" onClick={() => { setWarrantFor(null); setFeedback(null) }}>TROCAR SUSPEITO</button>
            </div>
          </>
        )}
        {feedback && (
          <div className={`flow-feedback accusation-feedback ${feedback.kind}`}>{feedback.text}</div>
        )}
      </div>
    )
  }

  return (
    <div className="investigation investigation-dos investigation-full-dos-main-root flow-root">
      <div className="flow-status">
        <div className="flow-status-case">CASO #{caseNumber} · {crime.type || 'CRIME'}</div>
        <div className="flow-status-line">
          <span className="flow-stat"><span className="flow-stat-k">TENTATIVAS</span><span className="flow-stat-v">{Math.min(attempts, maxAttempts)}/{maxAttempts > 3 ? '∞' : maxAttempts}</span></span>
          <span className="flow-stat"><span className="flow-stat-k">PISTAS</span><span className="flow-stat-v">{cluesRevealed.length}/{clues.length}</span></span>
          <span className="flow-stat"><span className="flow-stat-k">DEPOIMENTOS</span><span className="flow-stat-v">{witnessesViewed.length}/{witnesses.length}</span></span>
          <span className="flow-stat"><span className="flow-stat-k">MANDADO</span><span className="flow-stat-v">{caseEnded ? (state.solved ? 'CUMPRIDO' : 'FALHOU') : warrantFor ? 'EMITIDO' : 'NAO EMITIDO'}</span></span>
        </div>
        <div className="flow-next">
          <span>{nextStep}</span>
          {tutorialActive && !caseEnded && (
            <button type="button" className="flow-skip" onClick={finishTutorial}>[PULAR TUTORIAL]</button>
          )}
        </div>
      </div>

      <div className="flow-body">
        {panel === 'investigar' && renderInvestigar()}
        {panel === 'interrogar' && renderInterrogar()}
        {panel === 'ficha' && renderFicha()}
        {panel === 'mandado' && renderMandado()}
      </div>

      <nav className="flow-cmdbar" aria-label="Comandos do caso">
        {COMMANDS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`flow-cmd ${panel === c.id ? 'is-active' : ''} ${tutorialActive && !caseEnded && ((c.id === 'investigar' && cluesRevealed.length === 0 && witnessesViewed.length === 0) || (c.id === 'ficha' && !fichaSeen && (cluesRevealed.length > 0 || witnessesViewed.length > 0))) ? 'is-hint' : ''}`}
            onClick={() => openPanel(c.id)}
            aria-current={panel === c.id ? 'page' : undefined}
          >
            {c.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export default Investigation
