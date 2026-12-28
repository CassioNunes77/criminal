// Efeitos sonoros retrô (DOS / estilo Omni) sintetizados com Web Audio API.
// Sem arquivos externos. Um único AudioContext compartilhado (iOS/Capacitor
// limita contextos) que só é ativado após a primeira interação do usuário.

const LS_SOUND = 'nexo_sound' // '1' | '0'  (padrão: ligado)
const LS_HUM = 'nexo_crt_hum' // '1' | '0'  (padrão: desligado)

let ctx = null
let master = null
let humNodes = null
let unlocked = false
const listeners = new Set()

const readFlag = (key, def) => {
  try {
    const v = localStorage.getItem(key)
    return v === null ? def : v === '1'
  } catch {
    return def
  }
}
const writeFlag = (key, val) => {
  try { localStorage.setItem(key, val ? '1' : '0') } catch { /* ignore */ }
}

let soundOn = typeof window !== 'undefined' ? readFlag(LS_SOUND, true) : true
let humOn = typeof window !== 'undefined' ? readFlag(LS_HUM, false) : false

export function getAudioContext() {
  if (ctx) return ctx
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  try {
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.9
    master.connect(ctx.destination)
  } catch {
    ctx = null
  }
  return ctx
}

/** Destino comum dos sons (respeita o volume mestre). */
export function getOutput() {
  getAudioContext()
  return master
}

export const isSoundEnabled = () => soundOn
export const isHumEnabled = () => humOn

const notify = () => listeners.forEach((fn) => { try { fn({ sound: soundOn, hum: humOn }) } catch { /* ignore */ } })
export function onSoundSettingsChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function ready() {
  if (!soundOn) return null
  const c = getAudioContext()
  if (!c) return null
  if (c.state === 'suspended') {
    // só toca se já houve interação; caso contrário o navegador bloqueia
    if (!unlocked) return null
    c.resume().catch(() => {})
  }
  return c
}

