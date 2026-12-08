import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Factory,
  FileBadge2,
  FileCheck2,
  FileScan,
  FileText,
  Filter,
  Flame,
  LayoutDashboard,
  MapPin,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  Users,
  X,
} from 'lucide-react'
import {
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type ComplianceStatus = 'expired' | 'expiring' | 'missing' | 'valid'
type RiskLevel = 'critical' | 'high' | 'medium' | 'low'
type FilterStatus = 'all' | ComplianceStatus
type NavView = 'dashboard' | 'documents' | 'reports'
type DocFilterStatus = 'all' | 'valid' | 'expiring' | 'expired'

interface ComplianceItem {
  id: string
  name: string
  number: string
  authority: string
  expiry: string | null
  status: ComplianceStatus
  risk: RiskLevel
  renewalUrl: string
}

interface ToastMessage {
  id: string
  title: string
  description?: string
  tone: 'success' | 'info' | 'warning'
}

interface ExtractedFields {
  documentType: string
  licenseNumber: string
  issuingAuthority: string
  issueDate: string
  expiryDate: string
}

const STORAGE_KEY = 'msme_compliance_copilot_state_v1'
const DEMO_TODAY_ISO = '2025-06-16'

const INITIAL_ITEMS: ComplianceItem[] = [
  {
    id: 'fssai',
    name: 'FSSAI License',
    number: '10021045000123',
    authority: 'FSSAI',
    expiry: '2025-06-30',
    status: 'expiring',
    risk: 'high',
    renewalUrl: 'https://foscos.fssai.gov.in/',
  },
  {
    id: 'kspcb',
    name: 'KSPCB Consent',
    number: 'KSPCB/2023/4567',
    authority: 'Karnataka State Pollution Control Board',
    expiry: '2025-05-15',
    status: 'expired',
    risk: 'critical',
    renewalUrl: 'https://kspcb.karnataka.gov.in/',
  },
  {
    id: 'fire',
    name: 'Fire NOC',
    number: '—',
    authority: 'Karnataka Fire & Emergency Services',
    expiry: null,
    status: 'missing',
    risk: 'high',
    renewalUrl: 'https://fire.karnataka.gov.in/',
  },
  {
    id: 'gst',
    name: 'GST Registration',
    number: '29ABCDE1234F1Z5',
    authority: 'GST Council',
    expiry: '2026-02-20',
    status: 'valid',
    risk: 'low',
    renewalUrl: 'https://www.gst.gov.in/',
  },
  {
    id: 'udyam',
    name: 'Udyam Registration',
    number: 'UDYAM-KA-03-0012345',
    authority: 'Ministry of MSME',
    expiry: '2030-01-15',
    status: 'valid',
    risk: 'low',
    renewalUrl: 'https://udyamregistration.gov.in/',
  },
  {
    id: 'shops',
    name: 'Shops & Establishment',
    number: 'KA-SE-2022-98765',
    authority: 'Karnataka Labour Dept.',
    expiry: '2025-07-31',
    status: 'expiring',
    risk: 'medium',
    renewalUrl: 'https://labour.karnataka.gov.in/',
  },
  {
    id: 'legal',
    name: 'Legal Metrology',
    number: 'LM/KA/2024/1234',
    authority: 'Legal Metrology Dept.',
    expiry: '2026-01-10',
    status: 'valid',
    risk: 'low',
    renewalUrl: 'https://fcsca.karnataka.gov.in/',
  },
]

const SAMPLE_OCR_FIELDS: ExtractedFields = {
  documentType: 'FSSAI License',
  licenseNumber: '10021045000123',
  issuingAuthority: 'FSSAI',
  issueDate: '2025-06-16',
  expiryDate: '2027-06-15',
}

interface DocumentMeta {
  fileName: string
  issueDate: string
  uploadedLabel: string
  confidence: number
}

const DOCUMENT_VAULT_META: Record<string, DocumentMeta> = {
  fssai: {
    fileName: 'FSSAI_Certificate_SriBalaji_2024.pdf',
    issueDate: '2024-07-01',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 95,
  },
  kspcb: {
    fileName: 'KSPCB_Consent_Order_4567.pdf',
    issueDate: '2023-05-16',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 93,
  },
  gst: {
    fileName: 'GST_Reg_Cert_29ABCDE1234F1Z5.pdf',
    issueDate: '2021-02-21',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 99,
  },
  udyam: {
    fileName: 'Udyam_Registration_KA03.pdf',
    issueDate: '2022-01-16',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 97,
  },
  shops: {
    fileName: 'KA_Shops_Establishment_98765.pdf',
    issueDate: '2022-08-01',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 91,
  },
  legal: {
    fileName: 'Legal_Metrology_Cert_1234.pdf',
    issueDate: '2024-01-11',
    uploadedLabel: 'Uploaded 3 Jun 2025',
    confidence: 94,
  },
}

const SHARE_PACK_URL =
  'https://app.msmecompliance.in/pack/sri-balaji-foods-jun2025'

function getDaysLeft(expiry: string | null): number | null {
  if (!expiry) return null
  const todayMs = new Date(`${DEMO_TODAY_ISO}T00:00:00Z`).getTime()
  const expiryMs = new Date(`${expiry}T00:00:00Z`).getTime()
  return Math.round((expiryMs - todayMs) / (1000 * 60 * 60 * 24))
}

function computeComplianceScore(items: ComplianceItem[]): number {
  let deduction = 0
  for (const item of items) {
    if (item.status === 'expired') {
      deduction += item.id === 'fssai' ? 24 : 10
    } else if (item.status === 'missing') {
      deduction += item.id === 'fssai' ? 24 : 6
    } else if (item.status === 'expiring') {
      if (item.risk === 'high') {
        deduction += 24
      } else if (item.risk === 'medium') {
        deduction += 2
      } else {
        deduction += 2
      }
    }
  }
  return Math.max(0, Math.min(100, 100 - deduction))
}

function getScoreColor(score: number): string {
  if (score <= 40) return '#dc2626'
  if (score <= 70) return '#f59e0b'
  return '#059669'
}

function getScoreTextClass(score: number): string {
  if (score <= 40) return 'text-red-600'
  if (score <= 70) return 'text-amber-500'
  return 'text-emerald-600'
}

function formatDateDisplay(iso: string | null): string {
  if (!iso) return 'Not on file'
  const date = new Date(`${iso}T00:00:00Z`)
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function useAnimatedNumber(target: number, durationMs = 1000): number {
  const [display, setDisplay] = useState(target)
  const prevRef = useRef(target)

  useEffect(() => {
    const start = prevRef.current
    if (start === target) return

    let frameId = 0
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(start + (target - start) * eased)
      setDisplay(current)

      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      } else {
        prevRef.current = target
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frameId)
      prevRef.current = target
    }
  }, [target, durationMs])

  return display
}

