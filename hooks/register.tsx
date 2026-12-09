import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const open = atom({ plugin: 'verify', key: 'open' } as const, false)
const modelA = atom({ plugin: 'verify', key: 'model' } as const, '') // '' = 用 Codex 的預設模型
const effortA = atom({ plugin: 'verify', key: 'effort' } as const, 'high')
const info = atom({ plugin: 'verify', key: 'info' } as const, null)
const launcher = atom({ plugin: 'verify', key: 'launcher' } as const, '')
const presetsA = atom({ plugin: 'verify', key: 'presets' } as const, '')
const jobsA = atom({ plugin: 'verify', key: 'jobs' } as const, '[]')
const tutorial = atom({ plugin: 'verify', key: 'tutorial' } as const, '')
const viewer = atom({ plugin: 'verify', key: 'viewer' } as const, '')
const pageA = atom({ plugin: 'verify', key: 'page' } as const, 0)
const selected = atom({ plugin: 'verify', key: 'selected' } as const, '')
const showAllA = atom({ plugin: 'verify', key: 'showAll' } as const, false)

const OPT_GUIDE = '一步步檢查並安裝（建議）'
const OPT_NO = '不要'
const OPT_OK = '確定修改'
const OPT_CANCEL = '取消'
const OPT_CONTINUE = '直接繼續'
const OPT_OK_CONTINUE = '確定繼續'
const OPT_TYPE = '↓ 請選下方「其他」輸入'
const OPT_STOP_KEEP = '終止並保留（可繼續）'
const OPT_STOP_DROP = '終止並移除'
const OPT_FORCE = '強制結束'
const OPT_REMOVE = '移除'
const OPT_CLEAR = '清除'
const TUTORIAL_PANE = 'codex-tutorial'
const RESULT_PANE = 'codex-result'

// ── 預設（presets.json 讀不到或格式不對時使用；使用者可以直接改 presets.json）──
export type Preset = {
  id: string
  label: string
  hint: string
  sandbox: string
  warn?: boolean
  ask: string
  quick: string[]
  confirm: string | null
  expand?: Record<string, string>
  template: string
}

export const DEFAULT_PRESETS: Preset[] = [
  {
    id: 'review',
    label: '審查（指定範圍）',
    hint: '唯讀。例如「檢查所有按鈕功能」',
    sandbox: 'read-only',
    ask: '要檢查哪裡？請選「其他」輸入需求',
    quick: [],
    confirm: null,
    template: '你是獨立的程式檢查者，這一次只讀取、不修改任何檔案。請檢查目前這個資料夾（不需要 git；檢查的是檔案現在的內容，不是比較差異）。\n範圍：{{text}}\n請列出問題：每項寫位置（檔案與行號）、原因、建議怎麼修、優先順序（高／中／低）；有更好的做法時，說明和現況比較的好處與代價；沒有問題的項目簡短說明。\n回答規則：每個結論標「確定」（已看到檔案內容或實際驗證，寫出檔案與行號）或「推測」（沒有驗證）；最後寫一段「這次沒檢查到的部分」；查不到或不確定就直接說明，不要編造。用繁體中文回答。',
  },
  {
    id: 'full',
    label: '完整審查',
    hint: '唯讀。整個資料夾，找 BUG／優化',
    sandbox: 'read-only',
    ask: '想要哪一種完整審查？（也可選「其他」自己打字）',
    quick: ["找 BUG", "優化方案", "完整確實"],
    expand: {"找 BUG": "找出明確的錯誤與容易壞掉的地方", "優化方案": "提出可以優化、簡化、去除重複的方案", "完整確實": "所有面向都確實檢查（錯誤、容易壞掉的地方、優化、缺少的特殊情況處理），不要漏"},
    confirm: null,
    template: '你是獨立的程式檢查者，這一次只讀取、不修改任何檔案。請完整檢查目前這個資料夾的所有內容（不需要 git）。\n重點：{{text}}\n請依序回報：1. 明確的錯誤 2. 容易壞掉的地方 3. 重複或可以簡化的寫法，與優化方案 4. 缺少的特殊情況處理 5. 整體有沒有更好的做法：若有，比較現況與替代方案的好處、代價、要改的範圍，以及值不值得。每項寫位置、原因、建議修法、優先順序。\n回答規則：每個結論標「確定」（已看到檔案內容或實際驗證，寫出檔案與行號）或「推測」（沒有驗證）；最後寫一段「這次沒檢查到的部分」；查不到或不確定就直接說明，不要編造。用繁體中文回答。',
  },
  {
    id: 'consult',
    label: '諮詢',
    hint: '唯讀。問專案，或問任何問題',
    sandbox: 'read-only',
    ask: '想問 Codex 什麼？請選「其他」輸入問題',
    quick: [],
    confirm: null,
    template: '請回答下面的問題。\n如果問題跟目前這個資料夾裡的專案有關，就讀檔案來回答；如果無關，就用你自己的知識，或你能用的工具去查，不要硬找檔案。這一次不修改任何檔案。\n問題：{{text}}\n先說結論；有用到檔案時寫出檔案與行號。\n回答規則：每個結論標「確定」（已看到檔案內容或實際驗證，寫出檔案與行號）或「推測」（沒有驗證）；最後寫一段「這次沒檢查到的部分」；查不到或不確定就直接說明，不要編造。用繁體中文回答。',
  },
  {
    id: 'help',
    label: '幫忙',
    hint: '⚠ 會改檔：你說要做什麼，Codex 動手',
    sandbox: 'workspace-write',
    warn: true,
    ask: '要 Codex 幫你做什麼？請選「其他」輸入需求',
    quick: [],
    confirm: 'Codex 會直接修改這個資料夾裡的檔案，建議先備份。確定嗎？',
    template: '請在目前這個資料夾完成下面的工作。只改必要的地方，不要重構。\n工作：{{text}}\n改完請：1. 自己檢查一次（能執行或測試的就執行），說明檢查了什麼、沒檢查什麼 2. 列出改了哪些檔案與原因 3. 如果有更好但這次沒做的做法，用一句話說明，不要自己做。用繁體中文回答。',
  },
]

const isPreset = (v: unknown): v is Preset => {
  const p = v as Preset
  return (
    typeof p === 'object' &&
    p !== null &&
    typeof p.id === 'string' &&
    typeof p.label === 'string' &&
    typeof p.template === 'string' &&
    (p.sandbox === 'read-only' || p.sandbox === 'workspace-write') &&
    Array.isArray(p.quick)
  )
}

// 要不要再確認一次，看實際權限：會改檔的一定要，就算預設檔沒寫 confirm
export const confirmText = (p: { sandbox: string; confirm?: string | null }): string | null =>
  p.confirm || (p.sandbox === 'read-only' ? null : 'Codex 會直接修改這個資料夾裡的檔案，建議先備份。確定嗎？')

export const parsePresets = (raw: string): Preset[] => {
  try {
    const v = JSON.parse(raw)
    const list = Array.isArray(v) ? v : v?.presets
    if (Array.isArray(list) && list.length > 0 && list.every(isPreset)) return list as Preset[]
  } catch {
    // 讀不到或格式不對：用內建預設
  }
  return DEFAULT_PRESETS
}

// ── 模型與思考強度 ──（模型清單可以在 presets.json 的 "models" 自己改）
export const DEFAULT_MODELS = ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6-luna']
export const EFFORTS = [
  { id: 'high', label: '高' },
  { id: 'medium', label: '中' },
]
// 模型名稱會放進命令列（可能經過 cmd /c），只接受單純的字元
export const modelOk = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s)

export const parseModels = (raw: string): string[] => {
  try {
    const list = JSON.parse(raw)?.models
    if (Array.isArray(list)) {
      const ok = list.filter(modelOk)
      if (ok.length > 0) return ok
    }
  } catch {
    // 讀不到或格式不對：用內建清單
  }
  return DEFAULT_MODELS
}

export const runLabel = (model: string, effort: string): string =>
  `${model || '預設模型'}・${EFFORTS.find(x => x.id === effort)?.label ?? '高'}`