/** Bipe simples com envelope curto. */
function tone({ freq = 880, to = null, type = 'square', dur = 0.05, vol = 0.03, delay = 0, attack = 0.002 }) {
  const c = ready()
  if (!c) return
  const t0 = c.currentTime + delay
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(master)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

/** Ruído curto filtrado (clique mecânico de tecla/relé). */
function noise({ dur = 0.03, vol = 0.04, freq = 2500, q = 0.8, delay = 0 }) {
  const c = ready()
  if (!c) return
  const t0 = c.currentTime + delay
  const len = Math.max(1, Math.floor(c.sampleRate * dur))
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(f)
  f.connect(g)
  g.connect(master)
  src.start(t0)
  src.stop(t0 + dur + 0.01)
}

let lastMove = 0
let lastSelect = 0
let lastHover = 0

export const sfx = {
  /** Mover seleção na lista (bipe curto e agudo). */
  move() {
    const now = performance.now()
    if (now - lastMove < 45 || now - lastSelect < 120) return
    lastMove = now
    tone({ freq: 1320, type: 'square', dur: 0.025, vol: 0.012 })
  },
  /** Confirmar / abrir item (clique + bipe duplo). */
  select() {
    sfx.press()
  },
  /** Pressionar botão: clique mecânico de tecla DOS + chirp curto. */
  press() {
    const now = performance.now()
    if (now - lastSelect < 45) return
    lastSelect = now
    noise({ dur: 0.018, vol: 0.07, freq: 3800, q: 1.2 })
    noise({ dur: 0.03, vol: 0.035, freq: 900, q: 0.7, delay: 0.012 })
    tone({ freq: 1800, to: 2400, type: 'square', dur: 0.035, vol: 0.016, delay: 0.004 })
  },
  /** Troca de aba/tela: tick + varredura curta de terminal. */
  tab() {
    noise({ dur: 0.015, vol: 0.04, freq: 2600 })
    tone({ freq: 520, to: 1400, type: 'square', dur: 0.07, vol: 0.018, delay: 0.01 })
    tone({ freq: 1400, type: 'triangle', dur: 0.04, vol: 0.012, delay: 0.075 })
  },
  /** Revelar pista / interrogar: rajada curta de teletipo / decodificação. */
  scan() {
    const steps = [1240, 1560, 980, 1860, 1320, 2100]
    steps.forEach((f, i) => {
      tone({ freq: f, type: 'square', dur: 0.028, vol: 0.014, delay: i * 0.032 })
      noise({ dur: 0.012, vol: 0.025, freq: 3000 + i * 300, delay: i * 0.032 })
    })
    tone({ freq: 2400, type: 'triangle', dur: 0.06, vol: 0.014, delay: steps.length * 0.032 })
  },
  /** Alternar marca da FICHA. next: '' neutro, 'x' descartado, '!' principal. */
  mark(next) {
    if (next === 'x') {
      noise({ dur: 0.03, vol: 0.06, freq: 700, q: 0.8 })
      tone({ freq: 320, to: 220, type: 'square', dur: 0.06, vol: 0.02 })
    } else if (next === '!') {
      noise({ dur: 0.012, vol: 0.03, freq: 4200 })
      tone({ freq: 1760, type: 'triangle', dur: 0.09, vol: 0.026 })
      tone({ freq: 2637, type: 'sine', dur: 0.07, vol: 0.014, delay: 0.02 })
    } else {
      noise({ dur: 0.02, vol: 0.045, freq: 2200 })
      tone({ freq: 880, type: 'square', dur: 0.035, vol: 0.016 })
    }
  },
  /** Mandado emitido: carimbo / confirmação. */
  stamp() {
    noise({ dur: 0.06, vol: 0.09, freq: 420, q: 0.6 })
    tone({ freq: 140, to: 70, type: 'sine', dur: 0.12, vol: 0.06 })
    tone({ freq: 660, type: 'square', dur: 0.05, vol: 0.018, delay: 0.09 })
    tone({ freq: 990, type: 'square', dur: 0.08, vol: 0.018, delay: 0.14 })
  },
  /** Acusação errada (ainda há tentativas): dois bipes graves. */
  wrong() {
    tone({ freq: 220, type: 'square', dur: 0.09, vol: 0.026 })
    tone({ freq: 175, type: 'square', dur: 0.12, vol: 0.026, delay: 0.11 })
  },
  /** Caso falhou: tom escuro descendente. */
  fail() {
    tone({ freq: 392, to: 98, type: 'sawtooth', dur: 0.7, vol: 0.03, attack: 0.01 })
    tone({ freq: 196, to: 62, type: 'square', dur: 0.75, vol: 0.018, attack: 0.01, delay: 0.05 })
    noise({ dur: 0.25, vol: 0.03, freq: 300, q: 0.5, delay: 0.5 })
  },
  /** Hover/foco no desktop: tique muito suave. */
  hover() {
    const now = performance.now()
    if (now - lastHover < 70) return
    lastHover = now
    tone({ freq: 2100, type: 'sine', dur: 0.018, vol: 0.006 })
  },
  /** Abrir diálogo (arpejo ascendente). */
  open() {
    tone({ freq: 440, type: 'triangle', dur: 0.06, vol: 0.03 })
    tone({ freq: 660, type: 'triangle', dur: 0.06, vol: 0.03, delay: 0.05 })
    tone({ freq: 880, type: 'triangle', dur: 0.09, vol: 0.028, delay: 0.1 })
  },
  /** Fechar diálogo (descendente curto). */
  close() {
    tone({ freq: 700, to: 300, type: 'triangle', dur: 0.09, vol: 0.026 })
  },
  /** Acesso negado / erro (zumbido grave). */
  deny() {
    tone({ freq: 110, type: 'sawtooth', dur: 0.16, vol: 0.035 })
    tone({ freq: 104, type: 'square', dur: 0.16, vol: 0.02 })
    tone({ freq: 110, type: 'sawtooth', dur: 0.2, vol: 0.035, delay: 0.2 })
    tone({ freq: 104, type: 'square', dur: 0.2, vol: 0.02, delay: 0.2 })
  },
  /** Sucesso (acusação correta). */
  success() {
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.09, vol: 0.018, delay: i * 0.07 }))
    ;[523, 659, 784].forEach((f) => tone({ freq: f, type: 'triangle', dur: 0.55, vol: 0.014, delay: 0.36, attack: 0.02 }))
  },
  /** Partida do sistema (relé + varredura + bipe POST). */
  boot() {
    noise({ dur: 0.05, vol: 0.06, freq: 800, q: 0.5 })
    tone({ freq: 60, to: 180, type: 'sine', dur: 0.45, vol: 0.05, attack: 0.05 })
    tone({ freq: 1000, type: 'square', dur: 0.12, vol: 0.02, delay: 0.5 })
  },
}

