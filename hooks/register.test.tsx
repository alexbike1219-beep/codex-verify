import { expect, test } from 'claude-code/testing'
import {
  DEFAULT_PRESETS,
  handoffText,
  parseModels,
  DEFAULT_MODELS,
  askOptions,
  jobStatusText,
  parsePids,
  parseProcs,
  buildArgs,
  clip,
  extractSession,
  fillTemplate,
  fmtTime,
  headLines,
  isWindows,
  launcherCandidates,
  notInstalledMessage,
  parseJobs,
  parsePresets,
  statusText,
  projectKey,
  keepJobs,
  endedBadly,
  finalStatus,
  flags,
  pickOwnRoot,
  withChildren,
  ownTree,
  forProject,
  mergeJobs,
  JOB_LIMIT,
  LIST_FULL,
  listFull,
  storeKey,
  storedJob,
  parseAnswers,
  projectDirName,
  OLD_JOB,
  joinRounds,
  splitText,
  jobLabel,
  mdPages,
  confirmText,
  jobRoots,
  stillSame,
  clearable,
} from './register'

const BAND = {
  plugin: 'verify',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 14, bodyColumns: 100, scroll: { offset: 0, bodyRows: 14 }, view: {} },
} as const

// 測試環境會把相對路徑轉成完整路徑：用結尾比對
const endsWith = (e: any, tail: string) => String(e.path).split(String.fromCharCode(92)).join('/').endsWith(tail)

// 狀態和永存區都用記憶體代替
function memory(on: any, seed: Record<string, unknown>, saved: Record<string, any> = {}) {
  const mem: Record<string, unknown> = { ...seed }
  on('state.get', (_: any, e: any) => (mem[e.key] === undefined ? ({ value: {} } as any) : ({ value: { value: mem[e.key], version: 1 } } as any)))
  on('state.set', (_: any, e: any) => {
    mem[e.key] = e.value?.value ?? e.value
    return { value: { isSet: true } } as any
  })
  on('store.set', (_: any, e: any) => {
    saved[e.key] = e.value
    return { value: {} } as any
  })
  on('store.delete', (_: any, e: any) => {
    delete saved[e.key]
    return { value: {} } as any
  })
  on('store.keys', () => ({ value: Object.keys(saved) }) as any)
  on('store.get', (_: any, e: any) => ({ value: saved[e.key] }) as any)
  return mem
}

// 真實的 Codex 輸出（你的電腦上跑出來的）
const REAL = `OpenAI Codex v0.173.0
--------
workdir: C:\\Users\\user\\verify-test
model: gpt-6.2-sol
provider: openai
approval: never
sandbox: read-only
reasoning effort: high
reasoning summaries: none
session id: 01a23986-c36e-77f3-ae7b-f0c33ceb605c
--------
user
Read the file .git/verify-test.md and follow the instructions in it. Reply in Traditional Chinese.
codex
我會先讀取 \`.git/verify-test.md\`，確認裡面的指示。
exec
"C:\\\\Windows\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe" -Command "Get-Content" in C:\\Users\\user\\verify-test
 succeeded in 385ms:
# Test

codex
此專案的根目錄只有一個檔案 \`hello.txt\`。
tokens used
17,109`

test('Codex output: the session id is found (the answer itself comes from the -o file)', () => {
  expect(extractSession(REAL)).toBe('01a23986-c36e-77f3-ae7b-f0c33ceb605c')
  expect(extractSession('沒有編號')).toBe('')
})

test('arguments: the prompt goes through stdin, read-only by explicit flag, resume keeps the session', () => {
  const fresh = buildArgs(['codex'], 'read-only', '')
  expect(fresh).toEqual(['codex', 'exec', '-s', 'read-only', '--skip-git-repo-check', '--color', 'never', '-c', 'model_reasoning_effort=high', '-'])
  expect(buildArgs(['codex'], 'read-only', '', 'gpt-6-sol', 'medium')).toEqual(['codex', 'exec', '-s', 'read-only', '--skip-git-repo-check', '--color', 'never', '-m', 'gpt-6-sol', '-c', 'model_reasoning_effort=medium', '-'])
  expect(buildArgs(['codex'], 'read-only', '', 'x & del y')).not.toContain('-m')
  expect(buildArgs(['codex'], 'read-only', 'abc-123')).toContain('sandbox_mode=read-only')
  expect(buildArgs(['codex'], 'workspace-write', 'abc-123')).toContain('sandbox_mode=workspace-write')
  expect(parseModels('')).toEqual(DEFAULT_MODELS)
  expect(parseModels('{"models":["a-1","bad name"]}')).toEqual(['a-1'])
  expect(fresh).not.toContain('--ephemeral') // 要能接續，對話不能是暫時的
  expect(buildArgs(['codex'], 'workspace-write', '')).toContain('workspace-write')
  expect(buildArgs(['cmd', '/c', 'codex'], 'read-only', '')[0]).toBe('cmd')
  const again = buildArgs(['codex.cmd'], 'read-only', 'abc-123')
  expect(again.slice(0, 3)).toEqual(['codex.cmd', 'exec', 'resume'])
  expect(again).toContain('abc-123')
  expect(again[again.length - 1]).toBe('-')
  // -o：Codex 把最後的回答寫進回答檔；新開與接續都有
  const out = buildArgs(['codex'], 'read-only', '', '', 'high', 'C:/data/answers/p1/j1-r1.md')
  expect(out.slice(-3)).toEqual(['-o', 'C:/data/answers/p1/j1-r1.md', '-'])
  const resumed = buildArgs(['codex'], 'read-only', 'abc-123', '', 'high', 'C:/data/answers/p1/j1-r2.md')
  expect(resumed.slice(-4)).toEqual(['-o', 'C:/data/answers/p1/j1-r2.md', 'abc-123', '-'])
})

test('Windows is told from the folder path; npm shims need cmd /c', () => {
  expect(isWindows('C:\\Users\\me\\p')).toBe(true)
  expect(isWindows('c:/Users/me')).toBe(true)
  expect(isWindows('/home/me')).toBe(false)
  expect(launcherCandidates()).toEqual([['codex'], ['codex.cmd'], ['cmd', '/c', 'codex']])
})

test('presets: defaults, bad files fall back, templates fill in', () => {
  expect(DEFAULT_PRESETS.map(p => p.id)).toEqual(['review', 'full', 'consult', 'help'])
  expect(DEFAULT_PRESETS.find(p => p.id === 'review')?.sandbox).toBe('read-only')
  expect(DEFAULT_PRESETS.find(p => p.id === 'full')?.sandbox).toBe('read-only')
  expect(DEFAULT_PRESETS.find(p => p.id === 'consult')?.sandbox).toBe('read-only')
  expect(DEFAULT_PRESETS.find(p => p.id === 'help')?.sandbox).toBe('workspace-write')
  expect(DEFAULT_PRESETS.find(p => p.id === 'help')?.confirm).toContain('確定')
  expect(parsePresets('')).toEqual(DEFAULT_PRESETS)
  expect(parsePresets('壞掉的 json')).toEqual(DEFAULT_PRESETS)
  expect(parsePresets('{"presets":[]}')).toEqual(DEFAULT_PRESETS)
  const mine = { id: 'x', label: '我的', hint: '', sandbox: 'read-only', ask: '?', quick: ['a'], confirm: null, template: '請看 {{text}}' }
  expect(parsePresets(JSON.stringify({ presets: [mine] }))[0]?.id).toBe('x')
  expect(fillTemplate('範圍：{{text}}。再說一次：{{text}}', '按鈕')).toBe('範圍：按鈕。再說一次：按鈕')
  for (const p of DEFAULT_PRESETS) {
    expect(p.template).toContain('{{text}}')
    expect(fillTemplate(p.template, '甲')).not.toContain('{{text}}')
  }
})