// ── 工作 ──
export type Job = {
  id: string
  title: string
  presetId: string
  model?: string // 空字串：Codex 的預設模型
  effort?: string
  sandbox: string
  status: string // running | stopping | done | error | cancelled
  startedAt: number
  endedAt: number
  sessionId: string
  result: string
  parentId: string
  firstOutputAt?: number // 0／沒有：Codex 還沒有任何輸出
  noReply?: boolean // 提交超過 20 秒還沒有輸出
  verify?: string // 終止後：'' 確認中 | ok 已確認結束 | residual 有殘留 | unknown 無法確認
  pids?: string // 殘留的程序（JSON：[{pid,name}]）
  own?: string // 啟動時認出的自己那串程序（JSON：[{pid,name,t}]，第一個是最上層，其餘是子程序）；認不出來就是空的
  project?: string // 這個工作屬於哪個專案資料夾（projectKey）
  round?: number // 第幾次（按「繼續／補充」會沿用同一筆，次數加一）
  answers?: string // 每一次的回答檔（JSON：[{n 第幾次, file 路徑}]，依序）；Codex 用 -o 把最後的回答寫進去
  hasAnswer?: boolean // 至少有一次留下回答：之後就算被終止，也能查看之前的
}

// 逐筆檢查：存檔裡有 null、缺欄位或型別不對的壞資料就丟掉（不讓整個視窗出錯），必要欄位補預設值
export const parseJobs = (s: string): Job[] => {
  let v: unknown
  try {
    v = JSON.parse(s)
  } catch {
    return []
  }
  if (!Array.isArray(v)) return []
  const out: Job[] = []
  for (const x of v) {
    if (x === null || typeof x !== 'object') continue
    const j = x as Record<string, unknown>
    if (typeof j.id !== 'string' || j.id === '' || typeof j.status !== 'string' || typeof j.startedAt !== 'number') continue
    out.push({
      ...(j as unknown as Job),
      title: typeof j.title === 'string' ? j.title : '（沒有標題）',
      presetId: typeof j.presetId === 'string' ? j.presetId : '',
      sandbox: j.sandbox === 'workspace-write' ? 'workspace-write' : 'read-only',
      endedAt: typeof j.endedAt === 'number' ? j.endedAt : 0,
      sessionId: typeof j.sessionId === 'string' ? j.sessionId : '',
      result: typeof j.result === 'string' ? j.result : '',
      parentId: typeof j.parentId === 'string' ? j.parentId : '',
    })
  }
  return out
}

export const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n) + '\n（內容太長，已截斷）' : s)

export const headLines = (s: string, n: number): string => {
  const lines = s.split('\n')
  return lines.length > n ? lines.slice(0, n).join('\n') + `\n…（還有 ${lines.length - n} 行，完整內容按「交給模型處理」）` : s
}

export const fillTemplate = (tpl: string, text: string): string => tpl.split('{{text}}').join(text)

// 只認完整的編號（UUID）：輸出分段送達時，收到一半的不算
export const extractSession = (t: string): string => /session id:\s*([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})/.exec(t)?.[1] ?? ''

// 提示一律從標準輸入（-）交給 Codex：中文不會被命令列轉碼弄壞，也沒有引號問題。
// 繼續時用 exec resume（沒有 --ephemeral，對話才留得下來）。
// 接續（resume）沒有 -s 選項，所以權限用 -c sandbox_mode 帶入原工作的限制。
// outFile：-o 讓 Codex 把最後的回答原樣寫進這個檔（不必從輸出文字裡猜哪一段是回答）。
export const buildArgs = (l: string[], sandbox: string, resumeId: string, model = '', effort = 'high', outFile = ''): string[] => {
  const run = [
    ...(modelOk(model) ? ['-m', model] : []),
    '-c',
    `model_reasoning_effort=${effort === 'medium' ? 'medium' : 'high'}`,
    ...(outFile ? ['-o', outFile] : []),
  ]
  return resumeId
    ? [...l, 'exec', 'resume', '--skip-git-repo-check', '-c', `sandbox_mode=${sandbox === 'workspace-write' ? 'workspace-write' : 'read-only'}`, ...run, resumeId, '-']
    : [...l, 'exec', '-s', sandbox, '--skip-git-repo-check', '--color', 'never', ...run, '-']
}

export const isWindows = (cwd: string): boolean => /^[A-Za-z]:[\\/]/.test(cwd)

// Windows 上 npm 只留 codex.cmd，不能直接執行，要經過 cmd /c
export const launcherCandidates = (): string[][] => [['codex'], ['codex.cmd'], ['cmd', '/c', 'codex']]

