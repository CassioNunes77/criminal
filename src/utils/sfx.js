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
    const now = performance.now()
    if (now - lastSelect < 60) return
    lastSelect = now
    noise({ dur: 0.02, vol: 0.05, freq: 3200 })
    tone({ freq: 660, type: 'square', dur: 0.04, vol: 0.02 })
    tone({ freq: 990, type: 'square', dur: 0.05, vol: 0.018, delay: 0.045 })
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
    ;[523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'square', dur: 0.08, vol: 0.018, delay: i * 0.07 }))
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
  window.addEventListener('pointerdown', unlock, opts)
  window.addEventListener('touchend', unlock, opts)
  window.addEventListener('keydown', unlock, opts)
  document.addEventListener('visibilitychange', onVis)
  return () => {
    window.removeEventListener('pointerdown', unlock, opts)
    window.removeEventListener('touchend', unlock, opts)
    window.removeEventListener('keydown', unlock, opts)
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
    sfx.select()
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
        if (matchesAny(n, '.feedback.error, .accusation-feedback.error, .case-closed-feedback.error')) sfx.deny()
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
  window.addEventListener('keydown', onKey, true)
  return () => {
    mo.disconnect()
    root.removeEventListener('click', onClick, true)
    window.removeEventListener('keydown', onKey, true)
  }
}