test('handing the result to Claude says look only', () => {
  const h = handoffText('答案')
  expect(h).toContain('只閱讀')
  expect(h).toContain('不要修改任何檔案')
  expect(h).toContain('等我回覆')
  expect(h.endsWith('答案')).toBe(true)
})

test('prompts do not lock Codex into the local folder, and the review rules are there', () => {
  const by = (id: string) => DEFAULT_PRESETS.find(p => p.id === id)!
  expect(by('consult').template).not.toContain('只讀取目前這個資料夾')
  expect(by('consult').template).toContain('用你自己的知識')
  expect(by('consult').template).toContain('不修改任何檔案')
  for (const id of ['review', 'full', 'consult']) {
    expect(by(id).template).toContain('確定')
    expect(by(id).template).toContain('推測')
    expect(by(id).template).toContain('不要編造')
  }
  expect(by('full').template).toContain('更好的做法')
  expect(by('review').template).toContain('不修改任何檔案')
  expect(by('help').template).toContain('自己檢查一次')
  expect(by('help').template).toContain('不要自己做')
})

test('misc helpers', () => {
  expect(parseJobs('不是 json')).toEqual([])
  expect(parseJobs('[]')).toEqual([])
  expect(statusText('running')).toContain('執行中')
  expect(statusText('cancelled')).toContain('已終止')
  expect(clip('a'.repeat(30), 10)).toContain('已截斷')
  expect(headLines(Array.from({ length: 20 }, (_, i) => 'l' + i).join('\n'), 5)).toContain('還有 15 行')
  expect(fmtTime(new Date(2026, 11, 3, 9, 5).getTime())).toBe('12/03 09:05')
  const msg = notInstalledMessage({ os: 'Windows', node: '', npm: '' })
  expect(msg).toContain('找不到')
  expect(msg).toContain('npm.cmd')
  expect(msg).toContain('終端機自己檢查') // 偵測可能誤判，要先請使用者自己確認
  expect(msg).toContain('一次只給一步')
})