export const fmtTime = (ms: number): string => {
  const d = new Date(ms)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`
}

export const statusText = (s: string): string =>
  s === 'running'
    ? '▶ 執行中'
    : s === 'stopping'
      ? '⏳ 終止中'
      : s === 'done'
        ? '✓ 完成'
        : s === 'cancelled'
          ? '■ 已終止'
          : '✗ 失敗'

// 每個工作那一行的狀態：提交、執行、終止後的確認，都要講清楚，不掠過
export const jobStatusText = (j: Job): string => {
  if (j.status === 'running') {
    if ((j.firstOutputAt ?? 0) > 0) return '▶ 執行中'
    return j.noReply === true ? '⚠ 已提交但 Codex 還沒回應' : '⏳ 已提交，等待 Codex 回應…'
  }
  if (j.status === 'stopping') return '⏳ 終止中，正在結束並確認…'
  if (j.status === 'cancelled') {
    const v = j.verify ?? ''
    if (v === 'ok') return '■ 已終止（已確認結束）'
    if (v === 'residual') return '⚠ 已終止，但還有程序沒結束'
    if (v === 'unknown') return '■ 已終止（無法確認程序是否都結束）'
    return '■ 已終止（確認中…）'
  }
  return statusText(j.status)
}

// 按「給 Claude 處理」時填進輸入框的話：先看，不動手，等你回覆（要你按 Enter 才會送出）
export const handoffText = (result: string): string =>
  `以下是 Codex 的結果。請只閱讀，不要修改任何檔案、不要執行任何指令，也不要自己開始處理。讀完後，用 3 句以內告訴我重點，然後等我回覆再往下。\n\n${result}`

// ── 工作清單的保存：一筆工作存一格（外掛自己的儲存，重開還在）──
// 只寫自己那一筆：換資料夾、或另一個工作階段在用同一個資料夾，都不會整份蓋掉
export const JOB_LIMIT = 20 // 每個專案最多幾筆；滿了不能開新工作，不自動擠掉舊的
export const SHOWN = 8 // 沒按「顯示全部」時顯示幾筆
export const ERR_KEEP = 1500 // 存檔時，失敗原因最多留幾字（回答本身在回答檔裡，不存進清單）
export const LIST_FULL = '清單滿了，請先移除幾筆。'

export const projectKey = (cwd: string): string => 'jobs:' + cwd.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
export const storePrefix = (project: string): string => `job:${projectDirName(project)}:`
export const storeKey = (j: { id: string; project?: string }): string => storePrefix(j.project ?? '') + j.id

export const byNewest = <T extends { startedAt: number }>(jobs: T[]): T[] => [...jobs].sort((a, b) => b.startedAt - a.startedAt)

// 畫面上只列最近幾筆；執行中和有殘留的一定列出來
export const keepJobs = <T extends { status: string; verify?: string; startedAt: number }>(jobs: T[], max: number): T[] => {
  const sorted = byNewest(jobs)
  let room = max - sorted.filter(j => !clearable(j)).length
  return sorted.filter(j => !clearable(j) || room-- > 0)
}

// 存進永存區的版本：清單資料而已。回答在回答檔裡；失敗原因只留短的
export const storedJob = (j: Job): Job => ({ ...j, result: j.status === 'done' ? '' : (j.result ?? '').slice(0, ERR_KEEP) })

// 某一次的回答，連同它是第幾次
export type Round = { n: number; text: string }
// 某一次的回答檔
export type AnswerRef = { n: number; file: string }

export const parseAnswers = (s: string | undefined): AnswerRef[] => {
  try {
    const v = JSON.parse(s || '[]')
    if (!Array.isArray(v)) return []
    return v.filter((x): x is AnswerRef => typeof x?.n === 'number' && typeof x?.file === 'string' && x.file !== '')
  } catch {
    return []
  }
}

// 回答檔放在外掛自己的資料夾，每個專案一個子資料夾（名稱用專案路徑算出的短碼）
export const projectDirName = (key: string): string => {
  let h = 5381
  for (let i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0
  return 'p' + h.toString(16)
}

export const OLD_JOB = '這是舊版的工作，回答沒有另外存下來。請在 Codex 裡看（Codex 的對話檔不受影響）。'


// 多次的回答接在一起：依序，每次前面加上它實際是第幾次；只有第 1 次就原樣
export const joinRounds = (list: Round[]): string =>
  list.length === 1 && list[0]!.n <= 1 ? list[0]!.text : list.map(r => `## 第 ${r.n} 次\n\n${r.text}`).join('\n\n---\n\n')

// 只留下屬於這個專案的（沒記專案的舊資料算這個專案的）
export const forProject = (jobs: Job[], key: string): Job[] => jobs.filter(j => (j.project ?? key) === key)

export const listFull = (jobs: Job[], key: string): boolean => forProject(jobs, key).length >= JOB_LIMIT

// 保存的和記憶裡的合在一起：這次工作階段正在追蹤的以記憶為準，其餘以保存的為準（可能是另一個工作階段更新的）。
// dropMissing：這個專案裡、沒在追蹤、保存區也沒有的，就是在別處移除了
export const mergeJobs = (current: Job[], saved: Job[], key: string, tracked: (id: string) => boolean, dropMissing: boolean): Job[] => {
  const mine = new Map(current.map(j => [j.id, j]))
  const ids = new Set(saved.map(j => j.id))
  const kept = current.filter(j => !ids.has(j.id) && (!dropMissing || j.project !== key || tracked(j.id)))
  return byNewest([...saved.map(j => (tracked(j.id) ? (mine.get(j.id) ?? j) : j)), ...kept])
}

// 太長的文字在換行處切成幾段（每段不超過 max 字；沒有換行可切時硬切）
export const splitText = (text: string, max: number): string[] => {
  if (text.length <= max) return [text]
  const out: string[] = []
  let rest = text
  while (rest.length > max) {
    let cut = rest.lastIndexOf('\n', max)
    if (cut < max / 2) cut = max
    out.push(rest.slice(0, cut))
    rest = rest.slice(cut).replace(/^\n/, '')
  }
  if (rest !== '') out.push(rest)
  return out
}

// Markdown 分頁：只在行與行之間切；表格跨頁時，下一頁補上表頭，排版才不會跑掉
export const mdPages = (text: string, max: number): string[] => {
  const lines = text.replace(/\r/g, '').replace(/[\x00-\x08\x0b-\x1f]/g, '').split('\n')
  const pages: string[] = []
  let page: string[] = []
  let size = 0
  let head: string[] = [] // 目前這張表格的表頭兩行
  const push = (l: string) => {
    page.push(l)
    size += l.length + 1
  }
  lines.forEach((line, i) => {
    const row = line.startsWith('|')
    if (!row) head = []
    const isHead = row && head.length === 0 && /^\|[-:| ]+\|?\s*$/.test(lines[i + 1] ?? '')
    if (isHead) head = [line, lines[i + 1]!]
    const headSize = row && head.length === 2 ? head[0]!.length + head[1]!.length + 2 : 0
    const room = headSize < max / 2 ? max - headSize - 1 : max
    for (const part of splitText(line, room)) {
      if (page.length > 0 && size + part.length > max) {
        pages.push(page.join('\n'))
        page = []
        size = 0
        if (row && head.length === 2 && part !== head[0] && part !== head[1]) head.forEach(push)
      }
      push(part)
    }
  })
  if (page.length > 0) pages.push(page.join('\n'))
  return pages.length > 0 ? pages : ['']
}

export const jobLabel = (j: { title: string; round?: number }): string => ((j.round ?? 1) > 1 ? `${j.title}（第 ${j.round} 次）` : j.title)

export type Pid = { pid: number; name: string; t?: number } // t：程序建立時間，用來認出同一個程序

// 之前記下的程序，現在要名字和建立時間都一樣才算同一個（PID 會被重複使用）
export const stillSame = (known: Pid[], procs: Proc[]): Pid[] =>
  known.filter(k => k.t !== undefined && procs.some(p => p.pid === k.pid && p.name === k.name && p.t === k.t))

export const parsePids = (s: string | undefined): Pid[] => {
  try {
    const v = JSON.parse(s ?? '[]')
    return Array.isArray(v) ? (v as Pid[]).filter(x => typeof x?.pid === 'number') : []
  } catch {
    return []
  }
}

// 彈窗的選項：每個視窗都有「取消」；沒有快捷選項時放一個提示（引擎的選項至少要 2 個）
export const askOptions = (p: Preset): string[] => {
  const q = p.quick.filter(x => x !== OPT_CANCEL && x !== OPT_TYPE).slice(0, 3)
  return q.length === 0 ? [OPT_TYPE, OPT_CANCEL] : [...q, OPT_CANCEL]
}

// ── Windows 的程序：只認自己這個工作開的那一串（cmd → node → codex），絕不用名字亂殺 ──
export type Proc = { pid: number; ppid: number; name: string; cmd: string; t: number }

export const PS_LIST =
  "Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'cmd.exe','node.exe','codex.exe' } | ForEach-Object { [pscustomobject]@{ p = [int]$_.ProcessId; pp = [int]$_.ParentProcessId; n = [string]$_.Name; c = [string]$_.CommandLine; t = [DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds() } } | ConvertTo-Json -Compress"

export const parseProcs = (raw: string): Proc[] | null => {
  try {
    const v = JSON.parse(raw.trim() === '' ? '[]' : raw)
    const list: any[] = Array.isArray(v) ? v : [v]
    return list
      .filter(x => x && typeof x.p === 'number')
      .map(x => ({ pid: x.p as number, ppid: Number(x.pp ?? 0), name: String(x.n ?? ''), cmd: String(x.c ?? ''), t: Number(x.t ?? 0) }))
  } catch {
    return null
  }
}

// 我們開的 Codex 命令列一定有「exec」和「--skip-git-repo-check」；Codex 桌面版的 app-server 沒有
const isOurs = (p: Proc): boolean => /\bexec\b/.test(p.cmd) && p.cmd.includes('--skip-git-repo-check')

// 這個視窗開的 Codex 工作程序裡，最上層的那些（父程序不是另一個 Codex 工作程序）
export const jobRoots = (procs: Proc[]): Proc[] => {
  const ours = procs.filter(isOurs)
  const ourPids = new Set(ours.map(p => p.pid))
  return ours.filter(p => !ourPids.has(p.ppid))
}

// 啟動時認自己的程序：啟動前 1 秒到後 5 秒內建立、還沒被別的工作認走的最上層 Codex 程序，剛好一個才認
export const pickOwnRoot = (procs: Proc[], spawnAt: number, taken: Set<number>): Pid[] => {
  const c = jobRoots(procs).filter(p => p.t - spawnAt >= -1000 && p.t - spawnAt <= 5000 && !taken.has(p.pid))
  const r = c.length === 1 ? c[0] : undefined
  return r === undefined ? [] : [{ pid: r.pid, name: r.name, t: r.t }]
}

// 記下的自己程序現在還在的（編號、名稱、建立時間都一樣），連同它們的子程序；最上層不在了，記下的子程序照樣認得
export const ownTree = (own: Pid[], procs: Proc[]): Pid[] => {
  const out = new Map<number, Pid>()
  for (const r of stillSame(own, procs)) for (const x of withChildren(r, procs)) out.set(x.pid, x)
  return [...out.values()]
}

// 一個程序，連同它底下所有的子程序
export const withChildren = (root: Pid, procs: Proc[]): Pid[] => {
  const out: Pid[] = [{ pid: root.pid, name: root.name, t: root.t }]
  const seen = new Set<number>([root.pid])
  for (let i = 0; i < out.length; i++) {
    const cur = out[i]
    if (cur === undefined) break
    for (const p of procs) {
      if (p.ppid === cur.pid && !seen.has(p.pid)) {
        seen.add(p.pid)
        out.push({ pid: p.pid, name: p.name, t: p.t })
      }
    }
  }
  return out
}

export const notInstalledMessage = (f: { os: string; node: string; npm: string }): string =>
  `Codex 按鈕偵測到這台電腦可能沒裝 Codex（系統：${f.os}；Node：${f.node || '找不到'}；npm：${f.npm || '找不到'}；Codex：找不到）。請一步步帶我確認並安裝：先請我用終端機自己檢查（偵測可能誤判，桌面版看到的環境變數不一定和終端機一樣），一次只給一步，等我貼結果再往下。Windows 要用 npm.cmd 和 codex.cmd（PowerShell 會擋 .ps1 指令碼）；Codex 第一次執行要在 git 專案裡，或加 --skip-git-repo-check；裝完要關掉 PowerShell 重開。請不要叫我貼含網址或信箱的登入輸出。`

// ── 偵測：Node、npm、Codex（不花任何 token）──
type Found = { launcher: string[]; out: string }

async function tryRun($: any, cwd: string, candidates: string[][], tail: string[]): Promise<Found | null> {
  for (const c of candidates) {
    try {
      const r = await $.process.run([...c, ...tail], { cwd, timeoutMs: 15000 })
      if (r.exitCode === 0 && String(r.stdout).trim() !== '') {
        return { launcher: c, out: String(r.stdout).trim().split('\n')[0] ?? '' }
      }
    } catch {
      // 這個執行方式不行，試下一個
    }
  }
  return null
}

async function probe($: any, cwd: string): Promise<{ codex: Found | null; node: string; npm: string }> {
  const codex = await tryRun($, cwd, launcherCandidates(), ['--version'])
  const node = await tryRun($, cwd, [['node'], ['cmd', '/c', 'node']], ['--version'])
  const npm = await tryRun($, cwd, [['npm'], ['npm.cmd'], ['cmd', '/c', 'npm']], ['--version'])
  return { codex, node: node?.out ?? '', npm: npm?.out ?? '' }
}

// 某個專案（清單的 key）的回答檔資料夾，在外掛自己的資料夾底下；拿不到就回傳 null
async function answerDir($: any, project: string): Promise<string | null> {
  try {
    const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
    return data ? `${String(data).replace(/\\/g, '/')}/answers/${projectDirName(project)}` : null
  } catch {
    return null
  }
}

let persistWarned = false

// 存不了就提醒一次，不影響工作本身
function warnPersist($: any): void {
  if (persistWarned) return
  persistWarned = true
  $.ui.toast('沒辦法保存工作清單，重開 Claude Code 後清單會不見（Codex 的對話檔不受影響）。')
}

async function saveJob($: any, j: Job): Promise<void> {
  if (j.project === undefined) return
  try {
    await $.store.set(storeKey(j), storedJob(j))
  } catch {
    warnPersist($)
  }
}

async function patchJob($: any, id: string, patch: Partial<Job>): Promise<void> {
  await update($, jobsA, v => JSON.stringify(parseJobs(v).map(j => (j.id === id ? { ...j, ...patch } : j))))
  const j = await getJob($, id)
  if (j !== undefined) await saveJob($, j)
}

async function getJob($: any, id: string): Promise<Job | undefined> {
  return parseJobs(await read($, jobsA)).find(j => j.id === id)
}

// 唯一會刪回答檔的地方：只刪你按移除的那幾筆自己的檔案。Codex 的對話檔不動。回傳移不掉的筆數
async function removeJobs($: any, ids: Set<string>): Promise<number> {
  const targets = parseJobs(await read($, jobsA)).filter(j => ids.has(j.id) && clearable(j))
  const gone = new Set<string>()
  for (const j of targets) {
    try {
      if (j.project !== undefined) await $.store.delete(storeKey(j))
    } catch {
      continue
    }
    for (const a of parseAnswers(j.answers)) {
      try {
        await $.fs.remove(a.file)
      } catch {
        // 本來就不在
      }
    }
    gone.add(j.id)
  }
  await update($, jobsA, v => JSON.stringify(parseJobs(v).filter(j => !gone.has(j.id))))
  return targets.length - gone.size
}

const handles = new Map<string, { cancelled: boolean; stop: () => Promise<void> }>()

// 測試用：在非 Windows 的機器上模擬 Windows 的程序處理
export const flags = { win: false }

// 重開或重新載入後，還標著「執行中」卻沒有程序在追蹤的工作：標成已中斷，並查一次程序還在不在
let reconciling: Promise<void> | null = null

// 同一時間只對帳一次；同時有人要求時等同一份結果
function reconcileJobs($: any, cwd: string): Promise<void> {
  if (reconciling === null) {
    reconciling = reconcileOnce($, cwd).finally(() => {
      reconciling = null
    })
  }
  return reconciling
}

async function reconcileOnce($: any, cwd: string): Promise<void> {
  const stale = parseJobs(await read($, jobsA)).filter(j => (j.status === 'running' || j.status === 'stopping') && !handles.has(j.id))
  if (stale.length === 0) return
  const now = await $.clock.now()
  const win = flags.win || isWindows(cwd)
  const procs = win ? await listProcs($, cwd) : null
  for (const j of stale) {
    // Codex 做完才會寫回答檔：有內容就是做完了，只是來不及記下
    if ((await lastAnswer($, j)) !== '') {
      await patchJob($, j.id, { status: 'done', endedAt: now, verify: '', pids: '[]', result: '', hasAnswer: true })
      continue
    }
    const own = parsePids(j.own)
    let tree: Pid[] = []
    let verify = 'unknown'
    // 只認啟動時記下的自己程序；沒記下（認不出來）就標「無法確認」，不用啟動時間去推，免得把別的工作算成它的
    if (procs !== null && own.length > 0) {
      tree = ownTree(own, procs)
      verify = tree.length > 0 ? 'residual' : 'ok'
    }
    await patchJob($, j.id, {
      status: 'cancelled',
      endedAt: now,
      verify,
      pids: JSON.stringify(tree),
      result: j.result || '（重開或重新載入，這個工作已中斷）',
    })
  }
}

async function lastAnswer($: any, j: Job): Promise<string> {
  const ref = parseAnswers(j.answers).at(-1)
  if (ref === undefined) return ''
  try {
    return String(await $.fs.read(ref.file)).trim()
  } catch {
    return ''
  }
}

// 舊版把一個資料夾的清單整包存在一格：拆成一筆一格，全部寫成功才刪掉舊的那格
async function migrateList($: any, key: string): Promise<void> {
  try {
    const old = await $.store.get(key)
    if (!Array.isArray(old)) return
    const have = new Set<string>(await $.store.keys())
    for (const j of forProject(parseJobs(JSON.stringify(old)), key)) {
      const job = { ...j, project: key }
      if (!have.has(storeKey(job))) await $.store.set(storeKey(job), storedJob(job))
    }
    await $.store.delete(key)
  } catch {
    warnPersist($)
  }
}

// 載入這個專案保存的工作清單，和目前工作階段的合併（別的專案、正在跑的工作留著不動）
async function loadSavedJobs($: any, key: string): Promise<void> {
  await migrateList($, key)
  const saved: unknown[] = []
  let complete = true
  try {
    const prefix = storePrefix(key)
    for (const k of (await $.store.keys()) as string[]) {
      if (k.startsWith(prefix)) saved.push(await $.store.get(k))
    }
  } catch {
    complete = false
  }
  const jobs = forProject(parseJobs(JSON.stringify(saved)), key)
  await update($, jobsA, v => JSON.stringify(mergeJobs(parseJobs(v), jobs, key, id => handles.has(id), complete && !persistWarned)))
}

async function loadPresets($: any): Promise<void> {
  let raw = ''
  try {
    raw = await $.fs.read(`${$.plugin.root}/presets.json`)
  } catch {
    raw = ''
  }
  await update($, presetsA, () => JSON.stringify({ presets: parsePresets(raw), models: parseModels(raw) }))
}

async function notInstalled($: any, cwd: string, p: { node: string; npm: string }): Promise<void> {
  const os = isWindows(cwd) ? 'Windows' : '非 Windows（macOS 或 Linux）'
  let choice: string
  try {
    choice = await $.ui.ask('這台電腦好像還沒裝 Codex。要不要讓 Claude 一步步帶你檢查並安裝？', {
      options: [OPT_GUIDE, OPT_NO],
      header: 'Codex',
    })
  } catch {
    return
  }
  if (choice === OPT_NO) return
  const facts = notInstalledMessage({ os, node: p.node, npm: p.npm })
  const text = choice === OPT_GUIDE ? facts : `${choice}\n\n（${facts.split('。')[0]}。偵測可能誤判。）`
  await $.prompt.submit({ text, asUser: true })
}

let probing = false

async function openCodex($: any): Promise<void> {
  if (probing) return
  probing = true
  try {
    // 開關式：視窗開著時再按一次就收起
    if (await read($, open)) {
      await update($, open, () => false)
      return
    }
    const cwd: string = await $.session.root()
    const p = await probe($, cwd)
    if (p.codex !== null) {
      const found = p.codex
      await update($, launcher, () => JSON.stringify(found.launcher))
      await update($, info, () => found.out)
      await loadPresets($)
      await loadSavedJobs($, projectKey(cwd))
      await reconcileJobs($, cwd)
      await update($, showAllA, () => false)
      await update($, open, () => true)
      return
    }
    await update($, open, () => false)
    await notInstalled($, cwd, p)
  } finally {
    probing = false
  }
}

// ── 程序：列出、結束、確認 ──
async function listProcs($: any, cwd: string): Promise<Proc[] | null> {
  try {
    const r = await $.process.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', PS_LIST], { cwd, timeoutMs: 20000 })
    if (r.exitCode !== 0) return null
    return parseProcs(String(r.stdout))
  } catch {
    return null
  }
}

async function killPids($: any, cwd: string, pids: number[]): Promise<void> {
  for (const pid of pids) {
    try {
      // 結束這個程序和它底下所有的子程序；程序已經不在時會回傳錯誤，不用管
      await $.process.run(['taskkill', '/PID', String(pid), '/T', '/F'], { cwd, timeoutMs: 15000 })
    } catch {
      // 已經結束
    }
  }
}

type Ended = { verify: string; left: Pid[] }

type EndOpts = {
  own: Pid[] // 啟動時記下的自己程序
  known: Pid[] // 之前列給你看過的殘留程序
  afterKill?: () => Promise<void>
}

// 先找出這個工作的程序，結束它們，再重新查一次確認真的不在了
async function endTree($: any, cwd: string, o: EndOpts): Promise<Ended> {
  const wrap = async () => {
    if (o.afterKill !== undefined) await o.afterKill()
  }
  const before = await listProcs($, cwd)
  if (before === null) {
    await wrap()
    return { verify: 'unknown', left: [] }
  }
  // 不知道哪些是它的程序（啟動時沒認出來）：不用時間去猜，一個都不殺，只收尾讀取迴圈，結果是「無法確認」
  if (o.own.length === 0 && o.known.length === 0) {
    await wrap()
    return { verify: 'unknown', left: [] }
  }
  const tree = new Map<number, Pid>()
  for (const x of [...ownTree(o.own, before), ...stillSame(o.known, before)]) tree.set(x.pid, x)
  if (tree.size === 0) {
    await wrap()
    // 舊紀錄沒有建立時間、同號程序還在：認不出是不是同一個
    const unsure = [...o.own, ...o.known].some(k => k.t === undefined && before.some(p => p.pid === k.pid))
    return { verify: unsure ? 'unknown' : 'ok', left: [] }
  }
  await killPids($, cwd, [...tree.keys()])
  await wrap()
  for (let i = 0; i < 6; i++) {
    await $.clock.sleep(500)
    const now = await listProcs($, cwd)
    if (now === null) return { verify: 'unknown', left: [] }
    // 編號會被重複使用：名字和建立時間都一樣才算還在
    const left = [...tree.values()].filter(x => now.some(p => p.pid === x.pid && p.name === x.name && (x.t === undefined || p.t === x.t)))
    if (left.length === 0) return { verify: 'ok', left: [] }
    if (i === 5) return { verify: 'residual', left }
  }
  return { verify: 'unknown', left: [] }
}

// ── 提交與執行 ──
type Start = { title: string; presetId: string; sandbox: string; text: string; resumeId: string; parentId: string; reuseId?: string }

// 提交後 20 秒還沒有任何輸出：明講，不要讓人以為正常
async function noReplyCheck($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j !== undefined && j.status === 'running' && (j.firstOutputAt ?? 0) === 0) await patchJob($, id, { noReply: true })
}

