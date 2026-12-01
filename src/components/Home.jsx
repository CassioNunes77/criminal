import { useState, useEffect, useRef, useCallback } from 'react'
import './Home.css'
import { TypewriterSound } from '../utils/typewriterSound'
import Investigation from './Investigation'
import Result from './Result'
import Dossier from './Dossier'
import Stats from './Stats'

function Home({
  screen,
  setScreen,
  crime,
  investigationState,
  x7,
  onAcceptMission,
  onDiscoverClue,
  onViewWitness,
  onMakeAccusation,
  onShowStats
}) {
  const [displayedText, setDisplayedText] = useState('')
  const [showCursor, setShowCursor] = useState(true)
  const [titleAnimationComplete, setTitleAnimationComplete] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [showPrivacy, setShowPrivacy] = useState(false)
  const bufRef = useRef([])
  const [aboutLines, setAboutLines] = useState([])
  const [infoLines, setInfoLines] = useState([])
  const [currentLineIndex, setCurrentLineIndex] = useState(0)
  const [dots, setDots] = useState('')
  const [aboutComplete, setAboutComplete] = useState(false)
  const [infoComplete, setInfoComplete] = useState(false)
  const [selectedButton, setSelectedButton] = useState(0) // 0 = iniciar, 1 = arquivo, 2 = info
  const [showMissionPreview, setShowMissionPreview] = useState(false)
  const [missionButtonSelected, setMissionButtonSelected] = useState(0) // 0 = aceitar, 1 = recusar
  const [missionLines, setMissionLines] = useState([])
  const [missionCurrentLineIndex, setMissionCurrentLineIndex] = useState(0)
  const [missionDots, setMissionDots] = useState('')
  const [missionComplete, setMissionComplete] = useState(false)
  const missionTypingTimeoutRef = useRef(null)
  const [suspectsDbOpen, setSuspectsDbOpen] = useState(false)
  const [witnessesViewOpen, setWitnessesViewOpen] = useState(false)
  /** Home (Omni): pasta bloqueada aberta em modal */
  const [folderDenied, setFolderDenied] = useState(null)
  /** Por crime.id: após sair da investigação uma vez, não repetir typewriter do título ao voltar */
  const [investigationTitleIntroSeen, setInvestigationTitleIntroSeen] = useState({})
  const markInvestigationTitleIntroSeen = useCallback((crimeId) => {
    if (crimeId == null) return
    setInvestigationTitleIntroSeen((prev) => (prev[crimeId] ? prev : { ...prev, [crimeId]: true }))
  }, [])
  const [commandInput, setCommandInput] = useState('')
  const x7ActiveRef = useRef(false)
  const [crtGlitch, setCrtGlitch] = useState(false)
  const [crtFlicker, setCrtFlicker] = useState(false)
  const [crtDistortion, setCrtDistortion] = useState(0)
  const [isDesktop, setIsDesktop] = useState(typeof window !== 'undefined' && window.innerWidth >= 768)
  const [isLandscape, setIsLandscape] = useState(typeof window !== 'undefined' && window.innerWidth > window.innerHeight)
  const [currentTime, setCurrentTime] = useState(() => {
    if (typeof window === 'undefined') return '00:00'
    const d = new Date()
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })
  const commandInputRef = useRef(null)
  const prevCommandRef = useRef('')
  const typewriterSoundRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  const isMobileLandscape = !isDesktop && isLandscape
  const isCommandLineMode = isDesktop || isMobileLandscape

  const chk = () => {
    const k = [0x23, 0x2a, 0x4e, 0x45, 0x58, 0x4f, 0x37, 0x37]
    const b = bufRef.current
    if (b.length < 8 || window.innerWidth < 768) return false
    return b.slice(-8).every((c, i) => (c.charCodeAt?.(0) ?? 0) === k[i])
  }

  const completeAboutAnimation = () => {
    if (aboutComplete) return
    if (window.__cancelAboutAnimation) {
      window.__cancelAboutAnimation()
    }
    const allLines = [
      'SYSTEM BOOT SEQUENCE INITIATED...',
      'ARQUIVO DE ACESSO RESTRITO CARREGADO....',
      'ANO 1987.',
      '',
      'Você é um(a) investigador(a) de uma divisão secreta de inteligência policial, especializado(a) em análise de dados e invasão autorizada de sistemas usados por organizações criminosas.',
      '',
      'Seu trabalho acontece dentro de redes fechadas e bancos de dados sigilosos, onde todos os dias um novo caso chega ao seu terminal contendo registros incompletos e pistas fragmentadas.',
      '',
      'Apenas padroes, acessos, horarios e erros deixados por quem acreditou nunca ser rastreado.',
      '',
      'Sua função é cruzar informações, reconstruir eventos e identificar a verdade antes que os dados desapareçam.',
      '',
      'Cada crime deve ser resolvido usando lógica, observação e interpretação fria dos fatos.',
      '',
      'Sem ação direta, apenas você, o sistema e a mente por trás do crime.',
      '',
      'ACESSO CONCEDIDO.',
      'AGUARDANDO PRÓXIMO CASO.'
    ]
    const linesNoSpacing = allLines.filter(line => line !== '')
    setAboutLines(linesNoSpacing)
    setCurrentLineIndex(linesNoSpacing.length - 1)
    setDots('')
    setAboutComplete(true)
  }

  const INFO_LINES = [
    'The Nexo Personal Computer DOS Version 1.00 (C)Copyright Nexo Corp 1981',
    '',
    '',
    '',
    'INFORMATIVO',
    '',
    'Um novo caso foi atribuido a voce. Apresente-se ao terminal.',
    '',
    'PISTAS: Sao 7 tipos. Voce escolhe qual revelar primeiro.',
    '',
    'TESTEMUNHAS: 5 depoimentos. Alguns podem ser falsos. Analise com cuidado.',
    '',
    'SUSPEITOS: 4 suspeitos com nome e historico criminal. Um é o culpado.',
    '',
    'OBJETIVO: Identificar o suspeito, o local exato do crime e o metodo utilizado.',
    '',
    'TENTATIVAS: Voce tem ate 3 acusacoes. Cada erro conta.',
    '',
    'PRECISAO: Comeca em 100%. Diminui conforme usa pistas, testemunhas e tentativas.',
    '',
    'MODO OFFLINE: Caso do dia em cache permite jogar sem internet. Sem cache, reconecte.',
    '',
    'BOM TRABALHO, AGENTE.'
  ]

  const PRIVACY_LINES = [
    'POLÍTICA DE PRIVACIDADE - NEXO TERMINAL',
    '',
    '1. Resumo',
    'Este jogo é uma experiência local de investigação interativa. Não coletamos nenhum dado pessoal sensível dos jogadores.',
    '',
    '2. Dados coletados',
    '• LocalStorage: apenas pontos de progresso e estado de partida (crime_#) são armazenados localmente para retomar casos.',
    '• Telemetria: não há analytics, tracking ou compartilhamento com terceiros por padrão.',
    '',
    '3. Segurança',
    '• O aplicativo não envia dados de usuário para servidores remotos (exceto para casos diários via Firebase, configurado no app).',
    '• O desenvolvedor não é responsável por dados que o usuário inclua manualmente em campos de entrada (não existem campos de login).',
    '',
    '4. Direitos do usuário',
    '• O usuário pode limpar histórico e progresso em localStorage a qualquer momento.',
    '',
    '5. Contato do desenvolvedor',
    '• Para dúvidas ou incidentes de privacidade, use o canal oficial de suporte do projeto (README / suporte).',
    '',
    '6. Atualizações',
    '• Esta política é parte do código e deve ser atualizada junto com novas funcionalidades de coleta.',
    '',
    '7. Página direta',
    '• Acesse /privacy para visualizar esta política a qualquer momento.',
    '',
    'Aprovado em 2026. Mantemos privacidade e segurança como prioridade para o desenvolvedor e os jogadores.'
  ]

  const completeInfoAnimation = () => {
    if (infoComplete) return
    if (window.__cancelInfoAnimation) {
      window.__cancelInfoAnimation()
    }
    const linesNoSpacing = INFO_LINES.filter(line => line !== '')
    setInfoLines(linesNoSpacing)
    setCurrentLineIndex(linesNoSpacing.length - 1)
    setDots('')
    setInfoComplete(true)
  }

  const completeMissionAnimation = useCallback(() => {
    if (window.__cancelMissionAnimation) window.__cancelMissionAnimation()
    const raw = crime?.description
    const lines = Array.isArray(raw)
      ? raw.map(l => (typeof l === 'string' ? l : String(l ?? '')))
      : typeof raw === 'string'
        ? raw.split('\n')
        : raw && typeof raw === 'object'
          ? Object.values(raw).map(v => (typeof v === 'string' ? v : String(v ?? '')))
          : []
    setMissionLines(lines)
    setMissionCurrentLineIndex(Math.max(0, lines.length - 1))
    setMissionDots('')
    setMissionComplete(true)
  }, [crime])

  const finalizeMissionAccept = useCallback(() => {
    window.__cancelMissionAnimation?.()
    setShowMissionPreview(false)
    onAcceptMission?.(x7ActiveRef.current || chk() ? { x: 1 } : undefined)
  }, [onAcceptMission])

  const handleRefuseMission = useCallback(() => {
    window.__cancelMissionAnimation?.()
    setShowMissionPreview(false)
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/privacy') {
      setShowPrivacy(true)
      setShowAbout(false)
      setShowInfo(false)
    }

    const onResize = () => {
      setIsDesktop(window.innerWidth >= 768)
      setIsLandscape(window.innerWidth > window.innerHeight)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Auto-focus input to show keyboard on mobile landscape
  useEffect(() => {
    if (isMobileLandscape && titleAnimationComplete) {
      const t = setTimeout(() => commandInputRef.current?.focus(), 100)
      return () => clearTimeout(t)
    }
  }, [isMobileLandscape, titleAnimationComplete])

  useEffect(() => {
    // Initialize typewriter sound for title
    if (!typewriterSoundRef.current) {
      typewriterSoundRef.current = new TypewriterSound()
      typewriterSoundRef.current.init()
      
      // Resume audio context if suspended (required by some browsers)
      if (typewriterSoundRef.current.audioContext && typewriterSoundRef.current.audioContext.state === 'suspended') {
        typewriterSoundRef.current.audioContext.resume()
      }
    }

    const text = `NEXO TERMINAL v1.0`
    let index = 0
    const interval = setInterval(() => {
      if (index < text.length) {
        // Play typewriter sound for each character (except spaces)
        if (text[index] !== ' ') {
          // Ensure audio context is resumed
          if (typewriterSoundRef.current?.audioContext?.state === 'suspended') {
            typewriterSoundRef.current.audioContext.resume()
          }
          typewriterSoundRef.current?.play()
        }
        setDisplayedText(text.slice(0, index + 1))
        index++
      } else {
        clearInterval(interval)
        setTimeout(() => {
          setShowCursor(false)
          setTitleAnimationComplete(true)
        }, 500)
      }
    }, 30)

    return () => clearInterval(interval)
  }, [])

  // CRT monitor glitch effects - reduzidos para menos intensidade
  useEffect(() => {
    // Sem glitch na tela inicial (visual Omni limpo) nem na leitura do ARQUIVO
    if (showAbout || screen === 'home') return

    const glitchInterval = setInterval(() => {
      if (Math.random() < 0.15) {
        setCrtGlitch(true)
        setTimeout(() => setCrtGlitch(false), 50 + Math.random() * 100)
      }
    }, 3000 + Math.random() * 2000)

    const flickerInterval = setInterval(() => {
      if (Math.random() < 0.08) {
        setCrtFlicker(true)
        setTimeout(() => setCrtFlicker(false), 30 + Math.random() * 50)
      }
    }, 4000 + Math.random() * 3000)

    const distortionInterval = setInterval(() => {
      if (Math.random() < 0.1) {
        setCrtDistortion(1 + Math.random() * 2)
        setTimeout(() => setCrtDistortion(0), 50 + Math.random() * 100)
      }
    }, 5000 + Math.random() * 3000)

    return () => {
      clearInterval(glitchInterval)
      clearInterval(flickerInterval)
      clearInterval(distortionInterval)
    }
  }, [showAbout, screen])

  // Keyboard: desktop = command-line mode, mobile = arrow keys, mission = Aceitar/Recusar, about/info = completar ou VOLTAR
  useEffect(() => {
    const handleKeyDown = (e) => {
      const homeActions = ['start', 'about', 'info', 'privacy', ...(onShowStats ? ['stats'] : [])]

      // Modal de pasta bloqueada: Enter/ESC fecham
      if (folderDenied) {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault()
          setFolderDenied(null)
        }
        return
      }

      // ESC: fecha leitura (ARQUIVO/INFO/PRIVACY) ou recusa a missão
      if (e.key === 'Escape') {
        if (showAbout || showInfo || showPrivacy) {
          e.preventDefault()
          setShowAbout(false)
          setShowInfo(false)
          setShowPrivacy(false)
          if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
          return
        }
        if (showMissionPreview) {
          e.preventDefault()
          handleRefuseMission()
          return
        }
      }

      if (showPrivacy && screen === 'home') {
        if (e.key === 'Enter') {
          e.preventDefault()
          setShowPrivacy(false)
          if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
        }
        return
      }

      // ARQUIVO ou INFO: Enter completa animação ou volta
      if (showAbout || showInfo) {
        if (e.key === 'Enter') {
          e.preventDefault()
          if (showAbout && !aboutComplete) completeAboutAnimation()
          else if (showInfo && !infoComplete) completeInfoAnimation()
          else { setShowAbout(false); setShowInfo(false) }
        }
        return
      }

      // Quando em preview de missão: completar animação ou Aceitar/Recusar
      if (showMissionPreview) {
        if (e.key === 'Enter') {
          e.preventDefault()
          if (!missionComplete) {
            completeMissionAnimation()
          } else if (missionButtonSelected === 0) {
            finalizeMissionAccept()
          } else {
            handleRefuseMission()
          }
        } else if (missionComplete && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          setMissionButtonSelected(prev => (prev + 1) % 2)
        }
        return
      }

      // Skip when input is focused (mobile landscape) - input handles typing
      if (isMobileLandscape && commandInputRef.current?.contains?.(document.activeElement)) {
        return
      }
      if (e.key?.length === 1) {
        bufRef.current = [...bufRef.current.slice(-15), e.key].slice(-8)
      }

      if (isCommandLineMode) {
        // Command-line mode: type command, Enter to execute
        if (screen === 'home' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          const n = homeActions.length
          setSelectedButton(prev => (e.key === 'ArrowDown' ? prev + 1 : prev - 1 + n) % n)
        } else if (e.key === 'Enter' && screen === 'home' && !commandInput.trim()) {
          e.preventDefault()
          handleFileAction(homeActions[selectedButton] || 'start')
        } else if (e.key === 'Enter') {
          e.preventDefault()
          const cmd = commandInput.trim().toUpperCase()
          const cmdLower = commandInput.trim().toLowerCase()
          if (cmd === 'INICIAR' || cmd === 'INICIAR.EXE') {
            setShowMissionPreview(true)
          } else if (cmd === 'ARQUIVO' || cmd === 'ARQUIVO.TXT') {
            setShowAbout(true)
            setShowInfo(false)
            setShowPrivacy(false)
            if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
          } else if (cmd === 'INFO' || cmd === 'INFO.TXT') {
            setShowInfo(true)
            setShowAbout(false)
            setShowPrivacy(false)
            if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
          } else if (cmd === 'PRIVACY' || cmd === 'PRIVACY.TXT') {
            setShowPrivacy(true)
            setShowAbout(false)
            setShowInfo(false)
            if (window?.history?.replaceState) window.history.replaceState(null, '', '/privacy')
          } else if (cmd === '#*NEXO77') {
            x7ActiveRef.current = true
          } else if (onShowStats && cmdLower === (typeof atob !== 'undefined' ? atob('c3RhdHM3Nw==') : 'stats77')) {
            onShowStats()
          }
          prevCommandRef.current = ''
          setCommandInput('')
        } else if (e.key === 'Backspace') {
          e.preventDefault()
          setCommandInput(prev => prev.slice(0, -1))
        } else if (e.key?.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault()
          setCommandInput(prev => prev + e.key)
        }
      } else {
        // Mobile: arrow keys + Enter (mesma ordem da lista de arquivos)
        const fileCount = homeActions.length
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setSelectedButton(prev => (prev + 1) % fileCount)
        } else if (e.key === 'ArrowUp') {
          e.preventDefault()
          setSelectedButton(prev => (prev - 1 + fileCount) % fileCount)
        } else if (e.key === 'Enter') {
          e.preventDefault()
          handleFileAction(homeActions[selectedButton] || 'start')
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAbout, showInfo, showPrivacy, folderDenied, screen, aboutComplete, infoComplete, showMissionPreview, missionComplete, missionButtonSelected, selectedButton, completeMissionAnimation, finalizeMissionAccept, handleRefuseMission, onShowStats, isCommandLineMode, isMobileLandscape, commandInput])

  useEffect(() => {
    // Initialize typewriter sound
    if (!typewriterSoundRef.current) {
      typewriterSoundRef.current = new TypewriterSound()
      typewriterSoundRef.current.init()
    }

    if (showAbout) {
      setAboutLines([])
      setCurrentLineIndex(0)
      setDots('')
      setAboutComplete(false)

      const lines = [
        'SYSTEM BOOT SEQUENCE INITIATED...',
        'ARQUIVO DE ACESSO RESTRITO CARREGADO....',
        'ANO 1987.',
        '',
        'Você é um(a) investigador(a) de uma divisão secreta de inteligência policial, especializado(a) em análise de dados e invasão autorizada de sistemas usados por organizações criminosas.',
        '',
        'Seu trabalho acontece dentro de redes fechadas e bancos de dados sigilosos, onde todos os dias um novo caso chega ao seu terminal contendo registros incompletos e pistas fragmentadas.',
        '',
        'Apenas padroes, acessos, horarios e erros deixados por quem acreditou nunca ser rastreado.',
        '',
        'Sua função é cruzar informações, reconstruir eventos e identificar a verdade antes que os dados desapareçam.',
        '',
        'Cada crime deve ser resolvido usando lógica, observação e interpretação fria dos fatos.',
        '',
        'Sem ação direta, apenas você, o sistema e a mente por trás do crime.',
        '',
        'ACESSO CONCEDIDO.',
        'AGUARDANDO PRÓXIMO CASO.'
      ]

      let lineIndex = 0
      let charIndex = 0
      let dotsCount = 0
      let timeoutId = null
      let isCancelled = false

      const showDots = () => {
        if (isCancelled || aboutComplete) return // Stop if animation was cancelled
        if (dotsCount < 3) {
          setDots('.'.repeat(dotsCount + 1))
          dotsCount++
          timeoutId = setTimeout(showDots, 300)
        } else {
          setDots('')
          dotsCount = 0
          lineIndex++
          if (lineIndex < lines.length) {
            setCurrentLineIndex(lineIndex)
            charIndex = 0
            timeoutId = setTimeout(typeLine, 50)
          } else {
            setAboutComplete(true)
          }
        }
      }

      const typeLine = () => {
        if (isCancelled || aboutComplete) return // Stop if animation was cancelled
        if (lineIndex >= lines.length) {
          setAboutComplete(true)
          return
        }

        const currentLine = lines[lineIndex]
        
        if (currentLine === '') {
          timeoutId = setTimeout(showDots, 200)
          return
        }

        if (charIndex < currentLine.length) {
          // Play typewriter sound for each character (except spaces)
          if (currentLine[charIndex] !== ' ') {
            typewriterSoundRef.current?.play()
          }
          
          setAboutLines(prev => {
            const newLines = [...prev]
            if (!newLines[lineIndex]) {
              newLines[lineIndex] = ''
            }
            newLines[lineIndex] = currentLine.slice(0, charIndex + 1)
            return newLines
          })
          charIndex++
          timeoutId = setTimeout(typeLine, 20)
        } else {
          if (lineIndex < lines.length - 1) {
            timeoutId = setTimeout(showDots, 300)
          } else {
            setAboutComplete(true)
          }
        }
      }

      typingTimeoutRef.current = setTimeout(() => {
        if (!isCancelled) {
          setCurrentLineIndex(0)
          typeLine()
        }
      }, 500)

      // Store cancellation function
      const cancelAnimation = () => {
        isCancelled = true
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current)
          typingTimeoutRef.current = null
        }
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
      }

      // Expose cancel function for Enter key handler
      window.__cancelAboutAnimation = cancelAnimation

      return () => {
        cancelAnimation()
        delete window.__cancelAboutAnimation
      }
    } else {
      setAboutLines([])
      setCurrentLineIndex(0)
      setDots('')
      setAboutComplete(false)
    }
  }, [showAbout])

  // Info screen animation
  useEffect(() => {
    if (!typewriterSoundRef.current) {
      typewriterSoundRef.current = new TypewriterSound()
      typewriterSoundRef.current.init()
    }

    if (showInfo) {
      setInfoLines([])
      setCurrentLineIndex(0)
      setDots('')
      setInfoComplete(false)

      const lines = INFO_LINES
      let lineIndex = 0
      let charIndex = 0
      let dotsCount = 0
      let timeoutId = null
      let isCancelled = false

      const showDots = () => {
        if (isCancelled || infoComplete) return
        if (dotsCount < 3) {
          setDots('.'.repeat(dotsCount + 1))
          dotsCount++
          timeoutId = setTimeout(showDots, 300)
        } else {
          setDots('')
          dotsCount = 0
          lineIndex++
          if (lineIndex < lines.length) {
            setCurrentLineIndex(lineIndex)
            charIndex = 0
            timeoutId = setTimeout(typeLine, 50)
          } else {
            setInfoComplete(true)
          }
        }
      }

      const typeLine = () => {
        if (isCancelled || infoComplete) return
        if (lineIndex >= lines.length) {
          setInfoComplete(true)
          return
        }
        const currentLine = lines[lineIndex]
        if (currentLine === '') {
          timeoutId = setTimeout(showDots, 200)
          return
        }
        if (charIndex < currentLine.length) {
          if (currentLine[charIndex] !== ' ') {
            typewriterSoundRef.current?.play()
          }
          setInfoLines(prev => {
            const newLines = [...prev]
            if (!newLines[lineIndex]) newLines[lineIndex] = ''
            newLines[lineIndex] = currentLine.slice(0, charIndex + 1)
            return newLines
          })
          charIndex++
          timeoutId = setTimeout(typeLine, 20)
        } else {
          if (lineIndex < lines.length - 1) {
            timeoutId = setTimeout(showDots, 300)
          } else {
            setInfoComplete(true)
          }
        }
      }

      typingTimeoutRef.current = setTimeout(() => {
        if (!isCancelled) {
          setCurrentLineIndex(0)
          typeLine()
        }
      }, 500)

      const cancelAnimation = () => {
        isCancelled = true
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current)
          typingTimeoutRef.current = null
        }
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
      }

      window.__cancelInfoAnimation = cancelAnimation

      return () => {
        cancelAnimation()
        delete window.__cancelInfoAnimation
      }
    } else {
      setInfoLines([])
      setCurrentLineIndex(0)
      setDots('')
      setInfoComplete(false)
    }
  }, [showInfo])

  useEffect(() => {
    if (screen !== 'investigation') {
      setSuspectsDbOpen(false)
    }
  }, [screen])

  useEffect(() => {
    const t = setInterval(() => {
      const d = new Date()
      setCurrentTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    }, 1000)
    return () => clearInterval(t)
  }, [])

  // Efeito typewriter na missão
  useEffect(() => {
    if (!typewriterSoundRef.current) {
      typewriterSoundRef.current = new TypewriterSound()
      typewriterSoundRef.current.init()
    }

    if (showMissionPreview && crime) {
      setMissionLines([])
      setMissionCurrentLineIndex(0)
      setMissionDots('')
      setMissionComplete(false)

      const raw = crime.description
      const lines = Array.isArray(raw)
        ? raw.map(l => (typeof l === 'string' ? l : String(l ?? '')))
        : typeof raw === 'string'
          ? raw.split('\n')
          : raw && typeof raw === 'object'
            ? Object.values(raw).map(v => (typeof v === 'string' ? v : String(v ?? '')))
            : []

      let lineIndex = 0
      let charIndex = 0
      let dotsCount = 0
      let timeoutId = null
      let isCancelled = false

      const showDots = () => {
        if (isCancelled || missionComplete) return
        if (dotsCount < 3) {
          setMissionDots('.'.repeat(dotsCount + 1))
          dotsCount++
          timeoutId = setTimeout(showDots, 300)
        } else {
          setMissionDots('')
          dotsCount = 0
          lineIndex++
          if (lineIndex < lines.length) {
            setMissionCurrentLineIndex(lineIndex)
            charIndex = 0
            timeoutId = setTimeout(typeLine, 50)
          } else {
            setMissionComplete(true)
          }
        }
      }

      const typeLine = () => {
        if (isCancelled || missionComplete) return
        if (lineIndex >= lines.length) {
          setMissionComplete(true)
          return
        }
        const currentLine = lines[lineIndex]
        if (currentLine === '') {
          timeoutId = setTimeout(showDots, 200)
          return
        }
        if (charIndex < currentLine.length) {
          if (currentLine[charIndex] !== ' ') {
            typewriterSoundRef.current?.play()
          }
          setMissionLines(prev => {
            const newLines = [...prev]
            if (!newLines[lineIndex]) newLines[lineIndex] = ''
            newLines[lineIndex] = currentLine.slice(0, charIndex + 1)
            return newLines
          })
          charIndex++
          timeoutId = setTimeout(typeLine, 20)
        } else {
          if (lineIndex < lines.length - 1) {
            timeoutId = setTimeout(showDots, 300)
          } else {
            setMissionComplete(true)
          }
        }
      }

      missionTypingTimeoutRef.current = setTimeout(() => {
        if (!isCancelled) typeLine()
      }, 500)

      const cancelAnimation = () => {
        isCancelled = true
        if (missionTypingTimeoutRef.current) {
          clearTimeout(missionTypingTimeoutRef.current)
          missionTypingTimeoutRef.current = null
        }
        if (timeoutId) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
      }

      window.__cancelMissionAnimation = cancelAnimation

      return () => {
        cancelAnimation()
        delete window.__cancelMissionAnimation
      }
    } else {
      setMissionLines([])
      setMissionCurrentLineIndex(0)
      setMissionDots('')
      setMissionComplete(false)
    }
  }, [showMissionPreview, crime])

  const dosFiles = [
    { name: 'INICIAR.EXE', action: 'start' },
    { name: 'ARQUIVO.TXT', action: 'about' },
    { name: 'INFO.TXT', action: 'info' },
    { name: 'PRIVACY.TXT', action: 'privacy' },
  ]
  if (onShowStats) dosFiles.push({ name: 'STATS.EXE', action: 'stats' })
  const dosFolders = ['CASOS', 'DOSSIE', 'SETTINGS']

  const handleFileAction = (action) => {
    if (action === 'start') {
      setScreen?.('home')
      setShowMissionPreview(true)
      setShowAbout(false)
      setShowInfo(false)
      setShowPrivacy(false)
      if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
    } else if (action === 'about') {
      setScreen?.('home')
      setShowAbout(true)
      setShowInfo(false)
      setShowPrivacy(false)
      setShowMissionPreview(false)
      if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
    } else if (action === 'info') {
      setScreen?.('home')
      setShowInfo(true)
      setShowAbout(false)
      setShowPrivacy(false)
      setShowMissionPreview(false)
      if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
    } else if (action === 'privacy') {
      setScreen?.('home')
      setShowPrivacy(true)
      setShowAbout(false)
      setShowInfo(false)
      setShowMissionPreview(false)
      if (window?.history?.replaceState) window.history.replaceState(null, '', '/privacy')
    } else if (action === 'stats') onShowStats?.()
  }

  const handleAcceptMission = () => finalizeMissionAccept()

  const isInitialHomeScreen =
    screen === 'home' &&
    !showAbout &&
    !showInfo &&
    !showPrivacy &&
    !showMissionPreview
  const hideLeftMenuPanel = showAbout || showInfo

  /* ===================== TELA INICIAL · visual "Omni" (DOS imersivo) ===================== */
  const runHomeCommand = (raw) => {
    const cmd = (raw || '').trim().toUpperCase()
    const cmdLower = (raw || '').trim().toLowerCase()
    if (cmd === 'INICIAR' || cmd === 'INICIAR.EXE') handleFileAction('start')
    else if (cmd === 'ARQUIVO' || cmd === 'ARQUIVO.TXT') handleFileAction('about')
    else if (cmd === 'INFO' || cmd === 'INFO.TXT') handleFileAction('info')
    else if (cmd === 'PRIVACY' || cmd === 'PRIVACY.TXT') handleFileAction('privacy')
    else if (cmd === '#*NEXO77') x7ActiveRef.current = true
    else if (onShowStats && (cmd === 'STATS' || cmdLower === (typeof atob !== 'undefined' ? atob('c3RhdHM3Nw==') : 'stats77'))) onShowStats()
    prevCommandRef.current = ''
    setCommandInput('')
  }

  const closeHomeReading = () => {
    setShowAbout(false)
    setShowInfo(false)
    setShowPrivacy(false)
    if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
  }

  if (screen === 'home') {
    const OMNI_SIZES = { start: 1987, about: 2048, info: 512, privacy: 768, stats: 77 }
    const selectedFile = dosFiles[selectedButton] || dosFiles[0]
    const readingName = showAbout ? 'arquivo.txt' : showInfo ? 'info.txt' : showPrivacy ? 'privacy.txt' : null
    const readingAction = showAbout ? 'about' : showInfo ? 'info' : 'privacy'
    const readingLines = showAbout ? aboutLines : showInfo ? infoLines : PRIVACY_LINES
    const readingComplete = showAbout ? aboutComplete : showInfo ? infoComplete : true
    const caseLabel = crime ? `CASO #${crime.caseNumber || String(crime.id).slice(-4).padStart(4, '0')} · ${crime.type || 'CRIME'}` : ''
    const pathLabel = readingName ? 'C:\\NEXO\\' : 'C:\\'

    return (
      <div className={`home home-omni ${isCommandLineMode ? 'omni-wide' : 'omni-narrow'}`}>
        <div className="omni-roll" aria-hidden />

        <div className="omni-frame">
          <div className="omni-clock">{currentTime}</div>

          <div className="omni-body">
            {readingName ? (
              <div
                className="omni-reader"
                onClick={() => {
                  if (showAbout && !aboutComplete) completeAboutAnimation()
                  else if (showInfo && !infoComplete) completeInfoAnimation()
                }}
                style={{ cursor: readingComplete ? 'default' : 'pointer' }}
              >
                <div className="omni-pane-head">
                  <span>app: {readingName}</span>
                  <span>|--FILE-&gt; {OMNI_SIZES[readingAction]}</span>
                </div>
                <div className="omni-reader-text">
                  {readingLines.map((line, index) => (
                    <div key={index} className={`omni-reader-line ${line === '' ? 'is-blank' : ''}`}>
                      {line}
                      {!showPrivacy && index === currentLineIndex && !readingComplete && !dots && (
                        <span className="cursor-blink omni-cursor">█</span>
                      )}
                    </div>
                  ))}
                  {!showPrivacy && dots && <span className="omni-dots">{dots}</span>}
                </div>
              </div>
            ) : (
              <>
                <div className="omni-list" role="menu">
                  {dosFiles.map((f, i) => (
                    <button
                      key={f.name}
                      type="button"
                      role="menuitem"
                      className={`omni-row ${selectedButton === i ? 'is-selected' : ''}`}
                      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSelectedButton(i) }}
                      onClick={() => { setSelectedButton(i); handleFileAction(f.action) }}
                    >
                      <span className="omni-name">{f.name.toLowerCase()}</span>
                      <span className="omni-tag">--FILE-&gt;</span>
                    </button>
                  ))}
                  <div className="omni-row omni-row-sep" aria-hidden>
                    <span className="omni-name">-------------</span>
                    <span className="omni-tag" />
                  </div>
                  {dosFolders.map((folder) => (
                    <button
                      key={folder}
                      type="button"
                      role="menuitem"
                      className="omni-row omni-row-folder"
                      onClick={() => setFolderDenied(folder)}
                    >
                      <span className="omni-name">{folder}</span>
                      <span className="omni-tag">&gt;FOLDER&lt;</span>
                    </button>
                  ))}
                  <div className="omni-row omni-row-fill" aria-hidden>
                    <span className="omni-name" />
                    <span className="omni-tag" />
                  </div>
                </div>

                <div className="omni-pane">
                  <div className="omni-pane-head">
                    <span>app: {selectedFile.name.toLowerCase()}</span>
                    <span>|--FILE-&gt; {OMNI_SIZES[selectedFile.action]}</span>
                  </div>
                  <div className="omni-hero">
                    <div className="omni-hero-1">NEXO</div>
                    <div className="omni-hero-2">TERMINAL</div>
                    <div className="omni-hero-sub">Full Version of Nexo Terminal</div>
                    <div className="omni-hero-sub">Released 1987 · Intelligence Division</div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="omni-prompt">
            <span className="omni-path">{pathLabel}&gt;</span>
            {readingName ? (
              <button type="button" className="omni-back" onClick={closeHomeReading}>VOLTAR</button>
            ) : !titleAnimationComplete ? (
              <span className="omni-boot">
                {displayedText}
                {showCursor && <span className="cursor-blink omni-cursor">█</span>}
              </span>
            ) : isMobileLandscape ? (
              <>
                <input
                  ref={commandInputRef}
                  type="text"
                  value={commandInput}
                  onChange={(e) => {
                    const v = e.target.value
                    prevCommandRef.current = v
                    setCommandInput(v)
                    bufRef.current = [...bufRef.current.slice(-15), ...v.slice(-1)].slice(-8)
                  }}
                  onKeyDown={(e) => {
                    if (e.key?.length === 1) bufRef.current = [...bufRef.current.slice(-15), e.key].slice(-8)
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      runHomeCommand(commandInput)
                    }
                  }}
                  className="omni-input"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
                <span className="cursor-blink omni-cursor">█</span>
              </>
            ) : (
              <span className="omni-boot">
                {isCommandLineMode ? commandInput.toUpperCase() : ''}
                <span className="cursor-blink omni-cursor">█</span>
              </span>
            )}
          </div>
        </div>

        <div className="omni-version">NEXO-CIS.v1.0</div>

        {showMissionPreview && crime && (
          <div className="omni-modal-layer" role="dialog" aria-modal="true" aria-label="Missão">
            <div className="omni-modal-band" aria-hidden />
            <div className="omni-modal">
              <div className="omni-modal-title">MISSÃO</div>
              <div className="omni-modal-case">{caseLabel}</div>
              <div
                className="omni-modal-text"
                onClick={!missionComplete ? completeMissionAnimation : undefined}
                style={{ cursor: !missionComplete ? 'pointer' : 'default' }}
              >
                {missionLines.map((line, i) => (
                  <div key={i} className={line === '' ? 'is-blank' : ''}>
                    {line}
                    {i === missionCurrentLineIndex && !missionComplete && !missionDots && (
                      <span className="cursor-blink omni-cursor">█</span>
                    )}
                  </div>
                ))}
                {missionDots && <span className="omni-dots">{missionDots}</span>}
              </div>
              <div className="omni-modal-actions">
                <button
                  type="button"
                  className={`omni-modal-btn ${missionButtonSelected === 0 ? 'is-selected' : ''}`}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') setMissionButtonSelected(0) }}
                  onClick={handleAcceptMission}
                >
                  ACEITAR
                </button>
                <button
                  type="button"
                  className={`omni-modal-btn ${missionButtonSelected === 1 ? 'is-selected' : ''}`}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') setMissionButtonSelected(1) }}
                  onClick={handleRefuseMission}
                >
                  RECUSAR
                </button>
              </div>
            </div>
            {isCommandLineMode && <div className="omni-modal-hint">Pressione ESC para cancelar</div>}
          </div>
        )}

        {folderDenied && (
          <div className="omni-modal-layer" role="dialog" aria-modal="true" onClick={() => setFolderDenied(null)}>
            <div className="omni-modal-band" aria-hidden />
            <div className="omni-modal omni-modal-small">
              <div className="omni-modal-title">ACESSO NEGADO</div>
              <div className="omni-modal-case">C:\{folderDenied}\ · PASTA CRIPTOGRAFADA</div>
            </div>
            <div className="omni-modal-hint">{isCommandLineMode ? 'Pressione ESC para fechar' : 'Toque para fechar'}</div>
          </div>
        )}
      </div>
    )
  }


  return (
    <div 
      className={`home home-dos ${isInitialHomeScreen ? 'superhot-home-mode' : ''} ${crtGlitch ? 'crt-glitch' : ''} ${crtFlicker ? 'crt-flicker' : ''}`}
      style={{
        fontFamily: "'PxPlus IBM VGA8', monospace",
        color: '#00CC55',
        background: '#000',
        transform: crtDistortion > 0 ? `translateX(${Math.sin(Date.now() / 10) * crtDistortion}px)` : 'none',
        transition: crtDistortion > 0 ? 'none' : 'transform 0.1s ease-out'
      }}
    >
      {/* Top bar - linha superior + relógio */}
      <div className="dos-top-bar">
        <div className="dos-top-line" />
        <div className="dos-clock">{currentTime}</div>
      </div>

      {/* Conteúdo principal: na investigação, menu do caso substitui INICIAR/ARQUIVO/INFO */}
      <div className={`dos-main ${isInitialHomeScreen ? 'superhot-shell-main' : ''} ${hideLeftMenuPanel ? 'dos-main-single-panel' : ''}`}>
        {screen === 'investigation' ? (
          <Investigation
            fullDosMain
            crime={crime}
            state={investigationState}
            x7={x7}
            onDiscoverClue={onDiscoverClue}
            onViewWitness={onViewWitness}
            onMakeAccusation={onMakeAccusation}
            onViewResult={() => setScreen('result')}
            onBack={() => setScreen('home')}
            onSuspectsDbOpenChange={setSuspectsDbOpen}
            onWitnessesViewOpenChange={setWitnessesViewOpen}
            skipInvestigationTitleAnimation={!!investigationTitleIntroSeen[crime?.id]}
            onMarkInvestigationTitleIntroSeen={markInvestigationTitleIntroSeen}
          />
        ) : (
          <>
        {!hideLeftMenuPanel && (
        <div className={`dos-panel dos-panel-left ${isInitialHomeScreen ? 'superhot-left-panel' : ''}`}>
          {!showMissionPreview && (
            <>
              <div className="dos-file-list">
                {dosFiles.map((f, i) => (
                  <button
                    key={f.name}
                    className={`dos-file-item ${selectedButton === i ? 'dos-file-selected' : ''}`}
                    onClick={() => handleFileAction(f.action)}
                    onMouseEnter={() => setSelectedButton(i)}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              <div className="dos-folder-sep" />
            </>
          )}
          <div className="dos-folder-list">
            {dosFolders.map((folder) => (
              <div key={folder} className="dos-folder-item">
                {folder} &gt;FOLDER&lt;
              </div>
            ))}
          </div>
          
          {showMissionPreview && (
            <>
              <div className="dos-folder-sep" />
              <div className="dos-file-list">
                <button
                  className={`dos-file-item ${missionButtonSelected === 0 ? 'dos-file-selected' : ''}`}
                  onClick={handleAcceptMission}
                  onMouseEnter={() => setMissionButtonSelected(0)}
                >
                  ACEITAR
                </button>
                <button
                  className={`dos-file-item ${missionButtonSelected === 1 ? 'dos-file-selected' : ''}`}
                  onClick={handleRefuseMission}
                  onMouseEnter={() => setMissionButtonSelected(1)}
                >
                  RECUSAR
                </button>
              </div>
            </>
          )}
        </div>
        )}

        <div 
          className={`dos-panel dos-panel-right ${screen !== 'home' ? 'dos-panel-embedded' : 'dos-hero-panel'} ${isInitialHomeScreen ? 'superhot-right-panel' : ''} ${showMissionPreview ? 'dos-mission-preview-active' : ''} ${hideLeftMenuPanel ? 'dos-panel-right-full' : ''} ${(showAbout || showInfo) ? 'dos-panel-reading-top' : ''}`}
          onClick={(e) => {
            // Complete animation if clicking on panel and animation is incomplete
            if (showAbout && !aboutComplete && e.target.closest('.dos-mission-content')) completeAboutAnimation()
            else if (showInfo && !infoComplete && e.target.closest('.dos-mission-content')) completeInfoAnimation()
            else if (showMissionPreview && !missionComplete && e.target.closest('.dos-mission-content')) completeMissionAnimation()
          }}
        >
          {screen === 'result' ? (
            <div className="dos-embedded-content">
              <Result
                crime={crime}
                state={investigationState}
                onBack={() => setScreen('home')}
                onBackToInvestigation={() => setScreen('investigation')}
                onViewDossier={() => setScreen('dossier')}
              />
            </div>
          ) : screen === 'dossier' ? (
            <div className="dos-embedded-content">
              <Dossier
                crime={crime}
                onBack={() => setScreen('result')}
              />
            </div>
          ) : screen === 'stats' ? (
            <div className="dos-embedded-content">
              <Stats onBack={() => setScreen('home')} />
            </div>
          ) : showAbout ? (
            <div
              className="dos-mission-content"
              style={{ cursor: !aboutComplete ? 'pointer' : 'default', touchAction: 'manipulation' }}
            >
              <div className="dos-mission-title">ARQUIVO</div>
              <div className="dos-mission-description">
                {aboutLines.map((line, index) => (
                  <div key={index}>
                    {line}
                    {index === currentLineIndex && !aboutComplete && !dots && (
                      <span className="cursor-blink" style={{ color: '#00FF66', marginLeft: '2px' }}>█</span>
                    )}
                  </div>
                ))}
                {dots && <span style={{ color: '#00CC55' }}>{dots}</span>}
              </div>
            </div>
          ) : showInfo ? (
            <div
              className="dos-mission-content"
              style={{ cursor: !infoComplete ? 'pointer' : 'default', touchAction: 'manipulation' }}
            >
              <div className="dos-mission-title">INFO</div>
              <div className="dos-mission-description">
                {infoLines.map((line, index) => (
                  <div key={index}>
                    {line}
                    {index === currentLineIndex && !infoComplete && !dots && (
                      <span className="cursor-blink" style={{ color: '#00FF66', marginLeft: '2px' }}>█</span>
                    )}
                  </div>
                ))}
                {dots && <span style={{ color: '#00CC55' }}>{dots}</span>}
              </div>
            </div>
          ) : showPrivacy ? (
            <div className="dos-mission-content">
              <div className="dos-mission-title">PRIVACY</div>
              <div className="dos-mission-description">
                {PRIVACY_LINES.map((line, index) => (
                  <div key={index}>{line}</div>
                ))}
              </div>
            </div>
          ) : showMissionPreview && crime ? (
            <div
              className="dos-mission-content dos-mission-preview-content"
              onClick={!missionComplete ? completeMissionAnimation : undefined}
              onTouchStart={!missionComplete ? (e) => { e.preventDefault(); completeMissionAnimation() } : undefined}
              style={{ cursor: !missionComplete ? 'pointer' : 'default', touchAction: 'manipulation' }}
            >
              <div className="dos-mission-title">MISSÃO</div>
              <div className="dos-mission-case">
                CASO #{crime.caseNumber || String(crime.id).slice(-4).padStart(4, '0')} · {crime.type || 'CRIME'}
              </div>
              <div className="dos-mission-description">
                {missionLines.map((line, i) => (
                  <div key={i}>
                    {line}
                    {i === missionCurrentLineIndex && !missionComplete && !missionDots && (
                      <span className="cursor-blink" style={{ color: '#00FF66', marginLeft: '2px' }}>█</span>
                    )}
                  </div>
                ))}
                {missionDots && <span style={{ color: '#00CC55' }}>{missionDots}</span>}
              </div>
            </div>
          ) : (
            <div className={`dos-hero-content ${isInitialHomeScreen ? 'superhot-hero-content' : ''}`}>
              <div className="dos-hero-line dos-hero-line-1">NEXO</div>
              <div className="dos-hero-line dos-hero-line-2">TERMINAL</div>
              <div className="dos-hero-subtitle dos-hero-subtitle-2">Full Version of Nexo Terminal</div>
              <div className="dos-hero-subtitle dos-hero-subtitle-3">Released 1987 · Intelligence Division</div>
            </div>
          )}
        </div>
          </>
        )}
      </div>

      {/* Barra inferior - prompt C:\ e versão, Aceitar/Recusar, ou VOLTAR */}
      <div className="dos-bottom-bar">
        {screen !== 'home' ? (
          suspectsDbOpen || witnessesViewOpen ? (
            <div className="dos-prompt" aria-hidden />
          ) : (
            <div className="dos-prompt">
              C:\&gt;
              <button
                type="button"
                className="dos-mission-btn"
                onClick={() => setScreen?.('home')}
                style={{ marginLeft: '8px', background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
              >
                [VOLTAR]
              </button>
            </div>
          )
        ) : showAbout || showInfo || showPrivacy ? (
          <button
            className="dos-mission-btn dos-file-selected"
            onClick={() => {
              setShowAbout(false)
              setShowInfo(false)
              setShowPrivacy(false)
              if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
            }}
          >
            VOLTAR
          </button>
        ) : (
          <div className="dos-prompt">
          {isCommandLineMode && titleAnimationComplete ? (
            isMobileLandscape ? (
              <>
                C:\&gt;
                <input
                  ref={commandInputRef}
                  type="text"
                  value={commandInput}
                  onChange={(e) => {
                    const v = e.target.value
                    prevCommandRef.current = v
                    setCommandInput(v)
                    bufRef.current = [...bufRef.current.slice(-15), ...v.slice(-1)].slice(-8)
                  }}
                  onKeyDown={(e) => {
                    if (e.key?.length === 1) bufRef.current = [...bufRef.current.slice(-15), e.key].slice(-8)
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const cmd = commandInput.trim().toUpperCase()
                      if (cmd === 'INICIAR' || cmd === 'INICIAR.EXE') setShowMissionPreview(true)
                      else if (cmd === 'ARQUIVO' || cmd === 'ARQUIVO.TXT') {
                        setShowAbout(true)
                        setShowInfo(false)
                        setShowPrivacy(false)
                        if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
                      }
                      else if (cmd === 'INFO' || cmd === 'INFO.TXT') {
                        setShowInfo(true)
                        setShowAbout(false)
                        setShowPrivacy(false)
                        if (window?.history?.replaceState) window.history.replaceState(null, '', '/')
                      }
                      else if (cmd === 'PRIVACY' || cmd === 'PRIVACY.TXT') {
                        setShowPrivacy(true)
                        setShowAbout(false)
                        setShowInfo(false)
                        if (window?.history?.replaceState) window.history.replaceState(null, '', '/privacy')
                      }
                      else if (cmd === '#*NEXO77') x7ActiveRef.current = true
                      else if (onShowStats && (cmd === 'STATS' || cmd === (typeof atob !== 'undefined' ? atob('c3RhdHM3Nw==') : 'stats77'))) onShowStats()
                      prevCommandRef.current = ''
                      setCommandInput('')
                    }
                  }}
                  className="dos-prompt-input"
                  placeholder=""
                  autoComplete="off"
                  autoCapitalize="characters"
                />
                <span className="cursor-blink">█</span>
              </>
            ) : (
              <>
                C:\&gt;{commandInput.toUpperCase()}
                <span className="cursor-blink">█</span>
              </>
            )
          ) : (
            <>
              C:\&gt;
              {!titleAnimationComplete ? (
                <span className="dos-boot-text">
                  {displayedText}
                  {showCursor && <span className="cursor-blink">█</span>}
                </span>
              ) : null}
            </>
          )}
        </div>
        )}
        <div className="dos-version">NEXO-CIS.v1.0</div>
      </div>

    </div>
  )
}

export default Home