test('window: pick a function (no run), then 確定; jobs show honest status and the right buttons', async ($, on) => {
  const jobs = [
    { id: 'j3', title: '諮詢', presetId: 'consult', mode: 'background', sandbox: 'read-only', status: 'running', startedAt: 1, endedAt: 0, sessionId: '', result: '', parentId: '', firstOutputAt: 0, noReply: false },
    { id: 'j2', title: '完整審查', presetId: 'full', mode: 'background', sandbox: 'read-only', status: 'running', startedAt: 1, endedAt: 0, sessionId: '', result: '', parentId: '', firstOutputAt: 5, noReply: false },
    { id: 'j1', title: '審查（指定範圍）', presetId: 'review', mode: 'local', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: 'sid-1', result: '沒有問題', parentId: '' },
    { id: 'j0', title: '幫忙', presetId: 'help', mode: 'background', sandbox: 'workspace-write', status: 'cancelled', startedAt: 1, endedAt: 2, sessionId: '', result: '', parentId: '', verify: 'residual', pids: '[{"pid":9,"name":"node.exe"}]' },
  ]
  const mem = memory(on, { open: true, info: 'codex-cli 0.173.0', jobs: JSON.stringify(jobs) })
  const asks: string[] = []
  on('session.root', () => ({ value: '/home/me/proj' }))
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    asks.push(q)
    return { result: { questions: e.questions, answers: { [q]: '移除' } } } as any
  })

  const ui = await $.ui.mount(BAND as any)
  expect((await ui.find({ type: 'Text', text: /codex-cli 0\.173\.0/ }))?.text).toBeDefined()
  for (const label of ['審查（指定範圍）', '完整審查', '諮詢', '幫忙']) {
    expect(await ui.find({ type: 'Button', text: new RegExp(label.replace(/[（）]/g, '.')) })).toBeDefined()
  }
  expect(await ui.find({ type: 'Button', key: 'codex-ok' })).toBeDefined()
  // 已移除那句「點了會先問你內容…」
  expect(await ui.find({ type: 'Text', text: /點了會先問/ })).toBeUndefined()

  // 狀態都要講清楚
  expect((await ui.find({ type: 'Text', text: /已提交，等待 Codex 回應.*諮詢/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /執行中.*完整審查/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /完成.*審查（指定範圍）/ }))?.text).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /有程序沒結束.*幫忙/ }))?.text).toBeDefined()

  // 執行中的有「終止」；做完的有「結果」「繼續／補充」「移除」；有殘留的有「強制結束」
  expect(await ui.find({ type: 'Button', key: 'codex-cancel-j2' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'codex-remove-j2' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-result-j1' })).toBeUndefined() // 結果不再藏在視窗裡
  expect(await ui.find({ type: 'Button', key: 'codex-chat-j1' })).toBeUndefined() // 「傳 chat」已移除
  expect(await ui.find({ type: 'Button', key: 'codex-view-j1' })).toBeDefined() // 做完的有「查看結果」
  expect(await ui.find({ type: 'Button', key: 'codex-paste-j1' })).toBeDefined() // 也有「貼對話框」
  expect(await ui.find({ type: 'Button', key: 'codex-handoff-j1' })).toBeUndefined() // 舊的「給 Claude 處理」不見了
  expect(await ui.find({ type: 'Button', key: 'codex-paste-j0' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-continue-j1' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'codex-remove-j1' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'codex-cancel-j1' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-force-j0' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'codex-force-j1' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-clear' })).toBeDefined()

  // 點功能只是選取，不會執行
  await ui.press({ key: 'codex-preset-consult' })
  expect(mem.selected).toBe('consult')
  expect(JSON.parse(String(mem.jobs)).length).toBe(4)

  // 運行方式的按鈕拿掉了；可以選模型與強度
  expect(await ui.find({ type: 'Button', key: 'codex-mode-local' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-mode-background' })).toBeUndefined()
  await ui.press({ key: 'codex-model-gpt-6-luna' })
  expect(mem.model).toBe('gpt-6-luna')
  await ui.press({ key: 'codex-effort-medium' })
  expect(mem.effort).toBe('medium')

  // 移除一筆：會先問，選「移除」
  await ui.press({ key: 'codex-remove-j1' })
  expect(asks.length).toBe(1)
  expect(JSON.parse(String(mem.jobs)).map((j: any) => j.id)).toEqual(['j3', 'j2', 'j0'])

  // 關閉
  await ui.press({ key: 'codex' }) // 再按一次 Codex 就收起
  expect(mem.open).toBe(false)
  await ui.unmount()
})

test('確定 without a selection does nothing but tell you', async ($, on) => {
  const mem = memory(on, { open: true, info: 'v', jobs: '[]' })
  let asked = 0
  on('tool.call', (_: any, e: any) => {
    if (e.tool === 'AskUserQuestion') asked++
    return { result: {} } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-ok' })
  expect(asked).toBe(0)
  expect(mem.jobs).toBe('[]')
  await ui.unmount()
})

test('popup choices always include 取消; with no quick choices a hint stands in (the engine needs 2)', () => {
  const by = (id: string) => DEFAULT_PRESETS.find(p => p.id === id)!
  expect(askOptions(by('review'))).toEqual(['↓ 請選下方「其他」輸入', '取消'])
  expect(askOptions(by('consult'))).toEqual(['↓ 請選下方「其他」輸入', '取消'])
  expect(askOptions(by('help'))).toEqual(['↓ 請選下方「其他」輸入', '取消'])
  expect(askOptions(by('full'))).toEqual(['找 BUG', '優化方案', '完整確實', '取消'])
  for (const p of DEFAULT_PRESETS) {
    const o = askOptions(p)
    expect(o[o.length - 1]).toBe('取消')
    expect(o.length >= 2 && o.length <= 4).toBe(true)
  }
})

test('job status texts say exactly what is going on', () => {
  const j: any = { status: 'running', firstOutputAt: 0, noReply: false }
  expect(jobStatusText(j)).toContain('已提交，等待')
  expect(jobStatusText({ ...j, noReply: true })).toContain('還沒回應')
  expect(jobStatusText({ ...j, firstOutputAt: 9 })).toContain('執行中')
  expect(jobStatusText({ ...j, status: 'stopping' })).toContain('終止中')
  expect(jobStatusText({ ...j, status: 'cancelled', verify: 'ok' })).toContain('已確認結束')
  expect(jobStatusText({ ...j, status: 'cancelled', verify: 'residual' })).toContain('沒結束')
  expect(jobStatusText({ ...j, status: 'cancelled', verify: '' })).toContain('確認中')
  expect(parsePids('[{"pid":3,"name":"a"}]')).toEqual([{ pid: 3, name: 'a' }])
  expect(parsePids('壞掉')).toEqual([])
})

test('process tree: only the job we started, never the Codex desktop app', () => {
  const raw = JSON.stringify([
    { p: 10, pp: 1, n: 'cmd.exe', c: 'cmd /c codex exec -s read-only --skip-git-repo-check --color never -', t: 1000 },
    { p: 11, pp: 10, n: 'node.exe', c: 'node codex.js exec -s read-only --skip-git-repo-check -', t: 1050 },
    { p: 12, pp: 11, n: 'codex.exe', c: 'codex.exe exec -s read-only --skip-git-repo-check -', t: 1100 },
    { p: 13, pp: 12, n: 'cmd.exe', c: 'cmd /c something-child', t: 1200 },
    { p: 20, pp: 2, n: 'codex.exe', c: 'codex.exe app-server --analytics-default-enabled', t: 500 },
    { p: 30, pp: 1, n: 'cmd.exe', c: 'cmd /c codex exec -s read-only --skip-git-repo-check -', t: 90000 },
  ])
  const procs = parseProcs(raw)!
  expect(procs.length).toBe(6)
  // 最上層的工作程序：10 和 30；桌面版的 app-server（20）不算
  expect(jobRoots(procs).map(x => x.pid)).toEqual([10, 30])
  // 認出最上層後，連同底下所有子程序
  expect(withChildren({ pid: 10, name: 'cmd.exe', t: 1000 }, procs).map(x => x.pid)).toEqual([10, 11, 12, 13])
  expect(pickOwnRoot(procs, 900, new Set()).map(x => x.pid)).toEqual([10])
  expect(pickOwnRoot(procs, 500000, new Set())).toEqual([]) // 時間對不上：不認
  expect(parseProcs('')).toEqual([])
  expect(parseProcs('{"p":5,"pp":1,"n":"node.exe","c":null,"t":3}')?.[0]?.pid).toBe(5) // 只有一筆時 PowerShell 給的是物件
  expect(parseProcs('亂碼')).toBeNull()
})

test('window is hidden until Codex is found', async ($, on) => {
  memory(on, {})
  const ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'codex-close' })).toBeUndefined() // 視窗沒有東西
  await ui.unmount()
})

test('not installed: no window, a popup asks, and choosing the guide sends a message to Claude', async ($, on) => {
  const mem = memory(on, {})
  const asked: string[] = []
  let sent = ''
  on('session.root', () => ({ value: 'C:\\Users\\me\\proj' }))
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: 'not found' } }) as any) // 什麼都找不到
  on('tool.call', (_: any, e: any) => {
    if (e.tool === 'AskUserQuestion') {
      const q = String(e.questions?.[0]?.question ?? '')
      asked.push(q)
      return { result: { questions: e.questions, answers: { [q]: '一步步檢查並安裝（建議）' } } } as any
    }
    return { result: {} } as any
  })
  on('prompt.submit', (_: any, e: any) => {
    sent = e.text
    return { text: e.text } as any
  })

  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex' })
  expect(asked[0]).toContain('還沒裝 Codex')
  expect(mem.open).not.toBe(true) // 沒裝：小視窗不要有東西
  expect(sent).toContain('Windows')
  expect(sent).toContain('一次只給一步')
  expect(sent).toContain('Codex：找不到')
  await ui.unmount()
})

test('installed: the window opens with the version', async ($, on) => {
  const mem = memory(on, {})
  on('session.root', () => ({ value: '/home/me/proj' }))
  on('process.run', (_: any, e: any) => {
    const key = e.argv.join(' ')
    const out: Record<string, string> = { 'codex --version': 'codex-cli 0.173.0\n', 'node --version': 'v26.14.0\n', 'npm --version': '11.21.3\n' }
    return { value: { exitCode: out[key] === undefined ? 1 : 0, stdout: out[key] ?? '', stderr: '' } } as any
  })
  on('clock.now', () => ({ value: Date.now() }))
  on('fs.read', () => ({ value: '' }) as any) // 沒有 presets.json：用內建預設
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex' })
  expect(mem.open).toBe(true)
  expect(mem.info).toBe('codex-cli 0.173.0')
  expect(JSON.parse(String(mem.launcher))).toEqual(['codex'])
  await ui.unmount()
})

const U1 = '01a23986-c36e-77f3-ae7b-f0c33ceb605c'

test('lists: one stored entry per job, per folder; full at the limit; merging keeps what is being tracked', () => {
  expect(projectKey('C:\\Users\\Me\\Proj\\')).toBe(projectKey('c:/users/me/proj'))
  expect(storeKey({ id: 'j1', project: projectKey('/a/b') })).not.toBe(storeKey({ id: 'j1', project: projectKey('/a/c') }))
  expect(storedJob({ status: 'done', result: 'x'.repeat(9000) } as any).result).toBe('') // 永存區不存完成的結果
  expect(storedJob({ status: 'error', result: 'e'.repeat(9000) } as any).result.length).toBeLessThan(2000)
  const many = Array.from({ length: JOB_LIMIT }, (_, i) => ({ id: 'j' + i, startedAt: i, project: 'p' }) as any)
  expect(listFull(many, 'p')).toBe(true)
  expect(listFull(many.slice(1), 'p')).toBe(false)
  expect(listFull(many, 'q')).toBe(false)
  expect(forProject([{ id: 'a', project: 'p' }, { id: 'b', project: 'q' }] as any, 'p').map((j: any) => j.id)).toEqual(['a'])
  const current = [
    { id: 'live', startedAt: 5, status: 'running', project: 'p' },
    { id: 'stale', startedAt: 4, status: 'running', project: 'p' },
    { id: 'gone', startedAt: 3, status: 'done', project: 'p' },
    { id: 'other', startedAt: 2, status: 'done', project: 'q' },
  ] as any
  const saved = [{ id: 'live', startedAt: 5, status: 'done', project: 'p' }, { id: 'stale', startedAt: 4, status: 'done', project: 'p' }] as any
  const m = mergeJobs(current, saved, 'p', id => id === 'live', true)
  expect(m.map(j => j.id)).toEqual(['live', 'stale', 'other']) // 別處移除的不見了；別的專案不動
  expect(m[0]!.status).toBe('running') // 正在追蹤的以記憶為準
  expect(m[1]!.status).toBe('done') // 沒在追蹤的以保存的為準
  expect(mergeJobs(current, saved, 'p', () => false, false).map(j => j.id)).toContain('gone') // 讀不完整時不丟東西
})

test('splitting long text and job labels', () => {
  const long = Array.from({ length: 50 }, (_, i) => '第' + i + '行' + 'x'.repeat(300)).join('\n')
  const parts = splitText(long, 4000)
  expect(parts.length).toBeGreaterThan(1)
  expect(parts.every(p => p.length <= 4000)).toBe(true)
  expect(parts.join('\n')).toBe(long) // 原文一個字都沒少
  expect(splitText('短', 4000)).toEqual(['短'])
  expect(splitText('a'.repeat(9000), 4000).join('')).toBe('a'.repeat(9000)) // 沒換行也能切
  expect(jobLabel({ title: '諮詢' })).toBe('諮詢')
  expect(jobLabel({ title: '諮詢', round: 3 })).toBe('諮詢（第 3 次）')
})

test('continuing a job that edits files asks to confirm again; 取消 runs nothing', async ($, on) => {
  const job = { id: 'h1', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'done', startedAt: 1, endedAt: 2, sessionId: U1, result: 'ok', parentId: '' }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  const asks: string[] = []
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    asks.push(q)
    return { result: { questions: e.questions, answers: { [q]: asks.length === 1 ? '直接繼續' : '取消' } } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-continue-h1' })
  await ui.unmount()
  expect(asks.length).toBe(2)
  expect(asks[1]).toContain('確定嗎')
  expect(JSON.parse(String(mem.jobs))[0].status).toBe('done')
})

test('查看結果 opens a pane holding the whole answer, nothing cut', async ($, on) => {
  const long = Array.from({ length: 600 }, (_, i) => '第' + i + '行' + 'x'.repeat(60)).join('\n')
  const job = { id: 'v1', title: '諮詢', presetId: 'consult', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: '', result: '', parentId: '', answers: JSON.stringify([{ n: 1, file: 'A/v1-r1.md' }]) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  on('fs.read', (_: any, e: any) => ({ value: endsWith(e, 'A/v1-r1.md') ? long : '' }) as any)
  let opened = ''
  on('ui.open', (_: any, e: any) => {
    opened = e.id
    return { value: { isPlaced: true } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-view-v1' })
  await ui.unmount()
  expect(opened).toBe('codex-result')
  expect(String(mem.viewer).endsWith(long)).toBe(true)

  // 面板分頁：每頁不超過上限，翻到最後一頁看得到最後一行
  const PANE = { ...BAND, component: 'Pane', requestId: 'codex-result', props: { ...BAND.props, title: 'Codex 結果' } } as any
  let pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Markdown', text: /第599行/ })).toBeUndefined()
  for (let i = 0; i < 40 && (await pane.find({ type: 'Button', key: 'codex-next-top' })); i++) {
    await pane.press({ key: 'codex-next-top' })
    await pane.unmount()
    pane = await $.ui.mount(PANE) // 測試用的假狀態不會自己重畫
  }
  expect(await pane.find({ type: 'Markdown', text: /第599行/ })).toBeDefined()
  expect(await pane.find({ type: 'Button', key: 'codex-prev-top' })).toBeDefined()
  await pane.unmount()
})

test('markdown pages keep every table row and repeat the header', () => {
  const rows = Array.from({ length: 40 }, (_, i) => '| r' + i + ' | ' + 'y'.repeat(80) + ' |')
  const pages = mdPages(['## 標題', '', '| 甲 | 乙 |', '|---|---|', ...rows, '', '結尾'].join('\n'), 1000)
  expect(pages.length).toBeGreaterThan(2)
  for (const p of pages.slice(1, -1)) expect(p.startsWith('| 甲 | 乙 |\n|---|---|')).toBe(true)
  const all = pages.join('\n')
  for (const r of rows) expect(all.split(r).length).toBe(2)
  expect(all.endsWith('結尾')).toBe(true)
})

test('with project-actions: closed draws the shared row, open hands the rows back', async ($, on) => {
  const mem = memory(on, { open: false, info: 'v', jobs: '[]' })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['底層'] }) as any)
  const rows = [{ plugin: 'project-actions' }, { plugin: 'verify' }]
  const LIST = { ...BAND, component: 'AbovePromptList', props: { ...BAND.props, rows } } as any
  let ui = await $.ui.mount(LIST)
  expect(await ui.find({ type: 'Button', key: 'codex' })).toBeDefined()
  await ui.unmount()

  mem.open = true
  ui = await $.ui.mount(LIST)
  expect(await ui.find({ type: 'Button', key: 'codex' })).toBeUndefined() // 併排那排不畫了
  await ui.unmount()
})

test('a preset that can write always asks, unknown permissions are rejected', () => {
  expect(confirmText({ sandbox: 'workspace-write', confirm: null })).toContain('確定嗎')
  expect(confirmText({ sandbox: 'workspace-write' })).toContain('確定嗎')
  expect(confirmText({ sandbox: 'read-only', confirm: null })).toBeNull()
  const bad = { id: 'x', label: 'x', hint: '', sandbox: 'danger-full-access', ask: '?', quick: [], confirm: null, template: '{{text}}' }
  expect(parsePresets(JSON.stringify({ presets: [bad] }))).toEqual(DEFAULT_PRESETS)
})

test('stopping: two candidates or a reused PID are never killed', () => {
  const cmd = 'codex exec -s read-only --skip-git-repo-check -'
  const procs = [
    { pid: 1, ppid: 0, name: 'cmd.exe', cmd, t: 1000 },
    { pid: 2, ppid: 0, name: 'cmd.exe', cmd, t: 1500 },
  ]
  expect(jobRoots(procs).length).toBe(2)
  expect(pickOwnRoot(procs, 1000, new Set())).toEqual([]) // 啟動前後有兩個候選：不認
  expect(pickOwnRoot([procs[0]!], 90000, new Set())).toEqual([])
  expect(stillSame([{ pid: 1, name: 'cmd.exe', t: 1000 }], procs).length).toBe(1)
  expect(stillSame([{ pid: 1, name: 'cmd.exe', t: 5 }], procs)).toEqual([])
  expect(stillSame([{ pid: 1, name: 'cmd.exe' }], procs)).toEqual([])
})

test('only finished jobs without leftovers can be removed', () => {
  expect(clearable({ status: 'cancelled', verify: 'residual' })).toBe(false)
  expect(clearable({ status: 'running' })).toBe(false)
  expect(clearable({ status: 'error' })).toBe(true)
})

test('a long table row plus the repeated header stays within the page size', () => {
  const head = '| ' + 'h'.repeat(80) + ' |'
  const rows = ['| ' + 'a'.repeat(2500) + ' |', '| ' + 'b'.repeat(900) + ' |']
  const pages = mdPages([head, '|---|', ...rows].join('\n'), 1000)
  expect(pages.every(p => p.length <= 1000)).toBe(true)
  expect(pages.join('').split('a').length - 1).toBe(2500)
})

test('old running or leftover jobs are never pushed out or hidden', () => {
  const done = Array.from({ length: 30 }, (_, i) => ({ id: 'd' + i, status: 'done', startedAt: 100 + i }))
  const live = [{ id: 'run', status: 'running', startedAt: 1 }, { id: 'left', status: 'cancelled', verify: 'residual', startedAt: 2 }]
  for (const max of [8, 20]) {
    const ids = keepJobs([...done, ...live], max).map(j => j.id)
    expect(ids.length).toBe(max)
    expect(ids).toContain('run')
    expect(ids).toContain('left')
    expect(ids[0]).toBe('d29')
  }
})

test('a signal-ended job is a failure even with a partial answer', () => {
  expect(endedBadly({ failed: '', signal: 'SIGTERM', code: null, answer: '半段' })).toBe(true)
  expect(endedBadly({ failed: '', signal: '', code: 0, answer: '好' })).toBe(false)
  expect(endedBadly({ failed: '', signal: '', code: null, answer: '好' })).toBe(false)
  expect(endedBadly({ failed: '', signal: '', code: 1, answer: '好' })).toBe(true)
})

test('a job that finishes by itself while you are stopping it stays done', () => {
  expect(finalStatus({ cancelled: true, natural: true, bad: false })).toBe('done') // 自己做完（結束代碼 0）
  expect(finalStatus({ cancelled: true, natural: true, bad: true })).toBe('cancelled') // 被我們結束
  expect(finalStatus({ cancelled: true, natural: false, bad: false })).toBe('cancelled') // 我們中途停下
  expect(finalStatus({ cancelled: false, natural: true, bad: true })).toBe('error')
  expect(finalStatus({ cancelled: false, natural: true, bad: false })).toBe('done')
})

// 按「終止」後，在你選擇的期間 A 自己做完了；另一個工作 B 剛好在 A 之後 10 秒啟動
test('stopping a job that already finished kills nothing and keeps its result', async ($, on) => {
  const a = { id: 'jA', title: '完整審查', presetId: 'full', sandbox: 'read-only', status: 'running', startedAt: 1000, endedAt: 0, sessionId: '', result: '', parentId: '', firstOutputAt: 5 }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([a]) })
  const ran: string[] = []
  on('session.root', () => ({ value: 'C:\proj' }))
  on('clock.now', () => ({ value: 99999 }))
  on('clock.sleep', () => ({ value: undefined }) as any)
  on('process.run', (_: any, e: any) => {
    ran.push(e.argv.join(' '))
    const b = [{ p: 50, pp: 1, n: 'cmd.exe', c: 'cmd /c codex exec -s workspace-write --skip-git-repo-check -', t: 11000 }]
    return { value: { exitCode: 0, stdout: JSON.stringify(b), stderr: '' } } as any
  })
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    // 你還沒選，A 就自己做完了
    mem.jobs = JSON.stringify([{ ...a, status: 'done', endedAt: 5000, result: '答案' }])
    return { result: { questions: e.questions, answers: { [q]: '終止並保留（可繼續）' } } } as any
  })
  flags.win = true
  try {
    const ui = await $.ui.mount(BAND as any)
    await ui.press({ key: 'codex-cancel-jA' })
    await ui.unmount()
  } finally {
    flags.win = false
  }
  expect(ran.some(c => c.startsWith('taskkill'))).toBe(false)
  const job = JSON.parse(String(mem.jobs))[0]
  expect(job.status).toBe('done')
  expect(job.result).toBe('答案')
})