// 被訊號結束、或結束代碼不是 0 就是失敗；拿不到結束代碼但已經有答案時，不當成失敗
export const endedBadly = (r: { failed: string; signal: string; code: number | null; answer: string }): boolean =>
  r.failed !== '' || r.signal !== '' || (r.code !== null && r.code !== 0) || (r.code === null && r.answer === '')

// 按了終止，但 Codex 在被結束之前就自己正常做完了：算完成，不算終止
export const finalStatus = (r: { cancelled: boolean; natural: boolean; bad: boolean }): string =>
  r.cancelled && (r.bad || !r.natural) ? 'cancelled' : r.bad ? 'error' : 'done'

// 啟動後記下自己那串程序的最上層，之後終止只結束它（Windows；引擎的 spawn 不給程序編號，所以從程序清單認）
async function captureOwn($: any, id: string, cwd: string, spawnAt: number): Promise<void> {
  if (!(flags.win || isWindows(cwd))) return
  const j = await getJob($, id)
  if (j === undefined || j.status !== 'running') return
  const procs = await listProcs($, cwd)
  if (procs === null) return
  const known = parsePids(j.own)
  let root: Pid | undefined
  if (known.length > 0) {
    // 已經認過最上層：這次把它底下的子程序也記下來（重新載入時最上層會先被結束，子程序要靠這份紀錄才認得）
    root = stillSame(known.slice(0, 1), procs)[0]
  } else {
    // 別的工作已經認走的程序不能再認
    const taken = new Set(
      parseJobs(await read($, jobsA))
        .filter(x => x.id !== id)
        .flatMap(x => parsePids(x.own).map(p => p.pid)),
    )
    root = pickOwnRoot(procs, spawnAt, taken)[0]
  }
  if (root === undefined) return
  // 最上層放第一個；之前記過、現在還在的也留著
  const tree = new Map<number, Pid>()
  for (const x of [root, ...withChildren(root, procs), ...stillSame(known, procs)]) tree.set(x.pid, x)
  const now = await getJob($, id)
  if (now !== undefined && now.status === 'running' && now.startedAt === j.startedAt) await patchJob($, id, { own: JSON.stringify([...tree.values()]) })
}