const RISK_ORDER: Record<RiskLevel, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

const STATUS_ORDER: Record<ComplianceStatus, number> = {
  expired: 0,
  missing: 1,
  expiring: 2,
  valid: 3,
}

interface PersistedState {
  items: ComplianceItem[]
  scoreDelta: number | null
  bellCount: number
  uploadedMeta?: Record<string, DocumentMeta>
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { items: INITIAL_ITEMS, scoreDelta: null, bellCount: 2, uploadedMeta: {} }
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>
    if (Array.isArray(parsed.items) && parsed.items.length === 7) {
      const hydratedItems = parsed.items.map((item) => {
        const seed = INITIAL_ITEMS.find((s) => s.id === item.id)
        return {
          ...item,
          renewalUrl: item.renewalUrl || seed?.renewalUrl || '#',
        }
      })
      return {
        items: hydratedItems,
        scoreDelta: typeof parsed.scoreDelta === 'number' ? parsed.scoreDelta : null,
        bellCount: typeof parsed.bellCount === 'number' ? parsed.bellCount : 2,
        uploadedMeta:
          parsed.uploadedMeta && typeof parsed.uploadedMeta === 'object'
            ? parsed.uploadedMeta
            : {},
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return { items: INITIAL_ITEMS, scoreDelta: null, bellCount: 2, uploadedMeta: {} }
}

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), [])
  const [items, setItems] = useState<ComplianceItem[]>(initialState.items)
  const [scoreDelta, setScoreDelta] = useState<number | null>(initialState.scoreDelta)
  const [bellCount, setBellCount] = useState<number>(initialState.bellCount)
  const [uploadedMeta, setUploadedMeta] = useState<Record<string, DocumentMeta>>(
    initialState.uploadedMeta ?? {}
  )
  const [activeNav, setActiveNav] = useState<NavView>('dashboard')
  const [activeFilter, setActiveFilter] = useState<FilterStatus>('all')
  const [docSearch, setDocSearch] = useState('')
  const [docStatusFilter, setDocStatusFilter] = useState<DocFilterStatus>('all')
  const [viewingDoc, setViewingDoc] = useState<ComplianceItem | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [floatingDelta, setFloatingDelta] = useState<number | null>(null)
  const [floatingVisible, setFloatingVisible] = useState(false)
  const [flashingRowId, setFlashingRowId] = useState<string | null>(null)
  const [insightResolved, setInsightResolved] = useState<boolean>(
    () => initialState.scoreDelta !== null && computeComplianceScore(initialState.items) >= 71
  )
  const [insightFading, setInsightFading] = useState(false)
  const microTimersRef = useRef<number[]>([])

  // Upload modal state
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadStep, setUploadStep] = useState<'select' | 'extracting' | 'review'>('select')
  const [selectedFileName, setSelectedFileName] = useState<string>('')
  const [ocrProgress, setOcrProgress] = useState(0)
  const [extractStage, setExtractStage] = useState<1 | 2 | 3>(1)
  const [isDragging, setIsDragging] = useState(false)
  const [formFields, setFormFields] = useState<ExtractedFields>(SAMPLE_OCR_FIELDS)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    try {
      const payload: PersistedState = { items, scoreDelta, bellCount, uploadedMeta }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota errors
    }
  }, [items, scoreDelta, bellCount, uploadedMeta])

  const score = useMemo(() => computeComplianceScore(items), [items])
  const animatedScore = useAnimatedNumber(score, 1000)

  const counts = useMemo(() => {
    const summary = { expired: 0, expiring: 0, missing: 0, valid: 0 }
    for (const item of items) {
      summary[item.status] += 1
    }
    return summary
  }, [items])

  const allSortedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const riskDiff = RISK_ORDER[a.risk] - RISK_ORDER[b.risk]
      if (riskDiff !== 0) return riskDiff
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    })
  }, [items])

  const sortedAndFilteredItems = useMemo(() => {
    if (activeFilter === 'all') return allSortedItems
    return allSortedItems.filter((item) => item.status === activeFilter)
  }, [allSortedItems, activeFilter])

  const actionRequiredItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.status === 'expired' ||
          item.status === 'missing' ||
          (item.status === 'expiring' && item.risk === 'high')
      ),
    [items]
  )

  const vaultDocuments = useMemo(() => {
    const query = docSearch.trim().toLowerCase()
    return allSortedItems.filter((item) => {
      if (item.number === '—') return false
      if (docStatusFilter !== 'all' && item.status !== docStatusFilter) {
        return false
      }
      if (query && !item.name.toLowerCase().includes(query)) {
        return false
      }
      return true
    })
  }, [allSortedItems, docSearch, docStatusFilter])

  const missingFireItem = useMemo(
    () => items.find((item) => item.id === 'fire' && item.number === '—') ?? null,
    [items]
  )

  const showMissingFireCard = useMemo(() => {
    if (!missingFireItem) return false
    if (docStatusFilter !== 'all') return false
    const query = docSearch.trim().toLowerCase()
    return !query || missingFireItem.name.toLowerCase().includes(query)
  }, [missingFireItem, docStatusFilter, docSearch])

  const addToast = (
    title: string,
    tone: ToastMessage['tone'] = 'info',
    description?: string
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev, { id, title, tone, description }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5200)
  }

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  const openUploadModal = (targetItem?: ComplianceItem) => {
    if (targetItem && targetItem.id !== 'fssai') {
      setFormFields({
        documentType: targetItem.name,
        licenseNumber:
          targetItem.number === '—' ? 'KA/2025/NEW-0912' : targetItem.number,
        issuingAuthority: targetItem.authority,
        issueDate: DEMO_TODAY_ISO,
        expiryDate: '2027-06-15',
      })
    } else {
      setFormFields(SAMPLE_OCR_FIELDS)
    }
    setSelectedFileName('')
    setOcrProgress(0)
    setUploadStep('select')
    setUploadOpen(true)
  }

  const startExtraction = (fileName: string, useSampleFssai = false) => {
    setSelectedFileName(fileName)
    if (useSampleFssai) {
      setFormFields(SAMPLE_OCR_FIELDS)
    }
    setExtractStage(1)
    setUploadStep('extracting')
    setOcrProgress(0)
  }

  useEffect(() => {
    if (!uploadOpen || uploadStep !== 'extracting') return

    const startedAt = performance.now()
    const totalMs = 2400
    let frameId = 0

    const animateProgress = (now: number) => {
      const elapsed = now - startedAt
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100))
      setOcrProgress(pct)

      if (elapsed < 800) {
        setExtractStage(1)
      } else if (elapsed < 1600) {
        setExtractStage(2)
      } else {
        setExtractStage(3)
      }

      if (elapsed < totalMs) {
        frameId = requestAnimationFrame(animateProgress)
      } else {
        setUploadStep('review')
      }
    }

    frameId = requestAnimationFrame(animateProgress)
    return () => cancelAnimationFrame(frameId)
  }, [uploadOpen, uploadStep])

  useEffect(() => {
    return () => {
      for (const timerId of microTimersRef.current) {
        window.clearTimeout(timerId)
      }
    }
  }, [])

  const clearMicroTimers = () => {
    for (const timerId of microTimersRef.current) {
      window.clearTimeout(timerId)
    }
    microTimersRef.current = []
  }

  const handleConfirmSave = () => {
    clearMicroTimers()
    const previousScore = score
    let matchedId = 'fssai'
    const nextItems = items.map((item) => {
      const matchesByName =
        item.name.toLowerCase() === formFields.documentType.trim().toLowerCase()
      const targetMatch = matchesByName || item.id === 'fssai'
      if (!targetMatch) return item

      matchedId = item.id
      return {
        ...item,
        number: formFields.licenseNumber.trim() || item.number,
        authority: formFields.issuingAuthority.trim() || item.authority,
        expiry: formFields.expiryDate || '2027-06-15',
        status: 'valid' as ComplianceStatus,
        risk: 'low' as RiskLevel,
      }
    })

    const nextScore = computeComplianceScore(nextItems)
    const delta = nextScore - previousScore
    const resolvedDelta = delta > 0 ? delta : 24

    setItems(nextItems)
    setUploadedMeta((prev) => ({
      ...prev,
      [matchedId]: {
        fileName: selectedFileName || 'FSSAI_Renewal_2025_SriBalaji.pdf',
        issueDate: formFields.issueDate || DEMO_TODAY_ISO,
        uploadedLabel: 'Uploaded 16 Jun 2025',
        confidence: 95,
      },
    }))
    setScoreDelta(resolvedDelta)
    setUploadOpen(false)
    setActiveFilter('all')

    // 2. Floating +24 badge fades in above gauge, fades out after 2.5s
    setFloatingDelta(resolvedDelta)
    setFloatingVisible(false)
    requestAnimationFrame(() => {
      setFloatingVisible(true)
    })
    microTimersRef.current.push(
      window.setTimeout(() => setFloatingVisible(false), 2150),
      window.setTimeout(() => setFloatingDelta(null), 2500)
    )

    // 3. Flash updated row bg-emerald-50 for 800ms then settle
    setFlashingRowId(matchedId)
    microTimersRef.current.push(
      window.setTimeout(() => setFlashingRowId(null), 800)
    )

    // 4. After 1000ms gauge animation, smooth fade insight card from red ⚠ to green ✓
    if (nextScore >= 71) {
      microTimersRef.current.push(
        window.setTimeout(() => {
          setInsightFading(true)
        }, 1000),
        window.setTimeout(() => {
          setInsightResolved(true)
          setInsightFading(false)
        }, 1220)
      )
    }

    const docLabel =
      formFields.documentType.trim() === 'FSSAI License'
        ? 'FSSAI license'
        : formFields.documentType.trim()

    addToast(
      `${docLabel} updated. Score: ${nextScore}/100 ↑`,
      'success'
    )
    window.setTimeout(() => {
      addToast(
        'Reminder scheduled to CA and owner via WhatsApp (simulated).',
        'info'
      )
    }, 350)
  }

  const handleGenerateCompliancePack = () => {
    addToast('Opening compliance pack for tender/loan submission…', 'info')
    window.setTimeout(() => {
      window.print()
    }, 180)
  }

  const handleExportCsv = () => {
    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`
    const headers = [
      'Item',
      'License No.',
      'Issuing Authority',
      'Expiry',
      'Days Left',
      'Status',
      'Risk',
    ]
    const rows = allSortedItems.map((item) => {
      const days = getDaysLeft(item.expiry)
      const daysLabel =
        days === null
          ? '—'
          : days < 0
            ? `${Math.abs(days)}d overdue`
            : `${days} days`
      return [
        item.name,
        item.number,
        item.authority,
        formatDateDisplay(item.expiry),
        daysLabel,
        item.status,
        item.risk,
      ]
        .map(escapeCsv)
        .join(',')
    })
    const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'sri-balaji-foods-compliance-pack.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    addToast('Exported sri-balaji-foods-compliance-pack.csv', 'success')
  }

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SHARE_PACK_URL)
      }
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts; still confirm for demo
    }
    addToast('Link copied — send to your CA', 'success')
  }

  const handleSendReminders = () => {
    setBellCount(0)
    addToast(
      '3 reminders queued: FSSAI (14d), KSPCB (overdue), Shops & Establishment (45d). Simulated via WhatsApp Business API.',
      'success'
    )
  }

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY)
    window.location.reload()
  }

  const handleFileInput = (files: FileList | null) => {
    if (!files || files.length === 0) return
    startExtraction(files[0].name, false)
  }

  const gaugeData = [
    {
      name: 'Compliance Score',
      value: score,
      fill: getScoreColor(score),
    },
  ]

  const getDocMeta = (id: string): DocumentMeta =>
    uploadedMeta[id] ??
    DOCUMENT_VAULT_META[id] ?? {
      fileName: `${id}_certificate.pdf`,
      issueDate: DEMO_TODAY_ISO,
      uploadedLabel: 'Uploaded 3 Jun 2025',
      confidence: 94,
    }

  return (
    <>
      {/* Main Screen UI */}
      <div
        className={cn(
          'min-h-screen bg-slate-50 text-slate-900',
          activeNav !== 'reports' && 'print:hidden'
        )}
      >
        <div className="flex min-h-screen">
          {/* LEFT SIDEBAR (240px) */}
          <aside className="fixed inset-y-0 left-0 z-30 flex w-[240px] flex-col justify-between border-r border-slate-200 bg-white print:hidden">
            <div>
              {/* Brand Logo */}
              <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-semibold tracking-tight text-slate-900">
                    MSME Compliance
                  </div>
                  <div className="text-[11px] font-medium text-indigo-600">
                    Copilot
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <nav className="space-y-1 p-3" aria-label="Primary Navigation">
                <button
                  type="button"
                  onClick={() => setActiveNav('dashboard')}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    activeNav === 'dashboard'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <LayoutDashboard
                    className={cn(
                      'h-4 w-4',
                      activeNav === 'dashboard' ? 'text-indigo-600' : 'text-slate-400'
                    )}
                  />
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('documents')}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    activeNav === 'documents'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <FileText
                      className={cn(
                        'h-4 w-4',
                        activeNav === 'documents' ? 'text-indigo-600' : 'text-slate-400'
                      )}
                    />
                    Documents
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('reports')}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    activeNav === 'reports'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <FileCheck2
                      className={cn(
                        'h-4 w-4',
                        activeNav === 'reports' ? 'text-indigo-600' : 'text-slate-400'
                      )}
                    />
                    Reports
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => addToast('Workspace settings — Coming soon', 'info')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  <span className="flex items-center gap-3">
                    <Settings className="h-4 w-4 text-slate-400" />
                    Settings
                  </span>
                </button>
              </nav>
            </div>

            {/* Bottom Entity & Reset Demo */}
            <div className="border-t border-slate-200 p-4">
              <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  Active Entity
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-900">
                  Sri Balaji Foods Pvt Ltd
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  CIN: U15122KA2019PTC124890
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetDemo}
                className="w-full justify-center text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo
              </Button>
            </div>
          </aside>

          {/* MAIN AREA */}
          <div className="ml-[240px] flex min-w-0 flex-1 flex-col pb-14 print:ml-0 print:pb-0">
            {/* Header Bar */}
            <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-8 print:hidden">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  Sri Balaji Foods Pvt Ltd
                </h1>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-0.5 text-xs font-medium text-slate-600">
                  Food Processing · Karnataka · 32 employees
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-slate-500 sm:inline">
                  As of 16 Jun 2025
                </span>
                <button
                  type="button"
                  onClick={() =>
                    addToast(
                      bellCount > 0
                        ? `${bellCount} urgent compliance alerts awaiting action.`
                        : 'All compliance alerts queued via WhatsApp.',
                      bellCount > 0 ? 'warning' : 'info'
                    )
                  }
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <Bell className="h-4 w-4" />
                  <span
                    className={cn(
                      'absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[11px] font-semibold text-white',
                      bellCount > 0 ? 'bg-red-600' : 'bg-slate-400'
                    )}
                  >
                    {bellCount}
                  </span>
                </button>
              </div>
            </header>

            {/* Slim Entity & System Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-8 py-2 text-xs text-slate-600 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  Karnataka
                </span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Factory className="h-3.5 w-3.5 text-slate-400" />
                  Food Processing
                </span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  32 employees
                </span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarCheck className="h-3.5 w-3.5 text-slate-400" />
                  Last verified 3 Jun 2025
                </span>
              </div>

              <div className="inline-flex items-center gap-2 font-medium text-slate-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>All systems operational</span>
              </div>
            </div>

            {/* Main Content */}
            <main className="mx-auto w-full max-w-[1200px] space-y-6 px-8 py-7 print:max-w-none print:p-0">
              {activeNav === 'dashboard' && (
                <>
              {/* 1. HERO ROW */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left: Big Circular Score Gauge (220px) */}
                <Card className="lg:col-span-5">
                  <CardContent className="relative flex flex-col items-center justify-center p-6">
                    {floatingDelta !== null && (
                      <span
                        className={cn(
                          'pointer-events-none absolute top-3 z-10 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 shadow-sm transition-all duration-300',
                          floatingVisible
                            ? 'translate-y-0 opacity-100'
                            : '-translate-y-1 opacity-0'
                        )}
                      >
                        +{floatingDelta}
                      </span>
                    )}
                    <div className="relative h-[220px] w-[220px]">
                      <RadialBarChart
                        width={220}
                        height={220}
                        cx="50%"
                        cy="50%"
                        innerRadius="74%"
                        outerRadius="96%"
                        barSize={16}
                        data={gaugeData}
                        startAngle={90}
                        endAngle={-270}
                      >
                        <PolarAngleAxis
                          type="number"
                          domain={[0, 100]}
                          angleAxisId={0}
                          tick={false}
                        />
                        <RadialBar
                          background={{ fill: '#e2e8f0' }}
                          dataKey="value"
                          cornerRadius={10}
                          isAnimationActive={true}
                          animationDuration={1000}
                          animationEasing="ease-out"
                        />
                      </RadialBarChart>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span
                          className={cn(
                            'text-6xl font-bold leading-none tracking-tight tabular-nums',
                            getScoreTextClass(score)
                          )}
                        >
                          {animatedScore}
                        </span>
                        <span className="mt-1 text-xs font-medium text-slate-500">
                          out of 100
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 text-center">
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                        Compliance Score
                      </p>
                      {scoreDelta !== null ? (
                        <p className="mt-1 text-xs font-medium text-emerald-600">
                          ↑ +{scoreDelta} since last upload
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500">
                          Audit readiness index across 7 statutory filings
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Right: Plain-English Insight Card */}
                <Card className="flex flex-col justify-between lg:col-span-7">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xs font-medium uppercase tracking-wider text-slate-500">
                        Copilot Executive Summary
                      </CardTitle>
                      <Badge
                        variant={insightResolved ? 'success' : 'destructive'}
                        className="transition-colors duration-300"
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full transition-colors duration-300',
                            insightResolved ? 'bg-emerald-600' : 'bg-red-600'
                          )}
                        />
                        {insightResolved ? 'Audit Ready' : 'Action Required'}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col justify-between space-y-5">
                    <div
                      className={cn(
                        'transition-opacity duration-200',
                        insightFading ? 'opacity-0' : 'opacity-100'
                      )}
                    >
                      {insightResolved ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5">
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                            <div className="space-y-2">
                              <p className="text-sm font-semibold leading-relaxed text-slate-900">
                                ✓ All critical items resolved. Score improved by 24 points.
                              </p>
                              <p className="text-sm leading-relaxed text-slate-500">
                                FSSAI License (#10021045000123) is now valid through 15 Jun 2027.
                                Remaining follow-ups: renew KSPCB Consent and upload Fire NOC to
                                reach 100% statutory readiness.
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-red-200 bg-red-50/60 p-5">
                          <div className="flex items-start gap-3">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                            <div className="space-y-2">
                              <p className="text-sm font-semibold leading-relaxed text-slate-900">
                                3 actions needed before 30 June. FSSAI expires in 14 days.
                                Pollution Consent already expired. Fire NOC missing.
                              </p>
                              <p className="text-sm font-medium leading-relaxed text-red-700">
                                Estimated penalty risk: ₹75,000 and tender disqualification.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-4">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Next Filing Deadline
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {insightResolved ? '31 Jul 2025 (Shops)' : '30 Jun 2025 (FSSAI)'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Tender Eligibility
                        </p>
                        <p
                          className={cn(
                            'mt-1 text-sm font-semibold transition-colors duration-300',
                            insightResolved ? 'text-emerald-600' : 'text-red-600'
                          )}
                        >
                          {insightResolved ? 'Cleared for Submission' : 'At Risk'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          CA Review Status
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          Synced · Bengaluru
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 2. RISK SUMMARY CARDS (4 in a row) */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() =>
                    setActiveFilter((prev) => (prev === 'expired' ? 'all' : 'expired'))
                  }
                  className={cn(
                    'rounded-xl border bg-white p-5 text-left shadow-sm transition-all hover:border-red-300',
                    activeFilter === 'expired'
                      ? 'border-red-600 ring-2 ring-red-600/15'
                      : 'border-slate-200/80'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Expired
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-600">
                      <AlertCircle className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-3xl font-semibold text-red-600 tabular-nums">
                      {counts.expired}
                    </span>
                    <span className="text-xs text-slate-500">Immediate penalty</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveFilter((prev) => (prev === 'expiring' ? 'all' : 'expiring'))
                  }
                  className={cn(
                    'rounded-xl border bg-white p-5 text-left shadow-sm transition-all hover:border-amber-300',
                    activeFilter === 'expiring'
                      ? 'border-amber-500 ring-2 ring-amber-500/15'
                      : 'border-slate-200/80'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Expiring
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
                      <Clock className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-3xl font-semibold text-amber-500 tabular-nums">
                      {counts.expiring}
                    </span>
                    <span className="text-xs text-slate-500">Due within 45d</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveFilter((prev) => (prev === 'missing' ? 'all' : 'missing'))
                  }
                  className={cn(
                    'rounded-xl border bg-white p-5 text-left shadow-sm transition-all hover:border-slate-300',
                    activeFilter === 'missing'
                      ? 'border-slate-500 ring-2 ring-slate-400/20'
                      : 'border-slate-200/80'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Missing
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                      <FileText className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-3xl font-semibold text-slate-600 tabular-nums">
                      {counts.missing}
                    </span>
                    <span className="text-xs text-slate-500">Not uploaded</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveFilter((prev) => (prev === 'valid' ? 'all' : 'valid'))
                  }
                  className={cn(
                    'rounded-xl border bg-white p-5 text-left shadow-sm transition-all hover:border-emerald-300',
                    activeFilter === 'valid'
                      ? 'border-emerald-600 ring-2 ring-emerald-600/15'
                      : 'border-slate-200/80'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                      Valid
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="text-3xl font-semibold text-emerald-600 tabular-nums">
                      {counts.valid}
                    </span>
                    <span className="text-xs text-slate-500">Compliant</span>
                  </div>
                </button>
              </div>

              {/* 3. ACTION BAR + 4. COMPLIANCE TABLE */}
              <Card>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <h2 className="text-base font-semibold tracking-tight text-slate-900">
                      Statutory Compliance Register
                    </h2>
                    {activeFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setActiveFilter('all')}
                        className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        <Filter className="h-3 w-3" />
                        Filter: {activeFilter}
                        <X className="ml-0.5 h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button onClick={() => openUploadModal()}>
                      <Upload className="h-4 w-4" />
                      Upload Document
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleGenerateCompliancePack}
                    >
                      <Printer className="h-4 w-4" />
                      Generate Compliance Pack
                    </Button>
                    <Button variant="ghost" onClick={handleSendReminders}>
                      <Send className="h-4 w-4" />
                      Send Reminders
                    </Button>
                  </div>
                </div>

                {/* Compliance Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3.5 pl-6">Item</th>
                        <th className="px-4 py-3.5">License No.</th>
                        <th className="px-4 py-3.5">Issuing Authority</th>
                        <th className="px-4 py-3.5">Expiry</th>
                        <th className="px-4 py-3.5">Days Left</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 pr-6 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 text-sm text-slate-700">
                      {sortedAndFilteredItems.map((item) => {
                        const daysLeft = getDaysLeft(item.expiry)
                        return (
                          <tr
                            key={item.id}
                            className={cn(
                              'transition-colors duration-300',
                              flashingRowId === item.id
                                ? 'bg-emerald-50'
                                : 'hover:bg-slate-50/70'
                            )}
                          >
                            <td className="p-4 pl-6 font-medium text-slate-900">
                              <div>{item.name}</div>
                              <div className="mt-0.5 text-xs font-normal capitalize text-slate-500">
                                Risk: {item.risk}
                              </div>
                            </td>
                            <td className="p-4 font-mono tabular-nums text-sm text-slate-700">
                              {item.number}
                            </td>
                            <td className="p-4 text-slate-700">
                              {item.authority}
                            </td>
                            <td className="p-4 whitespace-nowrap tabular-nums text-slate-700">
                              {formatDateDisplay(item.expiry)}
                            </td>
                            <td className="p-4 whitespace-nowrap font-mono tabular-nums text-sm font-medium">
                              {daysLeft === null ? (
                                <span className="text-slate-500">—</span>
                              ) : daysLeft < 0 ? (
                                <span className="text-red-600">
                                  {Math.abs(daysLeft)}d overdue
                                </span>
                              ) : (
                                <span
                                  className={cn(
                                    daysLeft <= 45
                                      ? 'text-amber-600'
                                      : 'text-slate-700'
                                  )}
                                >
                                  {daysLeft} days
                                </span>
                              )}
                            </td>
                            <td className="p-4 whitespace-nowrap">
                              <StatusPill status={item.status} />
                            </td>
                            <td className="p-4 pr-6 text-right whitespace-nowrap">
                              {item.status === 'valid' ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setViewingDoc(item)}
                                >
                                  View
                                </Button>
                              ) : (
                                <a
                                  href={item.renewalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
                                >
                                  Renew
                                  <ExternalLink className="ml-1 h-3 w-3" />
                                </a>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
                </>
              )}

              {activeNav === 'documents' && (
                <div className="space-y-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                        Document Vault — {counts.valid} documents verified
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Centralized statutory certificates and AI-extracted license metadata.
                      </p>
                    </div>
                    <Button onClick={() => openUploadModal()}>
                      <Upload className="h-4 w-4" />
                      Upload Document
                    </Button>
                  </div>

                  {/* Search & Status Filter Chips */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        value={docSearch}
                        onChange={(e) => setDocSearch(e.target.value)}
                        placeholder="Search by document name..."
                        className="pl-9"
                        aria-label="Search documents"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(['all', 'valid', 'expiring', 'expired'] as DocFilterStatus[]).map(
                        (statusKey) => (
                          <button
                            key={statusKey}
                            type="button"
                            onClick={() => setDocStatusFilter(statusKey)}
                            className={cn(
                              'rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors',
                              docStatusFilter === statusKey
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            )}
                          >
                            {statusKey === 'all' ? 'All' : statusKey}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Document Cards Grid */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {vaultDocuments.map((doc) => {
                      const meta = getDocMeta(doc.id)
                      return (
                        <Card
                          key={doc.id}
                          className="flex flex-col justify-between transition-colors hover:border-slate-300"
                        >
                          <CardContent className="p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-indigo-600">
                                <DocTypeIcon id={doc.id} />
                              </div>
                              <StatusPill status={doc.status} />
                            </div>

                            <div className="mt-4 space-y-1">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {doc.name}
                              </h3>
                              <p className="font-mono text-xs text-slate-700">
                                {doc.number}
                              </p>
                              <p className="text-xs text-slate-500">
                                {doc.authority}
                              </p>
                            </div>

                            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                              <span className="text-xs text-slate-500">
                                {meta.uploadedLabel}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setViewingDoc(doc)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                                View
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}

                    {showMissingFireCard && missingFireItem && (
                      <button
                        type="button"
                        onClick={() => openUploadModal(missingFireItem)}
                        className="flex min-h-[208px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-colors hover:border-indigo-400 hover:bg-indigo-50/40"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                          <Plus className="h-5 w-5" />
                        </div>
                        <span className="mt-3 text-sm font-semibold text-indigo-700">
                          + Upload Fire NOC
                        </span>
                        <span className="mt-1 text-xs text-slate-500">
                          Karnataka Fire &amp; Emergency Services · Missing
                        </span>
                      </button>
                    )}
                  </div>

                  {vaultDocuments.length === 0 && !showMissingFireCard && (
                    <Card>
                      <CardContent className="p-10 text-center text-sm text-slate-500">
                        No documents match your current search or filter.
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {activeNav === 'reports' && (
                <div className="space-y-6">
                  {/* Reports Header & Actions */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div>
                      <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                        Compliance Pack
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Audit-ready summary formatted for bank loans, vendor onboarding, and government tenders.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button onClick={handleGenerateCompliancePack}>
                        <Printer className="h-4 w-4" />
                        Download PDF
                      </Button>
                      <Button variant="secondary" onClick={handleExportCsv}>
                        <Download className="h-4 w-4" />
                        Export CSV
                      </Button>
                    </div>
                  </div>

                  {/* A4-Proportioned White Preview Card */}
                  <div className="mx-auto w-full max-w-[794px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
                    <CompliancePackSheet
                      items={allSortedItems}
                      score={score}
                      actionRequiredItems={actionRequiredItems}
                    />
                  </div>

                  {/* Share Row */}
                  <div className="mx-auto flex w-full max-w-[794px] flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                      <Share2 className="h-4 w-4 text-indigo-600" />
                      <span>Share</span>
                    </div>
                    <div className="flex flex-1 items-center gap-2 sm:max-w-lg">
                      <Input
                        readOnly
                        value={SHARE_PACK_URL}
                        aria-label="Shareable Compliance Pack link"
                        className="bg-slate-50 font-mono text-xs text-slate-600"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyShareLink}
                        className="shrink-0"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy link
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>

        {/* Fixed Footer Strip */}
        <footer className="fixed bottom-0 left-[240px] right-0 z-20 border-t border-slate-200 bg-white/95 px-8 py-2.5 backdrop-blur-sm print:hidden">
          <p className="text-center text-xs text-slate-500">
            Assists compliance tracking. Not legal advice. Verify with your CA.
          </p>
        </footer>
      </div>

      {/* Document Detail Modal (Documents Vault -> View) */}
      <Dialog
        open={viewingDoc !== null}
        onOpenChange={(open) => {
          if (!open) setViewingDoc(null)
        }}
      >
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {viewingDoc ? viewingDoc.name : 'Document Details'}
            </DialogTitle>
            <DialogDescription>
              Extracted compliance fields stored in your Document Vault.
            </DialogDescription>
          </DialogHeader>
          {viewingDoc && (
            <div className="space-y-4 py-1">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="truncate font-mono text-xs text-slate-600">
                  {getDocMeta(viewingDoc.id).fileName}
                </span>
                <ConfidenceChip pct={getDocMeta(viewingDoc.id).confidence} />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">Document Type</dt>
                  <dd className="mt-1 font-medium text-slate-900">{viewingDoc.name}</dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">Status</dt>
                  <dd className="mt-1">
                    <StatusPill status={viewingDoc.status} />
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">License Number</dt>
                  <dd className="mt-1 font-mono text-xs font-medium text-slate-900">
                    {viewingDoc.number}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">Issuing Authority</dt>
                  <dd className="mt-1 text-xs font-medium text-slate-900">
                    {viewingDoc.authority}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">Issue Date</dt>
                  <dd className="mt-1 text-xs font-medium text-slate-900">
                    {formatDateDisplay(getDocMeta(viewingDoc.id).issueDate)}
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                  <dt className="text-xs font-medium text-slate-500">Expiry Date</dt>
                  <dd className="mt-1 text-xs font-medium text-slate-900">
                    {formatDateDisplay(viewingDoc.expiry)}
                  </dd>
                </div>
              </dl>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingDoc(null)}
                >
                  Close
                </Button>
                {viewingDoc.status !== 'valid' && (
                  <Button
                    type="button"
                    onClick={() => {
                      const docToRenew = viewingDoc
                      setViewingDoc(null)
                      openUploadModal(docToRenew)
                    }}
                  >
                    Renew Document
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Upload & OCR Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-[540px]">
          <DialogHeader>
            <DialogTitle>
              {uploadStep === 'select' && 'Upload Compliance Document'}
              {uploadStep === 'extracting' && 'Processing Certificate'}
              {uploadStep === 'review' && 'Verify Extracted Compliance Data'}
            </DialogTitle>
            <DialogDescription>
              {uploadStep === 'select' &&
                'Upload a renewed license or certificate PDF/image to extract validity details automatically.'}
              {uploadStep === 'extracting' &&
                `Reading ${selectedFileName || 'document'} with compliance OCR engine…`}
              {uploadStep === 'review' &&
                'Review the extracted fields below before updating your compliance register.'}
            </DialogDescription>
          </DialogHeader>

          {uploadStep === 'select' && (
            <div className="space-y-4 py-2">
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  handleFileInput(e.dataTransfer.files)
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors',
                  isDragging
                    ? 'border-indigo-600 bg-indigo-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50'
                )}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-900">
                  Drag & drop certificate PDF or image here
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports PDF, PNG, JPG up to 10 MB
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileInput(e.target.files)}
                />
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-slate-400">
                  Or quick demo
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  startExtraction('FSSAI_Renewal_2025_SriBalaji.pdf', true)
                }
                className="w-full justify-center border-indigo-200 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100/70"
              >
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Use sample FSSAI certificate
              </Button>
            </div>
          )}

          {uploadStep === 'extracting' && (
            <div className="space-y-5 py-4">
              {/* Stage Header */}
              <div className="flex flex-col items-center text-center">
                {extractStage === 1 && (
                  <>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <FileScan className="h-6 w-6 animate-pulse" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900">
                      Reading document…
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Inspecting layout and certificate pages
                    </p>
                  </>
                )}

                {extractStage === 2 && (
                  <>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <FileScan className="h-6 w-6" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900">
                      Extracting fields (OCR)…
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Parsing license identifiers, authorities, and dates
                    </p>
                  </>
                )}

                {extractStage === 3 && (
                  <>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900">
                      Verifying with rules engine…
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Cross-checking statutory format &amp; Karnataka compliance norms
                    </p>
                  </>
                )}
              </div>

              {/* Extracted Field Placeholders with Stage 2 Shimmer Bar */}
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                {extractStage === 2 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
                  >
                    <div className="animate-ocr-shimmer h-full w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="col-span-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div className="text-[11px] font-medium text-slate-400">
                      Document Type
                    </div>
                    <div className="mt-1.5 h-3 w-36 rounded bg-slate-200/80" />
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div className="text-[11px] font-medium text-slate-400">
                      License Number
                    </div>
                    <div className="mt-1.5 h-3 w-28 rounded bg-slate-200/80" />
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div className="text-[11px] font-medium text-slate-400">
                      Issuing Authority
                    </div>
                    <div className="mt-1.5 h-3 w-24 rounded bg-slate-200/80" />
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div className="text-[11px] font-medium text-slate-400">
                      Issue Date
                    </div>
                    <div className="mt-1.5 h-3 w-20 rounded bg-slate-200/80" />
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2">
                    <div className="text-[11px] font-medium text-slate-400">
                      Expiry Date
                    </div>
                    <div className="mt-1.5 h-3 w-20 rounded bg-slate-200/80" />
                  </div>
                </div>
              </div>

              {/* 3-Stage Stepper & Overall Progress */}
              <div className="space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-75"
                    style={{ width: `${ocrProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className={cn(extractStage >= 1 && 'font-medium text-slate-700')}>
                    1. Reading
                  </span>
                  <span className={cn(extractStage >= 2 && 'font-medium text-slate-700')}>
                    2. OCR
                  </span>
                  <span className={cn(extractStage >= 3 && 'font-medium text-emerald-700')}>
                    3. Rules Check
                  </span>
                  <span className="tabular-nums font-medium">{ocrProgress}%</span>
                </div>
              </div>
            </div>
          )}

          {uploadStep === 'review' && (
            <div className="space-y-4 py-1">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="text-xs font-medium text-slate-500">
                  AI-extracted — please verify
                </span>
                <span className="text-[11px] text-slate-500">
                  Source: {selectedFileName}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div
                  className="animate-field-fade space-y-1.5 sm:col-span-2"
                  style={{ animationDelay: '0ms' }}
                >
                  <div className="flex items-center justify-between">
                    <Label htmlFor="doc-type">Document Type</Label>
                    <ConfidenceChip pct={95} />
                  </div>
                  <Input
                    id="doc-type"
                    value={formFields.documentType}
                    onChange={(e) =>
                      setFormFields((prev) => ({
                        ...prev,
                        documentType: e.target.value,
                      }))
                    }
                  />
                </div>

                <div
                  className="animate-field-fade space-y-1.5"
                  style={{ animationDelay: '80ms' }}
                >
                  <div className="flex items-center justify-between">
                    <Label htmlFor="license-no">License Number</Label>
                    <ConfidenceChip pct={92} />
                  </div>
                  <Input
                    id="license-no"
                    value={formFields.licenseNumber}
                    onChange={(e) =>
                      setFormFields((prev) => ({
                        ...prev,
                        licenseNumber: e.target.value,
                      }))
                    }
                  />
                </div>

                <div
                  className="animate-field-fade space-y-1.5"
                  style={{ animationDelay: '160ms' }}
                >
                  <div className="flex items-center justify-between">
                    <Label htmlFor="authority">Issuing Authority</Label>
                    <ConfidenceChip pct={98} />
                  </div>
                  <Input
                    id="authority"
                    value={formFields.issuingAuthority}
                    onChange={(e) =>
                      setFormFields((prev) => ({
                        ...prev,
                        issuingAuthority: e.target.value,
                      }))
                    }
                  />
                </div>

                <div
                  className="animate-field-fade space-y-1.5"
                  style={{ animationDelay: '240ms' }}
                >
                  <div className="flex items-center justify-between">
                    <Label htmlFor="issue-date">Issue Date</Label>
                    <ConfidenceChip pct={88} />
                  </div>
                  <Input
                    id="issue-date"
                    type="date"
                    value={formFields.issueDate}
                    onChange={(e) =>
                      setFormFields((prev) => ({
                        ...prev,
                        issueDate: e.target.value,
                      }))
                    }
                  />
                </div>

                <div
                  className="animate-field-fade space-y-1.5"
                  style={{ animationDelay: '320ms' }}
                >
                  <div className="flex items-center justify-between">
                    <Label htmlFor="expiry-date">Expiry Date</Label>
                    <ConfidenceChip pct={91} />
                  </div>
                  <Input
                    id="expiry-date"
                    type="date"
                    value={formFields.expiryDate}
                    onChange={(e) =>
                      setFormFields((prev) => ({
                        ...prev,
                        expiryDate: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setUploadStep('select')}
                >
                  Back
                </Button>
                <Button type="button" onClick={handleConfirmSave}>
                  Confirm & Save
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Toast Stack */}
      <div
        className="fixed bottom-14 right-6 z-50 flex max-w-sm flex-col gap-2.5 print:hidden"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg transition-all',
              toast.tone === 'success' && 'border-emerald-200',
              toast.tone === 'warning' && 'border-amber-200',
              toast.tone === 'info' && 'border-slate-200'
            )}
          >
            <div className="mt-0.5 shrink-0">
              {toast.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
              )}
            </div>
            <div className="flex-1 text-xs leading-relaxed text-slate-800">
              <p className="font-medium">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-slate-500">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Hidden Print-Styled Compliance Pack when printing from Dashboard or Documents */}
      {activeNav !== 'reports' && (
        <section className="hidden bg-white p-6 text-slate-900 print:block">
          <CompliancePackSheet
            items={allSortedItems}
            score={score}
            actionRequiredItems={actionRequiredItems}
          />
        </section>
      )}
    </>
  )
}