/* ---------- Zumbido CRT (bem baixo, desligado por padrão) ---------- */
function startHum() {
  if (humNodes || !soundOn || !humOn || !unlocked) return
  const c = getAudioContext()
  if (!c) return
  const g = c.createGain()
  g.gain.setValueAtTime(0, c.currentTime)
  g.gain.linearRampToValueAtTime(0.012, c.currentTime + 1.2)
  const o1 = c.createOscillator()
  o1.type = 'sine'
  o1.frequency.value = 60
  const o2 = c.createOscillator()
  o2.type = 'sine'
  o2.frequency.value = 120
  const g2 = c.createGain()
  g2.gain.value = 0.35
  // chiado agudo de flyback, quase inaudível
  const o3 = c.createOscillator()
  o3.type = 'sine'
  o3.frequency.value = 15700
  const g3 = c.createGain()
  g3.gain.value = 0.05
  o1.connect(g)
  o2.connect(g2); g2.connect(g)
  o3.connect(g3); g3.connect(g)
  g.connect(master)
  o1.start(); o2.start(); o3.start()
  humNodes = { g, oscs: [o1, o2, o3] }
}

function stopHum() {
  if (!humNodes || !ctx) return
  const { g, oscs } = humNodes
  humNodes = null
  try {
    g.gain.cancelScheduledValues(ctx.currentTime)
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime)
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3)
    oscs.forEach((o) => o.stop(ctx.currentTime + 0.35))
  } catch { /* ignore */ }
}

export function setSoundEnabled(on) {
  soundOn = !!on
  writeFlag(LS_SOUND, soundOn)
  if (!soundOn) stopHum()
  else { startHum(); sfx.boot() }
  notify()
}

export function setHumEnabled(on) {
  humOn = !!on
  writeFlag(LS_HUM, humOn)
  if (humOn) startHum()
  else stopHum()
  notify()
}

export const toggleSound = () => setSoundEnabled(!soundOn)
export const toggleHum = () => setHumEnabled(!humOn)

/* ---------- Desbloqueio pós-interação (regras de autoplay) ---------- */
export function installAudioUnlock() {
  if (typeof window === 'undefined') return () => {}
  const unlock = () => {
    const c = getAudioContext()
    if (!c) return
    unlocked = true
    if (c.state === 'suspended') c.resume().then(startHum).catch(() => {})
    else startHum()
  }
  const onVis = () => {
    if (!ctx) return
    if (document.hidden) ctx.suspend().catch(() => {})
    else if (unlocked) ctx.resume().catch(() => {})
  }
  const opts = { capture: true, passive: true }
  const unlockGesture = () => {
    unlock()
    // iOS: tocar um buffer silencioso dentro do gesto libera o áudio de vez
    try {
      const c = ctx
      if (c) {
        const b = c.createBuffer(1, 1, 22050)
        const src = c.createBufferSource()
        src.buffer = b
        src.connect(c.destination)
        src.start(0)
      }
    } catch { /* ignore */ }
  }
  window.addEventListener('pointerdown', unlockGesture, opts)
  window.addEventListener('touchstart', unlockGesture, opts)
  window.addEventListener('touchend', unlockGesture, opts)
  window.addEventListener('click', unlockGesture, opts)
  window.addEventListener('keydown', unlockGesture, opts)
  document.addEventListener('visibilitychange', onVis)
  return () => {
    window.removeEventListener('pointerdown', unlockGesture, opts)
    window.removeEventListener('touchstart', unlockGesture, opts)
    window.removeEventListener('touchend', unlockGesture, opts)
    window.removeEventListener('click', unlockGesture, opts)
    window.removeEventListener('keydown', unlockGesture, opts)
    document.removeEventListener('visibilitychange', onVis)
  }
}