async function runJob($: any, id: string, argv: string[], cwd: string, input: string, outFile: string): Promise<void> {
  let out = ''
  let code: number | null = null
  let failed = ''
  let signal = ''
  let sid = '' // 對話編號：只認第一次抓到的（開頭那一段）；之後輸出裡的同樣字樣是 Codex 讀到的內容
  let natural = false // 串流自己結束（不是被我們中途停下）
  const h = { cancelled: false, stop: async () => {} }
  handles.set(id, h)
  // 同一筆工作按了「繼續／補充」後，控制代碼會換成新的一輪；舊的這一輪之後不能再動它
  const mine = () => handles.get(id) === h
  const timer = $.clock.after(20000, () => {
    if (mine()) void noReplyCheck($, id)
  })
  const spawnAt: number = await $.clock.now()
  const capture = $.clock.after(1500, () => {
    if (mine()) void captureOwn($, id, cwd, spawnAt)
  })
  try {
    const it = $.process.spawn({ argv, cwd, input })[Symbol.asyncIterator]()
    h.stop = async () => {
      try {
        await it.return?.()
      } catch {
        // 已經結束
      }
    }
    let gotOutput = false
    for (;;) {
      const r = await it.next()
      if (r.done) {
        natural = true
        // 引擎把結束代碼放在串流結束時的回傳值（不是一段輸出）
        const end = r.value
        if (end !== undefined && end !== null && typeof end.code === 'number') code = end.code
        if (typeof end?.signal === 'string') signal = end.signal
        break
      }
      const v = r.value
      if (typeof v.text === 'string') {
        if (!gotOutput) {
          gotOutput = true
          timer.cancel()
          if (mine()) {
            await patchJob($, id, { firstOutputAt: await $.clock.now(), noReply: false })
            void captureOwn($, id, cwd, spawnAt) // 已經有輸出，程序一定在了；1.5 秒那次沒認到就再認一次
          }
        }
        // 輸出只拿來找對話編號和失敗原因：留後段就好（回答在回答檔裡，完整不截斷）
        const joined = out + v.text
        if (sid === '') {
          sid = extractSession(joined)
          if (sid !== '' && mine()) await patchJob($, id, { sessionId: sid })
        }
        out = joined.slice(-20000)
      } else if (v.code !== undefined) {
        code = v.code
      }
      if (h.cancelled) break
    }
  } catch (err) {
    failed = String(err).slice(0, 300)
  }
  timer.cancel()
  capture.cancel()
  // 這筆工作已經換成新的一輪（繼續／補充）：不刪新一輪的控制代碼，也不改它的狀態與結果
  if (!mine()) return
  handles.delete(id)
  // Codex 用 -o 把最後的回答寫進回答檔；沒寫（失敗、被終止）就是空的
  let answer = ''
  try {
    answer = String(await $.fs.read(outFile)).trim()
  } catch {
    answer = ''
  }
  const bad = endedBadly({ failed, signal, code, answer })
  // 只有串流自己結束、而且結束代碼明確是 0，才算「在終止前就做完了」
  const status = finalStatus({ cancelled: h.cancelled, natural: natural && code === 0, bad })
  // result 只放失敗原因（回答本身在回答檔）
  const reason =
    status !== 'error'
      ? ''
      : signal !== ''
        ? `工作被中斷（${signal}）${answer === '' ? '，沒有留下回答。' : '，上面是中斷前留下的回答，可能不完整。'}`
        : failed || out.slice(-1500) || '（沒有輸出）'
  const patch: Partial<Job> = { status, endedAt: await $.clock.now(), result: reason }
  if (sid !== '') patch.sessionId = sid
  if (answer !== '') patch.hasAnswer = true
  await patchJob($, id, patch)
  if (status !== 'cancelled') {
    const j = await getJob($, id)
    $.ui.toast(`Codex 工作${status === 'done' ? '完成' : '失敗'}：${j === undefined ? '' : jobLabel(j)}。按「查看結果」或「貼對話框」取用結果。`)
  }
}