const CODEX_CMD = 'cmd /c codex exec -s read-only --skip-git-repo-check -'

test('each job remembers its own process at start, and only that one counts later', () => {
  const procs = [
    { pid: 10, ppid: 1, name: 'cmd.exe', cmd: CODEX_CMD, t: 1200 },
    { pid: 11, ppid: 10, name: 'node.exe', cmd: 'node codex.js exec --skip-git-repo-check -', t: 1300 },
    { pid: 20, ppid: 1, name: 'cmd.exe', cmd: CODEX_CMD, t: 9000 }, // 8 秒後開的另一個工作
  ]
  expect(pickOwnRoot(procs as any, 1000, new Set()).map(p => p.pid)).toEqual([10]) // 只認啟動前後幾秒內的
  expect(pickOwnRoot(procs as any, 1000, new Set([10]))).toEqual([]) // 已被別的工作認走
  const two = [...procs, { pid: 30, ppid: 1, name: 'cmd.exe', cmd: CODEX_CMD, t: 1500 }]
  expect(pickOwnRoot(two as any, 1000, new Set())).toEqual([]) // 同時有兩個：不認
  expect(ownTree([{ pid: 10, name: 'cmd.exe', t: 1200 }], procs as any).map(p => p.pid)).toEqual([10, 11])
  expect(ownTree([{ pid: 10, name: 'cmd.exe', t: 5 }], procs as any)).toEqual([]) // 編號被重用：不是它
})