function CompliancePackSheet({
  items,
  score,
  actionRequiredItems,
}: {
  items: ComplianceItem[]
  score: number
  actionRequiredItems: ComplianceItem[]
}) {
  return (
    <div className="text-slate-900">
      <div className="border-b-2 border-slate-900 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              MSME Compliance Copilot · Tender &amp; Loan Submission Pack
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Compliance Pack — Sri Balaji Foods Pvt Ltd
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Food Processing · Karnataka · 32 employees · CIN: U15122KA2019PTC124890
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-slate-500">Generated Date</p>
            <p className="text-sm font-semibold text-slate-900">16 Jun 2025</p>
            <p className="mt-1 text-xs font-semibold text-slate-800">
              Compliance Score: {score}/100
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-700">
          Statutory License &amp; Registration Summary
        </h2>
        <table className="w-full border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-100 text-left text-slate-700">
              <th className="border border-slate-300 px-3 py-2">Item</th>
              <th className="border border-slate-300 px-3 py-2">License No.</th>
              <th className="border border-slate-300 px-3 py-2">Issuing Authority</th>
              <th className="border border-slate-300 px-3 py-2">Expiry</th>
              <th className="border border-slate-300 px-3 py-2">Days Left</th>
              <th className="border border-slate-300 px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const days = getDaysLeft(item.expiry)
              return (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-3 py-2 font-medium">
                    {item.name}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 font-mono">
                    {item.number}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {item.authority}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {formatDateDisplay(item.expiry)}
                  </td>
                  <td className="border border-slate-300 px-3 py-2">
                    {days === null
                      ? '—'
                      : days < 0
                        ? `${Math.abs(days)}d overdue`
                        : `${days} days`}
                  </td>
                  <td className="border border-slate-300 px-3 py-2 capitalize font-medium">
                    {item.status}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-lg border border-slate-300 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
          Actions Required
        </h2>
        {actionRequiredItems.length === 0 ? (
          <p className="mt-2 text-xs text-slate-600">
            No critical or high-risk pending compliance actions.
          </p>
        ) : (
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-slate-700">
            {actionRequiredItems.map((item) => (
              <li key={item.id}>
                <span className="font-semibold">
                  {item.name} {item.status === 'missing' ? 'upload' : 'renewal'}
                </span>{' '}
                — <span className="capitalize">{item.status}</span> (Authority:{' '}
                {item.authority}
                {item.expiry ? `, Expiry: ${formatDateDisplay(item.expiry)}` : ''})
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 border-t border-slate-300 pt-3 text-[11px] text-slate-500">
        This is a compliance tracking aid, not legal advice.
      </div>
    </div>
  )
}

function DocTypeIcon({ id }: { id: string }) {
  switch (id) {
    case 'fssai':
      return <ShieldCheck className="h-5 w-5" />
    case 'kspcb':
      return <FileBadge2 className="h-5 w-5" />
    case 'fire':
      return <Flame className="h-5 w-5" />
    case 'shops':
      return <Store className="h-5 w-5" />
    case 'legal':
      return <Scale className="h-5 w-5" />
    default:
      return <FileText className="h-5 w-5" />
  }
}

function StatusPill({ status }: { status: ComplianceStatus }) {
  const config: Record<
    ComplianceStatus,
    { label: string; dotClass: string; pillClass: string }
  > = {
    expired: {
      label: 'Expired',
      dotClass: 'bg-red-600',
      pillClass: 'border-red-200 bg-red-50 text-red-700',
    },
    expiring: {
      label: 'Expiring',
      dotClass: 'bg-amber-500',
      pillClass: 'border-amber-200 bg-amber-50 text-amber-700',
    },
    missing: {
      label: 'Missing',
      dotClass: 'bg-slate-400',
      pillClass: 'border-slate-200 bg-slate-100 text-slate-700',
    },
    valid: {
      label: 'Valid',
      dotClass: 'bg-emerald-600',
      pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
  }

  const { label, dotClass, pillClass } = config[status]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        pillClass
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', dotClass)} />
      {label}
    </span>
  )
}

function ConfidenceChip({ pct }: { pct: number }) {
  const chipClass =
    pct > 90
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : pct >= 80
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-red-200 bg-red-50 text-red-700'

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
        chipClass
      )}
    >
      {pct}% confidence
    </span>
  )
}