// 取得某個工作的完整結果：每一次的回答檔依序接起來；最新這次失敗的話，把失敗原因接在後面
async function loadResult($: any, j: Job): Promise<{ text: string; why: string }> {
  const refs = parseAnswers(j.answers)
  const reason = j.status === 'error' ? (j.result ?? '') : ''
  if (refs.length === 0) return reason !== '' ? { text: reason, why: '' } : { text: '', why: OLD_JOB }
  const list: Round[] = []
  for (const r of refs) {
    let text = ''
    try {
      text = String(await $.fs.read(r.file)).trim()
    } catch {
      text = '（這一次的回答檔不見了）'
    }
    const last = r === refs[refs.length - 1]
    if (last && reason !== '') text = text === '' ? `（這一次失敗：${reason}）` : `${text}\n\n（這一次失敗：${reason}）`
    if (last && j.status === 'cancelled' && text === '') text = '（這一次被中斷，沒有留下回答）'
    if (text !== '') list.push({ n: r.n, text })
  }
  return list.length > 0 ? { text: joinRounds(list), why: '' } : { text: '', why: 'Codex 這次沒有留下回答。' }
}

// 桌面版面板文字太長會被截掉（約 6000 字），所以分頁顯示
const PAGE_SIZE = 3000

// 「查看結果」：在面板顯示完整原文（和「教學」一樣），不進對話，不花 token
async function openResult($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined) return
  const got = await loadResult($, j)
  if (got.text === '') {
    $.ui.toast(got.why)
    return
  }
  await update($, viewer, () => `【${jobLabel(j)}｜${runLabel(j.model ?? '', j.effort ?? 'high')}｜${fmtTime(j.startedAt)}】\n\n${got.text}`)
  await update($, pageA, () => 0)
  await $.ui.open({ id: RESULT_PANE, title: 'Codex 結果' })
}

// 「貼對話框」：填進輸入框（前面加「只閱讀、3 句重點、等我回覆」），你按送出後 Claude 才會讀
async function pasteToPrompt($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined) return
  const got = await loadResult($, j)
  if (got.text === '') {
    $.ui.toast(got.why)
    return
  }
  const r = await $.prompt.fill({ text: handoffText(got.text) })
  if (r?.isFilled === false) {
    $.ui.toast('沒辦法填進輸入框（可能有視窗開著）。關掉視窗後再按一次。')
    return
  }
  $.ui.toast(got.text.length > 8000 ? `已貼進輸入框。這份約 ${got.text.length} 字，送出後 Claude 會讀全文，會花 token；只想看請用「查看結果」。` : '已貼進輸入框，按 Enter 送出。')
}

async function startJob($: any, cwd: string, s: Start): Promise<void> {
  let l: string[] = []
  try {
    l = JSON.parse(await read($, launcher))
  } catch {
    l = []
  }
  if (l.length === 0) {
    $.ui.toast('找不到 Codex，請先按 Codex 重新檢查。')
    return
  }
  const now = await $.clock.now()
  const model = await read($, modelA)
  const effort = await read($, effortA)
  const project = projectKey(cwd)
  if (s.reuseId === undefined && listFull(parseJobs(await read($, jobsA)), project)) {
    $.ui.toast(LIST_FULL)
    return
  }
  const dir = await answerDir($, project)
  if (dir === null) {
    $.ui.toast('沒辦法建立存放回答的資料夾，沒有開始。')
    return
  }
  // 回答檔先建好（空的）：資料夾一併建立；Codex 做完會把最後的回答寫進來，失敗或被終止就維持空的
  const prepare = async (file: string): Promise<boolean> => {
    try {
      await $.fs.write(file, '')
      return true
    } catch {
      $.ui.toast('沒辦法建立回答檔，沒有開始。')
      return false
    }
  }
  if (s.reuseId !== undefined) {
    // 繼續／補充：沿用同一筆工作（不新增），次數加一；之前的回答檔不動
    const old = await getJob($, s.reuseId)
    if (old === undefined) return
    const round = (old.round ?? 1) + 1
    const file = `${dir}/${old.id}-r${round}.md`
    if (!(await prepare(file))) return
    await patchJob($, old.id, {
      status: 'running',
      startedAt: now,
      endedAt: 0,
      result: '',
      firstOutputAt: 0,
      noReply: false,
      verify: '',
      pids: '[]',
      own: '[]',
      model,
      effort,
      round,
      hasAnswer: old.hasAnswer === true || old.status === 'done',
      // 每一次一個回答檔，新的接在後面（之前的不動）
      answers: JSON.stringify([...parseAnswers(old.answers), { n: round, file }]),
    })
    $.ui.toast('已提交給 Codex，等待回應…')
    void runJob($, old.id, buildArgs(l, s.sandbox, s.resumeId, model, effort, file), cwd, s.text, file)
    return
  }
  const id = 'j' + String(now)
  const file = `${dir}/${id}-r1.md`
  if (!(await prepare(file))) return
  const job: Job = {
    id,
    title: s.title,
    presetId: s.presetId,
    model,
    effort,
    sandbox: s.sandbox,
    status: 'running',
    startedAt: now,
    endedAt: 0,
    sessionId: s.resumeId,
    result: '',
    parentId: s.parentId,
    firstOutputAt: 0,
    noReply: false,
    verify: '',
    pids: '[]',
    own: '[]',
    answers: JSON.stringify([{ n: 1, file }]),
    project,
  }
  await saveJob($, job)
  await update($, jobsA, v => JSON.stringify(byNewest([job, ...parseJobs(v)])))
  $.ui.toast('已提交給 Codex，等待回應…')
  void runJob($, id, buildArgs(l, s.sandbox, s.resumeId, model, effort, file), cwd, s.text, file)
}

// 按「確定」：用已選的功能、模型與強度，依序跳出選項視窗；每一個視窗都能取消
async function confirmSelected($: any): Promise<void> {
  const id = await read($, selected)
  if (id === '') {
    $.ui.toast('請先選一個功能，再按「確定」。')
    return
  }
  const presets = parsePresets(await read($, presetsA))
  const p = presets.find(x => x.id === id)
  if (p === undefined) {
    $.ui.toast('找不到這個功能，請重新選一個。')
    return
  }
  // 先看清單滿了沒，不要等你打完內容才擋下
  const cwd: string = await $.session.root()
  await loadSavedJobs($, projectKey(cwd))
  if (listFull(parseJobs(await read($, jobsA)), projectKey(cwd))) {
    $.ui.toast(LIST_FULL)
    return
  }
  let text: string
  try {
    text = await $.ui.ask(p.ask, { options: askOptions(p), header: p.label.slice(0, 12) })
  } catch {
    return
  }
  if (text === OPT_CANCEL || text.trim() === '') return
  if (text === OPT_TYPE) {
    $.ui.toast('請在視窗最下面的「其他」輸入內容，不要選上面的提示。')
    return
  }
  const warning = confirmText(p)
  if (warning !== null) {
    let ok: string
    try {
      ok = await $.ui.ask(`「${clip(text, 200)}」\n${warning}`, { options: [OPT_OK, OPT_CANCEL], header: '確認' })
    } catch {
      return
    }
    if (ok !== OPT_OK) return
  }
  const finalText = p.expand?.[text] ?? text
  await startJob($, cwd, { title: p.label, presetId: p.id, sandbox: p.sandbox, text: fillTemplate(p.template, finalText), resumeId: '', parentId: '' })
}