// B-01 缺口（Codex 複查 T-16）：啟動時沒認出自己的程序，就不用時間去猜；終止時一個都不殺，結果是「無法確認」
test('a job whose own process was never recognised is not guessed at: nothing is killed (T-16)', async ($, on) => {
  const a = { id: 'jA', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'running', startedAt: 1000, endedAt: 0, sessionId: '', result: '', parentId: '', firstOutputAt: 5, own: '[]' }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([a]) })
  const ran: string[] = []
  on('session.root', () => ({ value: 'C:\\proj' }))
  on('clock.now', () => ({ value: 99999 }))
  on('process.run', (_: any, e: any) => {
    ran.push(e.argv.join(' '))
    // 時間範圍內剛好只有一個 Codex 程序（其實是別的工作或手動開的）
    const procs = [{ p: 50, pp: 1, n: 'cmd.exe', c: CODEX_CMD, t: 1500 }]
    return { value: { exitCode: 0, stdout: JSON.stringify(procs), stderr: '' } } as any
  })
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: '終止並保留（可繼續）' } } } as any
  })
  flags.win = true
  try {
    const ui = await $.ui.mount(BAND as any)
    await ui.press({ key: 'codex-cancel-jA' }) // 沒在追蹤：改成對帳
    await ui.unmount()
  } finally {
    flags.win = false
  }
  expect(ran.some(c => c.startsWith('taskkill'))).toBe(false)
  const j = JSON.parse(String(mem.jobs))[0]
  expect(j.verify).toBe('unknown')
  expect(JSON.parse(j.pids)).toEqual([]) // 也不會把 50 列成它的殘留、交給強制結束
})