/* ---------- Sons automáticos ligados à interface (delegação global) ---------- */
const SELECTED_SEL = '.omni-row.is-selected, .dos-file-item.dos-file-selected, .option-button.selected, .terminal-button.highlight, .omni-modal-btn.is-selected, .omni-settings-row.is-selected'
const CLICK_SEL = 'button, .omni-row, .dos-file-item, .option-button, .terminal-button, .case-code-clickable'

export function installUiSounds(root = typeof document !== 'undefined' ? document.body : null) {
  if (!root || typeof MutationObserver === 'undefined') return () => {}

  const onClick = (e) => {
    const el = e.target?.closest?.(CLICK_SEL)
    if (!el || el.disabled) return
    if (el.classList.contains('dos-file-clue-disabled')) { sfx.deny(); return }
    const mode = el.closest('[data-sfx]')?.getAttribute('data-sfx')
    if (mode === 'custom') return // o próprio botão toca o som específico
    sfx.press()
    if (mode === 'scan') sfx.scan()
  }
  let hoverEl = null
  const onOver = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const el = e.target?.closest?.(CLICK_SEL)
    if (!el || el === hoverEl) return
    hoverEl = el
    if (el.disabled) return
    sfx.hover()
  }
  const onOut = (e) => {
    const el = e.target?.closest?.(CLICK_SEL)
    if (el && el === hoverEl && !(e.relatedTarget && el.contains(e.relatedTarget))) hoverEl = null
  }
  const onKey = (e) => {
    if (e.key === 'Enter') sfx.select()
  }

  const matchesAny = (node, sel) => node.nodeType === 1 && (node.matches?.(sel) || node.querySelector?.(sel))

  const mo = new MutationObserver((records) => {
    let moved = false
    for (const r of records) {
      if (r.type === 'attributes') {
        const el = r.target
        if (el.matches?.(SELECTED_SEL) && !(r.oldValue || '').match(/\b(is-selected|dos-file-selected|selected|highlight)\b/)) moved = true
        continue
      }
      r.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return
        if (matchesAny(n, '.omni-modal-denied')) sfx.deny()
        else if (matchesAny(n, '.omni-modal-layer, .accusation-form-dos')) sfx.open()
        // O novo fluxo (flow-*) toca sons próprios; evita som duplicado
        const inFlow = n.matches?.('[class*="flow-"]') || n.querySelector?.('[class*="flow-"]') || n.closest?.('.flow-root')
        if (inFlow) { /* tratado pelo componente */ }
        else if (matchesAny(n, '.feedback.error, .accusation-feedback.error, .case-closed-feedback.error')) sfx.deny()
        else if (matchesAny(n, '.accusation-feedback.success')) sfx.success()
      })
      r.removedNodes.forEach((n) => {
        if (n.nodeType === 1 && matchesAny(n, '.omni-modal-layer, .accusation-form-dos')) sfx.close()
      })
    }
    if (moved) sfx.move()
  })
  mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true })
  root.addEventListener('click', onClick, true)
  root.addEventListener('pointerover', onOver, true)
  root.addEventListener('pointerout', onOut, true)
  window.addEventListener('keydown', onKey, true)
  return () => {
    mo.disconnect()
    root.removeEventListener('click', onClick, true)
    root.removeEventListener('pointerover', onOver, true)
    root.removeEventListener('pointerout', onOut, true)
    window.removeEventListener('keydown', onKey, true)
  }
}