// 終止：結束整串程序、重新確認，再依選擇保留或移除
async function stopJob($: any, id: string, remove: boolean): Promise<void> {
  // 等你在確認視窗選擇時，工作可能已經自己做完：動手前重新看一次，做完了就什麼都不動
  const j = await getJob($, id)
  if (j === undefined) return
  if (j.status !== 'running') {
    $.ui.toast(j.status === 'done' || j.status === 'error' ? '這個工作在你選擇時已經做完了，沒有終止任何東西，結果保留。' : '這個工作已經不在執行中，沒有終止任何東西。')
    return
  }
  const h = handles.get(id)
  const cwd: string = await $.session.root()
  if (h === undefined) {
    // 沒在追蹤（重開或重新載入過）：不用時間去猜程序，改成對帳；有殘留就列出來，交給「強制結束」
    await reconcileJobs($, cwd)
    const after = await getJob($, id)
    $.ui.toast(
      after?.status === 'done'
        ? '這個工作其實已經做完了，結果保留。'
        : after?.verify === 'residual'
        ? '這個工作已經中斷（重新載入過）。還有它的程序沒結束，確認清單後按「強制結束」。'
        : after?.verify === 'ok'
          ? '這個工作已經中斷（重新載入過），程序都已結束。'
          : '這個工作已經中斷（重新載入過），沒辦法確認它的程序，沒有結束任何東西。',
    )
    return
  }
  h.cancelled = true
  await patchJob($, id, { status: 'stopping' })
  const win = flags.win || isWindows(cwd)
  // 讓讀取輸出的迴圈收尾；不能無限等（孫程序還握著輸出時，這裡會卡很久）
  let finished = false
  const wrapUp = async (): Promise<void> => {
    await Promise.race([
      h.stop().then(() => {
        finished = true
      }),
      $.clock.sleep(3000),
    ])
  }
  let verify = 'unknown'
  let left: Pid[] = []
  if (win) {
    // 結束啟動時記下的自己那串程序，收尾，再重新查一次有沒有殘留；沒記下就不猜、結果是「無法確認」
    const r = await endTree($, cwd, { own: parsePids(j.own), known: [], afterKill: wrapUp })
    verify = r.verify
    left = r.left
  } else {
    await wrapUp()
    if (finished) verify = 'ok'
  }
  // 終止的過程中它自己正常做完了：保留「完成」與結果，不改成已終止
  const after = await getJob($, id)
  if (after !== undefined && (after.status === 'done' || after.status === 'error')) {
    $.ui.toast('這個工作在終止前已經自己做完了，結果保留。')
    return
  }
  await patchJob($, id, { status: 'cancelled', endedAt: await $.clock.now(), verify, pids: JSON.stringify(left) })
  if (verify === 'residual') {
    $.ui.toast('已終止，但還有程序沒結束。到 Codex 視窗按「強制結束」。')
    return
  }
  $.ui.toast(verify === 'ok' ? '已確認結束。' : '已終止，但無法確認程序是否都結束。')
  if (remove && verify === 'ok') await askRemove($, id)
  else if (remove) $.ui.toast('沒辦法確認已經結束，工作和對話檔都保留。')
}

// 可以從清單清掉的：已經結束，而且沒有殘留程序
export const clearable = (j: { status: string; verify?: string }): boolean =>
  j.status !== 'running' && j.status !== 'stopping' && !(j.status === 'cancelled' && j.verify === 'residual')

const REMOVE_NOTE = '回答檔會一起刪掉，不能復原；Codex 的對話檔不受影響。'

async function askRemove($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined) return
  if (j.status === 'running' || j.status === 'stopping') return
  if (j.status === 'cancelled' && j.verify === 'residual') {
    $.ui.toast('還有程序沒結束，先按「強制結束」再移除。')
    return
  }
  const unsure = j.status === 'cancelled' && j.verify !== 'ok' ? '沒辦法確認這個工作的程序已經結束。' : ''
  let choice: string
  try {
    choice = await $.ui.ask(`移除「${jobLabel(j)}」（${fmtTime(j.startedAt)}）？${unsure}\n${REMOVE_NOTE}`, { options: [OPT_REMOVE, OPT_CANCEL], header: '移除' })
  } catch {
    return
  }
  if (choice !== OPT_REMOVE) return
  if ((await removeJobs($, new Set([id]))) > 0) $.ui.toast('沒辦法從清單移除，請再試一次。')
}

async function askStop($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined) return
  if (j.status === 'stopping') return
  let choice: string
  try {
    choice = await $.ui.ask(`終止「${j.title}」？`, { options: [OPT_STOP_KEEP, OPT_STOP_DROP, OPT_CANCEL], header: '終止' })
  } catch {
    return
  }
  if (choice === OPT_STOP_KEEP) await stopJob($, id, false)
  else if (choice === OPT_STOP_DROP) await stopJob($, id, true)
}

async function forceJob($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined) return
  const left = parsePids(j.pids)
  if (left.length === 0) return
  let choice: string
  try {
    choice = await $.ui.ask(`這些程序沒有結束：\n${left.map(x => `${x.name}（PID ${x.pid}）`).join('\n')}\n要強制結束它們嗎？`, {
      options: [OPT_FORCE, OPT_CANCEL],
      header: '強制結束',
    })
  } catch {
    return
  }
  if (choice !== OPT_FORCE) return
  const cwd: string = await $.session.root()
  // 只結束上面列給你看過的那幾個（編號、名稱、建立時間都要一樣），不再用時間另外推
  const r = await endTree($, cwd, { own: [], known: left })
  await patchJob($, id, { verify: r.verify, pids: JSON.stringify(r.left) })
  $.ui.toast(r.verify === 'ok' ? '已確認結束。' : r.verify === 'residual' ? '還是有程序沒結束，請看教學的手動處理。' : '已送出結束，但無法確認。')
}

async function clearFinished($: any): Promise<void> {
  const key = projectKey(await $.session.root())
  const done = forProject(parseJobs(await read($, jobsA)), key).filter(clearable)
  if (done.length === 0) return
  let choice: string
  try {
    choice = await $.ui.ask(`清除 ${done.length} 筆已結束的工作？\n${REMOVE_NOTE}`, { options: [OPT_CLEAR, OPT_CANCEL], header: '清除' })
  } catch {
    return
  }
  if (choice !== OPT_CLEAR) return
  // 只清掉確認視窗裡算到的那幾筆；等你回答時才做完的不動
  const failed = await removeJobs($, new Set(done.map(j => j.id)))
  if (failed > 0) $.ui.toast(`${failed} 筆沒辦法移除，仍留在清單。`)
}

async function continueJob($: any, id: string): Promise<void> {
  const j = await getJob($, id)
  if (j === undefined || j.sessionId === '') {
    $.ui.toast('這個工作沒有可以接續的對話。')
    return
  }
  if (j.status === 'running' || j.status === 'stopping') {
    $.ui.toast('還在執行中。要補充請先按「終止」。')
    return
  }
  // 上一次沒停乾淨：還有它的程序在跑時再開一個，會有兩個 Codex 同時處理
  if (j.status === 'cancelled' && j.verify === 'residual') {
    $.ui.toast('上一次還有程序沒結束。先按「強制結束」，確認都結束了再繼續。')
    return
  }
  if (j.status === 'cancelled' && j.verify !== 'ok') {
    let go: string
    try {
      go = await $.ui.ask(
        `沒辦法確認上一次的 Codex 已經完全結束。可能還有它在跑，繼續的話兩個會同時處理${j.sandbox !== 'read-only' ? '（會改檔的工作可能互相覆蓋）' : ''}。確定要繼續嗎？`,
        { options: [OPT_OK_CONTINUE, OPT_CANCEL], header: '可能還在跑' },
      )
    } catch {
      return
    }
    if (go !== OPT_OK_CONTINUE) return
  }
  let text: string
  try {
    text = await $.ui.ask('要補充什麼？在「其他」直接打字；沒有要補充就選「直接繼續」', { options: [OPT_CONTINUE, OPT_CANCEL], header: '繼續／補充' })
  } catch {
    return
  }
  if (text === OPT_CANCEL || text.trim() === '') return
  const prompt = text === OPT_CONTINUE ? '請接續上一次的工作，繼續完成。' : text
  // 會改檔的工作，接續時也要再確認一次
  if (j.sandbox !== 'read-only') {
    let ok: string
    try {
      ok = await $.ui.ask(`「${clip(prompt, 200)}」\nCodex 會直接修改這個資料夾裡的檔案，建議先備份。確定嗎？`, { options: [OPT_OK, OPT_CANCEL], header: '確認' })
    } catch {
      return
    }
    if (ok !== OPT_OK) return
  }
  // 回答視窗的期間狀態可能變了（例如又被別處啟動、或查到有殘留）：開始前再看一次
  const now = await getJob($, id)
  if (now === undefined || now.status === 'running' || now.status === 'stopping' || (now.status === 'cancelled' && now.verify === 'residual')) {
    $.ui.toast('這個工作的狀態變了（還在執行或有程序沒結束），沒有開始。')
    return
  }
  const cwd: string = await $.session.root()
  await startJob($, cwd, { title: j.title, presetId: j.presetId, sandbox: j.sandbox, text: prompt, resumeId: j.sessionId, parentId: j.id, reuseId: j.id })
}

async function openTutorial($: any): Promise<void> {
  let text: string
  try {
    text = await $.fs.read(`${$.plugin.root}/教學.md`)
  } catch {
    text = '找不到教學檔案（教學.md）。'
  }
  await update($, tutorial, () => clip(text, 20000))
  await $.ui.open({ id: TUTORIAL_PANE, title: 'Codex 教學' })
}