// 重新載入後沒在追蹤的工作 A：按終止不殺任何東西，改成對帳；B 的程序已被 B 認走，不算 A 的
test('stopping an untracked job after a reload kills nothing and never takes another job\'s process', async ($, on) => {
  const a = { id: 'jA', title: '完整審查', presetId: 'full', sandbox: 'read-only', status: 'running', startedAt: 1000, endedAt: 0, sessionId: '', result: '', parentId: '', firstOutputAt: 5 }
  const b = { ...a, id: 'jB', title: '幫忙', status: 'done', startedAt: 11000, own: JSON.stringify([{ pid: 50, name: 'cmd.exe', t: 11000 }]) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([a, b]) })
  const ran: string[] = []
  on('session.root', () => ({ value: 'C:\proj' }))
  on('clock.now', () => ({ value: 99999 }))
  on('process.run', (_: any, e: any) => {
    ran.push(e.argv.join(' '))
    const procs = [{ p: 50, pp: 1, n: 'cmd.exe', c: CODEX_CMD, t: 11000 }]
    return { value: { exitCode: 0, stdout: JSON.stringify(procs), stderr: '' } } as any
  })
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: '終止並保留（可繼續）' } } } as any
  })
  flags.win = true
  try {
    const ui = await $.ui.mount(BAND as any)
    await ui.press({ key: 'codex-cancel-jA' })
    await ui.unmount()
  } finally {
    flags.win = false
  }
  expect(ran.some(c => c.startsWith('taskkill'))).toBe(false)
  const job = JSON.parse(String(mem.jobs)).find((j: any) => j.id === 'jA')
  expect(job.status).toBe('cancelled')
  expect(job.verify).toBe('unknown')
  expect(JSON.parse(job.pids)).toEqual([])
})

// 強制結束只結束列給你看過的那幾個，不再用時間另外推
test('force end kills only the processes it listed', async ($, on) => {
  const j = { id: 'jA', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'cancelled', verify: 'residual', startedAt: 1000, endedAt: 2, sessionId: '', result: '', parentId: '', pids: JSON.stringify([{ pid: 9, name: 'node.exe', t: 1100 }]) }
  memory(on, { open: true, info: 'v', jobs: JSON.stringify([j]) })
  const killed: string[] = []
  let listed = 0
  on('session.root', () => ({ value: 'C:\proj' }))
  on('clock.sleep', () => ({ value: undefined }) as any)
  on('process.run', (_: any, e: any) => {
    const cmd = e.argv.join(' ')
    if (cmd.startsWith('taskkill')) {
      killed.push(e.argv[2])
      return { value: { exitCode: 0, stdout: '', stderr: '' } } as any
    }
    listed++
    // 第一次：9 還在，另有一個在時間範圍內的 50；之後：都不在了
    const procs = listed === 1 ? [{ p: 9, pp: 1, n: 'node.exe', c: 'node worker.js', t: 1100 }, { p: 50, pp: 1, n: 'cmd.exe', c: CODEX_CMD, t: 2000 }] : []
    return { value: { exitCode: 0, stdout: JSON.stringify(procs), stderr: '' } } as any
  })
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: '強制結束' } } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-force-jA' })
  await ui.unmount()
  expect(killed).toEqual(['9'])
})

test('answer files: parsing the list, folder names, joining rounds', () => {
  expect(parseAnswers('[{"n":1,"file":"a.md"},1,{"n":2,"file":""},null,{"n":3,"file":"c.md"}]')).toEqual([{ n: 1, file: 'a.md' }, { n: 3, file: 'c.md' }])
  expect(parseAnswers('壞掉')).toEqual([])
  expect(projectDirName('jobs:c:/a')).toBe(projectDirName('jobs:c:/a'))
  expect(projectDirName('jobs:c:/a')).not.toBe(projectDirName('jobs:c:/b'))
  expect(projectDirName('jobs:c:/a')).toMatch(/^p[0-9a-f]+$/)
  expect(joinRounds([{ n: 1, text: '只有一次' }])).toBe('只有一次')
  expect(joinRounds([{ n: 1, text: '甲' }, { n: 2, text: '乙' }])).toBe('## 第 1 次\n\n甲\n\n---\n\n## 第 2 次\n\n乙')
})

// B-30：第 2 次被中斷（沒留回答）時，第 3 次要標「第 3 次」，和標題一致
test('round labels follow the real round numbers, even when a round was stopped (B-30)', async ($, on) => {
  const answers = [{ n: 1, file: 'A/r3-r1.md' }, { n: 2, file: 'A/r3-r2.md' }, { n: 3, file: 'A/r3-r3.md' }]
  const job = { id: 'r3', title: '完整審查', presetId: 'full', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: '', result: '', parentId: '', round: 3, answers: JSON.stringify(answers) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  const files: Record<string, string> = { 'A/r3-r1.md': '第一次的回答', 'A/r3-r2.md': '', 'A/r3-r3.md': '第三次的回答' }
  on('fs.read', (_: any, e: any) => ({ value: Object.entries(files).find(([k]) => endsWith(e, k))?.[1] ?? '' }) as any)
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  const ui = await $.ui.mount(BAND as any)
  expect((await ui.find({ type: 'Text', text: /完整審查（第 3 次）/ }))?.text).toBeDefined()
  await ui.press({ key: 'codex-view-r3' })
  await ui.unmount()
  const shown = String(mem.viewer)
  expect(shown).toContain('## 第 1 次\n\n第一次的回答')
  expect(shown).toContain('## 第 3 次\n\n第三次的回答')
  expect(shown).not.toContain('## 第 2 次')
})

// 問題重現：長報告之後按「繼續／補充」要使用量頁，查看結果時兩份都要在，長報告在前
test('查看結果 after 繼續／補充 shows every round, the earlier report first', async ($, on) => {
  const job = { id: 'r1', title: '完整審查', presetId: 'full', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: '', result: '', parentId: '', round: 2, answers: JSON.stringify([{ n: 1, file: 'A/r1-r1.md' }, { n: 2, file: 'A/r1-r2.md' }]) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  on('fs.read', (_: any, e: any) => ({ value: endsWith(e, 'A/r1-r1.md') ? '長報告' : '使用量頁' }) as any)
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-view-r1' })
  await ui.unmount()
  const shown = String(mem.viewer)
  expect(shown).toContain('## 第 1 次\n\n長報告')
  expect(shown).toContain('## 第 2 次\n\n使用量頁')
  expect(shown.indexOf('長報告')).toBeLessThan(shown.indexOf('使用量頁'))
})

test('繼續／補充 keeps the finished answer instead of wiping it', async ($, on) => {
  const job = { id: 'k1', title: '諮詢', presetId: 'consult', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: U1, result: '', parentId: '', answers: JSON.stringify([{ n: 1, file: 'D/answers/x/k1-r1.md' }]) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]), launcher: '["codex"]' })
  const written: string[] = []
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: 'D' } }) as any)
  on('fs.write', (_: any, e: any) => {
    written.push(String(e.path).split(String.fromCharCode(92)).join('/'))
    return { value: undefined } as any
  })
  on('session.root', () => ({ value: '/home/me/proj' }))
  on('clock.now', () => ({ value: 5000 }))
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: '直接繼續' } } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-continue-k1' })
  await ui.unmount()
  const j = JSON.parse(String(mem.jobs))[0]
  expect(j.round).toBe(2)
  const refs = JSON.parse(j.answers)
  expect(refs[0]).toEqual({ n: 1, file: 'D/answers/x/k1-r1.md' }) // 前一次的回答檔不動
  expect(refs[1].n).toBe(2)
  expect(refs[1].file).toMatch(/^D\/answers\/p[0-9a-f]+\/k1-r2\.md$/)
  expect(written.some(w => w.endsWith(refs[1].file))).toBe(true) // 回答檔先建好（-o 的參數由 buildArgs 的測試檢查）
})

// B-06：上一次沒停乾淨時不能直接繼續
test('a job with leftover processes has no 繼續／補充 until it is force-ended', async ($, on) => {
  const job = { id: 'x1', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'cancelled', verify: 'residual', startedAt: 1, endedAt: 2, sessionId: U1, result: '', parentId: '', pids: '[{"pid":9,"name":"node.exe","t":5}]' }
  memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  const ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-continue-x1' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-force-x1' })).toBeDefined()
  await ui.unmount()
})

test('continuing a job whose end could not be confirmed warns first; 取消 starts nothing', async ($, on) => {
  const job = { id: 'x2', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'cancelled', verify: 'unknown', startedAt: 1, endedAt: 2, sessionId: U1, result: '', parentId: '' }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]), launcher: '["codex"]' })
  const asks: string[] = []
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    asks.push(q)
    return { result: { questions: e.questions, answers: { [q]: '取消' } } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-continue-x2' })).toBeDefined() // 不會卡死：按鈕還在
  await ui.press({ key: 'codex-continue-x2' })
  await ui.unmount()
  expect(asks.length).toBe(1)
  expect(asks[0]).toContain('沒辦法確認上一次的 Codex 已經完全結束')
  expect(asks[0]).toContain('互相覆蓋')
  expect(JSON.parse(String(mem.jobs))[0].status).toBe('cancelled')
})

// B-20：存檔裡的壞資料逐筆丟掉，視窗照常畫
test('broken entries in the saved job list are dropped, the window still draws (B-20)', async ($, on) => {
  const raw = JSON.stringify([null, 5, { id: 5 }, { id: 'ok', status: 'done', startedAt: 1 }, { id: 'n', status: 'running' }])
  const jobs = parseJobs(raw)
  expect(jobs.map(j => j.id)).toEqual(['ok'])
  expect(jobs[0]!.title).toBe('（沒有標題）')
  expect(jobs[0]!.sessionId).toBe('')
  memory(on, { open: true, info: 'v', jobs: raw })
  const ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-view-ok' })).toBeDefined()
  await ui.unmount()
})

// B-29：重新載入時最上層被結束、子程序還在：要認得子程序，不能說已確認結束
test('children left after the top process is gone are still found (B-29)', () => {
  const procs = [
    { pid: 11, ppid: 999, name: 'node.exe', cmd: 'node codex.js exec --skip-git-repo-check -', t: 1100 }, // 原本的父程序 10 已經不在
    { pid: 12, ppid: 11, name: 'codex.exe', cmd: 'codex.exe exec --skip-git-repo-check -', t: 1200 },
  ]
  const own = [{ pid: 10, name: 'cmd.exe', t: 1000 }, { pid: 11, name: 'node.exe', t: 1100 }, { pid: 12, name: 'codex.exe', t: 1200 }]
  expect(ownTree(own as any, procs as any).map(p => p.pid).sort()).toEqual([11, 12])
  expect(ownTree([own[0]!] as any, procs as any)).toEqual([]) // 只記最上層（舊做法）就認不得
})

test('after a reload, a job whose children are still running is marked as having leftovers (B-29)', async ($, on) => {
  const own = JSON.stringify([{ pid: 10, name: 'cmd.exe', t: 1000 }, { pid: 11, name: 'node.exe', t: 1100 }])
  const job = { id: 'jR', title: '幫忙', presetId: 'help', sandbox: 'workspace-write', status: 'running', startedAt: 1000, endedAt: 0, sessionId: '', result: '', parentId: '', own }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  on('session.root', () => ({ value: 'C:\\proj' }))
  on('clock.now', () => ({ value: 99999 }))
  on('process.run', () => {
    const procs = [{ p: 11, pp: 999, n: 'node.exe', c: 'node codex.js exec --skip-git-repo-check -', t: 1100 }]
    return { value: { exitCode: 0, stdout: JSON.stringify(procs), stderr: '' } } as any
  })
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: '終止並保留（可繼續）' } } } as any
  })
  flags.win = true
  try {
    const ui = await $.ui.mount(BAND as any)
    await ui.press({ key: 'codex-cancel-jR' }) // 沒在追蹤的舊工作：改成對帳
    await ui.unmount()
  } finally {
    flags.win = false
  }
  const j = JSON.parse(String(mem.jobs))[0]
  expect(j.verify).toBe('residual')
  expect(JSON.parse(j.pids).map((p: any) => p.pid)).toEqual([11])
})

// 改用回答檔之後：舊版的工作（沒有回答檔）明講去 Codex 看；失敗原因接在最後一次後面
test('an old job without answer files says where to look; a failure reason follows the last round', async ($, on) => {
  const old = { id: 'o1', title: '諮詢', presetId: 'consult', sandbox: 'read-only', status: 'done', startedAt: 1, endedAt: 2, sessionId: '', result: '', parentId: '' }
  const failed = { id: 'f1', title: '諮詢', presetId: 'consult', sandbox: 'read-only', status: 'error', startedAt: 2, endedAt: 3, sessionId: '', result: '工作被中斷（SIGTERM），上面是中斷前留下的回答，可能不完整。', parentId: '', round: 2, answers: JSON.stringify([{ n: 1, file: 'A/f1-r1.md' }, { n: 2, file: 'A/f1-r2.md' }]) }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([failed, old]) })
  const toasts: string[] = []
  on('ui.toast', (_: any, e: any) => {
    toasts.push(String(e.text ?? e))
    return { value: undefined } as any
  })
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  on('fs.read', (_: any, e: any) => ({ value: endsWith(e, 'A/f1-r1.md') ? '第一次' : '第二次的半段' }) as any)
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-view-o1' })
  await ui.press({ key: 'codex-view-f1' })
  await ui.unmount()
  expect(toasts.some(t => t.includes('舊版的工作'))).toBe(true)
  expect(OLD_JOB).toContain('Codex')
  const shown = String(mem.viewer)
  expect(shown).toContain('## 第 1 次\n\n第一次')
  expect(shown).toContain('## 第 2 次\n\n第二次的半段\n\n（這一次失敗：工作被中斷（SIGTERM）')
})

const U2 = '01a25862-7825-7ea0-92d1-a3656dab9c29'
const BASE = { title: '諮詢', presetId: 'consult', sandbox: 'read-only', endedAt: 2, sessionId: '', result: '', parentId: '' }
const answering = (on: any, pick: string, asks: string[] = []) =>
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    asks.push(q)
    return { result: { questions: e.questions, answers: { [q]: pick } } } as any
  })
const toastsOf = (on: any) => {
  const toasts: string[] = []
  on('ui.toast', (_: any, e: any) => {
    toasts.push(String(e.text ?? e))
    return { value: undefined } as any
  })
  return toasts
}
const removedOf = (on: any) => {
  const removed: string[] = []
  on('fs.remove', (_: any, e: any) => {
    removed.push(String(e.path).split(String.fromCharCode(92)).join('/'))
    return { value: undefined } as any
  })
  return removed
}

test('an old whole-folder list is split into one entry per job, nothing lost', async ($, on) => {
  const key = projectKey('/w/a')
  const old = [{ ...BASE, id: 'o1', status: 'done', startedAt: 1 }, { ...BASE, id: 'o2', status: 'error', startedAt: 2, result: '失敗原因' }]
  const saved: Record<string, any> = { [key]: old }
  const mem = memory(on, {}, saved)
  on('session.root', () => ({ value: '/w/a' }))
  on('process.run', (_: any, e: any) => ({ value: { exitCode: e.argv.join(' ') === 'codex --version' ? 0 : 1, stdout: 'codex-cli 0.173.0', stderr: '' } }) as any)
  on('clock.now', () => ({ value: 9 }))
  on('fs.read', () => ({ value: '' }) as any)
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex' })
  await ui.unmount()
  expect(saved[key]).toBeUndefined()
  expect(Object.keys(saved).sort()).toEqual([storeKey({ id: 'o1', project: key }), storeKey({ id: 'o2', project: key })].sort())
  expect(JSON.parse(String(mem.jobs)).map((j: any) => j.id)).toEqual(['o2', 'o1'])
})