// Codex 視窗本體（沒打開回傳 null）。一般畫在自己那一列；和 project-actions 併排時由排版那層畫
async function drawWindow($: any, e: any): Promise<any> {
  const isOpen = await read($, open)
  const { Box, Text, Button } = $.ui.resolve(e)

  let window = null
  if (isOpen) {
    const model = await read($, modelA)
    const effort = await read($, effortA)
    const stored = await read($, presetsA)
    const models = parseModels(stored)
    const version = await read($, info)
    const presets = parsePresets(await read($, presetsA))
    let key = ''
    try {
      key = projectKey(await $.session.root())
    } catch {
      key = ''
    }
    const all = parseJobs(await read($, jobsA))
    const jobs = byNewest(key === '' ? all : forProject(all, key))
    const showAll = await read($, showAllA)
    const shown = showAll ? jobs : keepJobs(jobs, SHOWN)
    const sel = await read($, selected)
    const hasFinished = jobs.some(clearable)

    window = (
      <Box flexDirection="column" borderStyle="round" paddingX={1}>
        <Box justifyContent="space-between">
          <Text>{`Codex　✓ ${version ?? ''}`}</Text>
        </Box>
        <Box marginTop={1} alignItems="center" flexWrap="wrap" columnGap={1} rowGap={1}>
          <Text dimColor>模型：</Text>
          {['', ...models].map(x => (
            <Button
              key={`codex-model-${x || 'default'}`}
              label={`${model === x ? '●' : '○'} ${x || '預設'}`}
              variant={model === x ? 'primary' : undefined}
              onPress={() => update($, modelA, () => x)}
            />
          ))}
        </Box>
        <Box marginTop={1} alignItems="center">
          <Text dimColor>思考強度：</Text>
          {EFFORTS.map(x => (
            <Button
              key={`codex-effort-${x.id}`}
              label={`${effort === x.id ? '●' : '○'} ${x.label}`}
              variant={effort === x.id ? 'primary' : undefined}
              onPress={() => update($, effortA, () => x.id)}
            />
          ))}
        </Box>
        {presets.map(p => (
          <Box key={`preset-${p.id}`} marginTop={1} alignItems="center">
            <Button
              key={`codex-preset-${p.id}`}
              label={`${sel === p.id ? '●' : '○'} ${p.label}`}
              variant={sel === p.id ? 'primary' : undefined}
              onPress={() => update($, selected, () => p.id)}
            />
            <Text dimColor>{`  ${p.hint}`}</Text>
          </Box>
        ))}
        <Box marginTop={1} justifyContent="flex-end">
          <Button
            key="codex-ok"
            label="確　定"
            variant="primary"
            onPress={() => {
              void confirmSelected($)
            }}
          />
        </Box>
        {jobs.length === 0 ? null : (
          <Box marginTop={1} justifyContent="space-between">
            <Text dimColor>{`工作（${jobs.length}/${JOB_LIMIT}）`}</Text>
            {jobs.length > SHOWN ? (
              <Button key="codex-all" label={showAll ? '只看最近' : '顯示全部'} onPress={() => update($, showAllA, () => !showAll)} />
            ) : null}
            {hasFinished ? (
              <Button
                key="codex-clear"
                label="清除已結束"
                onPress={() => {
                  void clearFinished($)
                }}
              />
            ) : null}
          </Box>
        )}
        {shown.map(j => {
          const canView = j.status === 'done' || j.status === 'error' || (j.status === 'cancelled' && j.hasAnswer === true)
          const busy = j.status === 'running' || j.status === 'stopping'
          const residual = j.status === 'cancelled' && j.verify === 'residual'
          return (
            <Box key={`job-${j.id}`} flexDirection="column" marginTop={1}>
              <Text>{`${jobStatusText(j)}　${jobLabel(j)}（${runLabel(j.model ?? '', j.effort ?? 'high')}，${fmtTime(j.startedAt)}）`}</Text>
              <Box>
                {j.status === 'running' ? (
                  <Button
                    key={`codex-cancel-${j.id}`}
                    label="終止"
                    onPress={() => {
                      void askStop($, j.id)
                    }}
                  />
                ) : null}
                {residual ? (
                  <Button
                    key={`codex-force-${j.id}`}
                    label="強制結束"
                    variant="primary"
                    onPress={() => {
                      void forceJob($, j.id)
                    }}
                  />
                ) : null}
                {canView ? (
                  <Button
                    key={`codex-view-${j.id}`}
                    label="查看結果"
                    variant="primary"
                    onPress={() => {
                      void openResult($, j.id)
                    }}
                  />
                ) : null}
                {canView ? (
                  <Button
                    key={`codex-paste-${j.id}`}
                    label="貼對話框"
                    onPress={() => {
                      void pasteToPrompt($, j.id)
                    }}
                  />
                ) : null}
                {busy || residual || j.sessionId === '' ? null : (
                  <Button
                    key={`codex-continue-${j.id}`}
                    label="繼續／補充"
                    onPress={() => {
                      void continueJob($, j.id)
                    }}
                  />
                )}
                {busy ? null : (
                  <Button
                    key={`codex-remove-${j.id}`}
                    label="移除"
                    onPress={() => {
                      void askRemove($, j.id)
                    }}
                  />
                )}
              </Box>
            </Box>
          )
        })}
      </Box>
    )
  }

  return window
}

export const register: Register = on => {
  // 重新載入（或重開）後：還標著「執行中」卻已經沒在追蹤的工作，在背景對帳，不等你按 Codex
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    // 重新載入時視窗可能還開著：舊格式的清單先轉好，之後的移除才不會被舊清單帶回來
    void (async () => {
      await migrateList($, projectKey(await $.session.root()))
      await reconcileJobs($, e.cwd)
    })().catch(() => {})
    return started
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { Box, Button } = $.ui.resolve(e)
    const window = await drawWindow($, e)

    return (
      <Box flexDirection="column">
        <Box justifyContent="flex-end">
          {window === null ? null : (
            <Button
              key="codex-tutorial"
              label="教學"
              onPress={() => {
                void openTutorial($)
              }}
            />
          )}
          <Button
            key="codex"
            label="Codex"
            onPress={() => {
              void openCodex($)
            }}
          />
        </Box>
        {window}
      </Box>
    )
  })

  // 教學：在面板裡顯示 mod 內附的教學.md
  on('ui.render', { component: 'Pane', requestId: TUTORIAL_PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const text = await read($, tutorial)

    return (
      <Box flexDirection="column">
        {text.split('\n').map((l, i) => (
          <Text key={String(i)}>{l}</Text>
        ))}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: RESULT_PANE }, async ($, e) => {
    const { Box, Text, Button, Markdown } = $.ui.resolve(e)
    const pages = mdPages(await read($, viewer), PAGE_SIZE)
    const at = Math.min(Math.max(await read($, pageA), 0), pages.length - 1)
    const nav = (where: string) =>
      pages.length > 1 ? (
        <Box alignItems="center" columnGap={1}>
          {at > 0 ? <Button key={`codex-prev-${where}`} label="上一頁" onPress={() => update($, pageA, () => at - 1)} /> : null}
          <Text dimColor>{`第 ${at + 1}/${pages.length} 頁`}</Text>
          {at < pages.length - 1 ? <Button key={`codex-next-${where}`} label="下一頁" variant="primary" onPress={() => update($, pageA, () => at + 1)} /> : null}
        </Box>
      ) : null

    return (
      <Box flexDirection="column">
        {nav('top')}
        <Markdown text={pages[at] ?? ''} />
        {nav('bottom')}
      </Box>
    )
  })

  // 排版：Codex 按鈕固定和 project-actions 同一排、靠最右邊；視窗開著時先隱藏專案動作
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    const rows = e.props.rows
    const mine = rows.filter(r => r.plugin === 'verify')
    const other = rows.filter(r => r.plugin === 'project-actions')
    const rest = rows.filter(r => r.plugin !== 'verify' && r.plugin !== 'project-actions')
    if (e.props.hasSurvey || mine.length === 0 || other.length === 0) return next(e)
    // 視窗開著：先把專案動作收起來，只留 Codex（按鈕在右上、視窗在下）
    if (await read($, open)) return next({ ...e, props: { ...e.props, rows: [...rest, ...mine] } })

    const { Box, Button } = $.ui.resolve(e)
    const left = await next({ ...e, props: { ...e.props, rows: other } })
    const others = rest.length > 0 ? await next({ ...e, props: { ...e.props, rows: rest } }) : null

    return (
      <Box flexDirection="column">
        {others}
        <Box alignItems="flex-end">
          {left}
          <Box flexGrow={1} />
          <Button
            key="codex"
            label="Codex"
            onPress={() => {
              void openCodex($)
            }}
          />
        </Box>
      </Box>
    )
  })
}