test('a full list refuses a new job before asking anything', async ($, on) => {
  const key = projectKey('/w/a')
  const saved: Record<string, any> = {}
  for (let i = 0; i < JOB_LIMIT; i++) {
    const j = { ...BASE, id: 'f' + i, status: 'done', startedAt: i, project: key }
    saved[storeKey(j)] = j
  }
  const mem = memory(on, { open: true, info: 'v', jobs: '[]', selected: 'consult' }, saved)
  on('session.root', () => ({ value: '/w/a' }))
  const asks: string[] = []
  answering(on, 'hello', asks)
  const toasts = toastsOf(on)
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-ok' })
  await ui.unmount()
  expect(asks.length).toBe(0)
  expect(toasts).toContain(LIST_FULL)
  expect(Object.keys(saved).length).toBe(JOB_LIMIT)
  expect(JSON.parse(String(mem.jobs)).length).toBe(JOB_LIMIT) // 舊的一筆都沒被擠掉
})

test('removing deletes only that job\'s answer files and entry, even after the folder changed (B-40)', async ($, on) => {
  const keyA = projectKey('/w/a')
  const keyB = projectKey('/w/b')
  const a = { ...BASE, id: 'ja', status: 'done', startedAt: 5, project: keyA, answers: '[{"n":1,"file":"D/a/ja-r1.md"}]' }
  const b = { ...BASE, id: 'jb', status: 'done', startedAt: 1, project: keyB, answers: '[{"n":1,"file":"D/b/jb-r1.md"}]' }
  const saved: Record<string, any> = { [storeKey(a)]: a, [storeKey(b)]: b }
  memory(on, { open: true, info: 'v', jobs: JSON.stringify([a]) }, saved)
  on('session.root', () => ({ value: '/w/a' }))
  const removed = removedOf(on)
  answering(on, '移除')
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-remove-ja' })
  await ui.unmount()
  expect(Object.keys(saved)).toEqual([storeKey(b)])
  expect(removed.length).toBe(1)
  expect(removed[0]!.endsWith('D/a/ja-r1.md')).toBe(true)
})

test('清除已結束 only touches this folder; 取消 removes nothing', async ($, on) => {
  const key = projectKey('/w/a')
  const mine = { ...BASE, id: 'm', status: 'done', startedAt: 2, project: key, answers: '[{"n":1,"file":"D/m.md"}]' }
  const other = { ...BASE, id: 'n', status: 'done', startedAt: 1, project: projectKey('/w/b') }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([mine, other]) })
  on('session.root', () => ({ value: '/w/a' }))
  const removed = removedOf(on)
  let pick = '取消'
  on('tool.call', (_: any, e: any) => {
    const q = String(e.questions?.[0]?.question ?? '')
    return { result: { questions: e.questions, answers: { [q]: pick } } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-clear' })
  expect(removed.length).toBe(0)
  pick = '清除'
  await ui.press({ key: 'codex-clear' })
  await ui.unmount()
  expect(JSON.parse(String(mem.jobs)).map((j: any) => j.id)).toEqual(['n'])
  expect(removed.length).toBe(1)
})

test('the first session id wins: the same words later in the output are only content (B-41)', async ($, on) => {
  expect(extractSession('session id: 01a23986-c36e')).toBe('') // 只收到一半不算
  const saved: Record<string, any> = {}
  const mem = memory(on, { open: true, info: 'v', jobs: '[]', launcher: '["codex"]', selected: 'consult' }, saved)
  on('session.root', () => ({ value: '/w/a' }))
  on('clock.now', () => ({ value: 5000 }))
  on('clock.after', () => ({ value: undefined }) as any)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: 'D' } }) as any)
  on('fs.write', () => ({ value: undefined }) as any)
  on('fs.read', () => ({ value: 'answer' }) as any)
  toastsOf(on)
  answering(on, 'hello')
  on('process.spawn', async function* () {
    yield { text: 'session id: ' + U1.slice(0, 13), stream: 'stderr' } as any
    yield { text: U1.slice(13) + '\n--------\n', stream: 'stderr' } as any
    yield { text: 'x'.repeat(25000), stream: 'stderr' } as any
    yield { text: 'exec\nsession id: ' + U2 + '\n', stream: 'stderr' } as any
    return { value: { code: 0 } } as any
  })
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-ok' })
  for (let i = 0; i < 200; i++) await Promise.resolve()
  await ui.unmount()
  const j = JSON.parse(String(mem.jobs))[0]
  expect(j.status).toBe('done')
  expect(j.sessionId).toBe(U1)
  expect(j.hasAnswer).toBe(true)
  expect((Object.values(saved)[0] as any).status).toBe('done')
})

test('stopping a later round still lets you read the finished ones (B-42)', async ($, on) => {
  const job = { ...BASE, id: 'k', status: 'cancelled', verify: 'ok', startedAt: 1, round: 2, hasAnswer: true, answers: '[{"n":1,"file":"A/k-r1.md"},{"n":2,"file":"A/k-r2.md"}]' }
  const never = { ...BASE, id: 'z', status: 'cancelled', verify: 'ok', startedAt: 0 }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job, never]) })
  on('fs.read', (_: any, e: any) => ({ value: endsWith(e, 'A/k-r1.md') ? '第一次的回答' : '' }) as any)
  on('ui.open', () => ({ value: { isPlaced: true } }) as any)
  const ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-view-z' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'codex-paste-k' })).toBeDefined()
  await ui.press({ key: 'codex-view-k' })
  await ui.unmount()
  expect(String(mem.viewer)).toContain('## 第 1 次\n\n第一次的回答')
  expect(String(mem.viewer)).toContain('## 第 2 次\n\n（這一次被中斷，沒有留下回答）')
})

test('after a reload, a job whose answer file is written counts as done (B-37)', async ($, on) => {
  const job = { ...BASE, id: 'r', status: 'running', endedAt: 0, startedAt: 1, answers: '[{"n":1,"file":"A/r-r1.md"}]' }
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify([job]) })
  on('session.root', () => ({ value: '/w/a' }))
  on('clock.now', () => ({ value: 9 }))
  on('fs.read', () => ({ value: '做完的回答' }) as any)
  toastsOf(on)
  answering(on, '終止並保留（可繼續）')
  const ui = await $.ui.mount(BAND as any)
  await ui.press({ key: 'codex-cancel-r' })
  await ui.unmount()
  expect(JSON.parse(String(mem.jobs))[0].status).toBe('done')
})

test('only the latest 8 are listed until 顯示全部', async ($, on) => {
  const jobs = Array.from({ length: 12 }, (_, i) => ({ ...BASE, id: 's' + i, status: 'done', startedAt: i }))
  const mem = memory(on, { open: true, info: 'v', jobs: JSON.stringify(jobs) })
  let ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-view-s0' })).toBeUndefined()
  await ui.press({ key: 'codex-all' })
  await ui.unmount()
  expect(mem.showAll).toBe(true)
  ui = await $.ui.mount(BAND as any)
  expect(await ui.find({ type: 'Button', key: 'codex-view-s0' })).toBeDefined()
  await ui.unmount()
})
