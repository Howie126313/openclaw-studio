// OpenClaw Studio API Server - Full CRUD + WebSocket Terminal + Docs
import { createServer } from 'http';
import { exec, execSync, spawn } from 'child_process';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'fs';
import { join, resolve, extname, relative, dirname } from 'path';
import { homedir, cpus, totalmem, freemem, platform as osPlatform, release, arch, hostname, uptime } from 'os';
import { WebSocketServer } from 'ws';
import * as pty from 'node-pty';

const PORT = 5181;
const IS_WIN = process.platform === 'win32';
const NULL_REDIRECT = IS_WIN ? '2>NUL' : '2>/dev/null';
const OPENCLAW_HOME = process.env.OPENCLAW_HOME || join(homedir(), '.openclaw');
const WORKSPACE = join(OPENCLAW_HOME, 'workspace');
const CONFIG_PATH = join(OPENCLAW_HOME, 'openclaw.json');
const CUSTOM_MODELS_PATH = join(WORKSPACE, 'dashboard-models.json');
const TOKEN_LOG_PATH = join(WORKSPACE, 'dashboard-token-log.json');
const CACHE_TTLS = {
  system: 5000,
  processes: 10000,
  health: 3000,
  agents: 10000,
  cron: 10000,
  models: 15000,
  skills: 30000,
  sessions: 10000,
  openclawStatus: 30000,
  doctor: 30000,
  docsTree: 300000,
  searchItems: 60000,
  updateStatus: 300000,
  permissions: 300000,
  dashboardInit: 5000,
  config: 10000,
};

function resolveDocsPath() {
  if (IS_WIN) {
    const appData = process.env.APPDATA || join(homedir(), 'AppData', 'Roaming');
    const candidates = [
      join(appData, 'npm', 'node_modules', 'openclaw', 'docs'),
      join(homedir(), '.npm-global', 'lib', 'node_modules', 'openclaw', 'docs'),
    ];
    for (const p of candidates) if (existsSync(p)) return p;
    return candidates[0];
  }
  const candidates = [
    '/opt/homebrew/lib/node_modules/openclaw/docs',
    '/usr/local/lib/node_modules/openclaw/docs',
    '/usr/lib/node_modules/openclaw/docs',
  ];
  for (const p of candidates) if (existsSync(p)) return p;
  return candidates[0];
}
const DOCS_PATH = resolveDocsPath();

// ─── Helpers ───
function cli(cmd, timeout = 15000) {
  try {
    return execSync(cmd, { encoding: 'utf-8', timeout, shell: IS_WIN ? 'cmd.exe' : undefined }).trim();
  } catch (e) {
    return null;
  }
}

function cliJSON(cmd, fallback = null, timeout = 15000) {
  const raw = cli(cmd, timeout);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function cliAsync(cmd, timeout = 15000) {
  return new Promise((resolve) => {
    exec(cmd, {
      encoding: 'utf-8',
      timeout,
      shell: IS_WIN ? 'cmd.exe' : undefined,
      windowsHide: true,
      maxBuffer: 10 * 1024 * 1024,
    }, (error, stdout) => {
      if (error) {
        resolve(null);
        return;
      }
      resolve(stdout.trim());
    });
  });
}

async function cliJSONAsync(cmd, fallback = null, timeout = 15000) {
  const raw = await cliAsync(cmd, timeout);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function readJSON(filePath, fallback = null) {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, 'utf-8'));
  } catch { return fallback; }
}

function writeJSON(filePath, data) {
  const dir = dirname(filePath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); } catch { resolve({}); }
    });
  });
}

const responseCache = new Map();

function invalidateCache(...keys) {
  for (const key of keys) {
    if (key) responseCache.delete(key);
  }
}

function invalidateCacheByPrefix(prefix) {
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}

async function withCache(key, ttlMs, loader) {
  const now = Date.now();
  const current = responseCache.get(key);

  if (current?.hasValue && current.expiresAt > now) {
    return current.value;
  }

  if (current?.promise) {
    return current.promise;
  }

  const promise = Promise.resolve()
    .then(loader)
    .then((value) => {
      responseCache.set(key, {
        hasValue: true,
        value,
        expiresAt: Date.now() + ttlMs,
      });
      return value;
    })
    .catch((error) => {
      responseCache.delete(key);
      throw error;
    });

  responseCache.set(key, {
    hasValue: current?.hasValue || false,
    value: current?.value,
    expiresAt: current?.expiresAt || 0,
    promise,
  });

  return promise;
}

function applyTimingHeaders(res, route, startedAt) {
  const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
  const metricName = (route || 'request').replace(/^\/api\//, '').replace(/[^\w-]+/g, '-');
  res.setHeader('Server-Timing', `${metricName || 'request'};dur=${durationMs.toFixed(1)}`);
  res.setHeader('X-OpenClaw-Response-Time', durationMs.toFixed(1));
}

function writeJSONResponse(res, statusCode, payload, route, startedAt) {
  applyTimingHeaders(res, route, startedAt);
  res.writeHead(statusCode);
  res.end(JSON.stringify(payload));
}

// ─── Docs Helper ───
function buildDocsTree(dir, basePath = '') {
  const files = [];
  
  if (!existsSync(dir)) {
    return files;
  }

  for (const name of readdirSync(dir).sort()) {
    const fullPath = join(dir, name);
    const stat = statSync(fullPath);
    const relativePath = join(basePath, name);
    
    if (stat.isDirectory()) {
      const children = buildDocsTree(fullPath, relativePath);
      if (children.length > 0) {
        files.push({
          key: relativePath,
          title: name,
          path: relativePath,
          isLeaf: false,
          children,
        });
      }
    } else if (name.endsWith('.md')) {
      files.push({
        key: relativePath,
        title: name.replace(/\.md$/, ''),
        path: relativePath,
        isLeaf: true,
        size: stat.size,
        modified: stat.mtimeMs,
      });
    }
  }
  
  return files;
}

async function loadSystemMetrics() {
  const raw = await cliAsync(`python3 -c "
import json,os,platform,psutil,time
cpu=psutil.cpu_percent(interval=0.3)
mem=psutil.virtual_memory()
try: disk=psutil.disk_usage('/')
except: disk=psutil.disk_usage('C:/')
try: load=os.getloadavg()
except: load=[0,0,0]
print(json.dumps({'os':platform.system()+' '+platform.release(),'arch':platform.machine(),'hostname':platform.node(),'cpuUsage':round(cpu,1),'memoryTotal':mem.total,'memoryUsed':mem.used,'memoryPercent':round(mem.percent,1),'diskTotal':disk.total,'diskUsed':disk.used,'diskPercent':round(disk.percent,1),'uptime':round(time.time()-psutil.boot_time()),'loadAvg':[round(l,2) for l in load]}))
"`, 5000);
  if (raw) return JSON.parse(raw);

  const memTotal = totalmem();
  const memFree = freemem();
  const memUsed = memTotal - memFree;
  const cpuArr = cpus();
  let cpuUsage = 0;
  if (cpuArr.length > 0) {
    const cpu0 = cpuArr[0].times;
    const total = cpu0.user + cpu0.nice + cpu0.sys + cpu0.idle + cpu0.irq;
    cpuUsage = Math.round(((total - cpu0.idle) / total) * 1000) / 10;
  }
  return {
    os: osPlatform() + ' ' + release(),
    arch: arch(),
    hostname: hostname(),
    cpuUsage,
    memoryTotal: memTotal,
    memoryUsed: memUsed,
    memoryPercent: Math.round((memUsed / memTotal) * 1000) / 10,
    diskTotal: 0,
    diskUsed: 0,
    diskPercent: 0,
    uptime: Math.round(uptime()),
    loadAvg: [0, 0, 0],
  };
}

async function loadProcesses() {
  const raw = await cliAsync(`python3 -c "
import json,psutil,time
kw=['openclaw','node','telegram','python','chrome']
procs_obj=[]
for p in psutil.process_iter(['pid','name','memory_info','status','cmdline']):
  try:
    i=p.info; cmd=' '.join(i.get('cmdline') or []); n=i.get('name','')
    if any(k in cmd.lower() or k in n.lower() for k in kw):
      p.cpu_percent()
      procs_obj.append((p,i))
  except: pass
time.sleep(0.3)
procs=[]
for p,i in procs_obj:
  try:
    cpu=round(p.cpu_percent(),1)
    m=round((i.get('memory_info') and i['memory_info'].rss or 0)/1024/1024,1)
    procs.append({'pid':i['pid'],'name':i.get('name',''),'cmdline':' '.join(i.get('cmdline') or [])[:100],'cpu':cpu,'mem':f'{m} MB','memMb':m,'status':i.get('status','unknown')})
  except: pass
procs.sort(key=lambda x:x['memMb'],reverse=True)
print(json.dumps(procs[:15]))
"`, 8000);
  if (raw) return JSON.parse(raw);

  if (IS_WIN) {
    const ps = await cliAsync('powershell -Command "Get-Process | Where-Object {$_.ProcessName -match \'openclaw|node|python|chrome\'} | Select-Object -First 15 Id,ProcessName,CPU,WorkingSet64 | ConvertTo-Json"', 5000);
    if (ps) {
      try {
        const procs = JSON.parse(ps);
        return (Array.isArray(procs) ? procs : [procs]).map(p => ({
          pid: p.Id,
          name: p.ProcessName,
          cmdline: p.ProcessName,
          cpu: Math.round((p.CPU || 0) * 10) / 10,
          mem: `${Math.round((p.WorkingSet64 || 0) / 1024 / 1024)} MB`,
          memMb: Math.round((p.WorkingSet64 || 0) / 1024 / 1024),
          status: 'running',
        }));
      } catch {}
    }
  }

  return [];
}

async function loadHealth() {
  return cliJSONAsync(`openclaw health --json ${NULL_REDIRECT}`, { ok: false });
}

async function loadAgents() {
  return cliJSONAsync(`openclaw agents list --json ${NULL_REDIRECT}`, []);
}

async function loadCronJobs() {
  return cliJSONAsync(`openclaw cron list --json ${NULL_REDIRECT}`, { jobs: [] });
}

async function loadModels() {
  const cliData = await cliJSONAsync(`openclaw models list --json ${NULL_REDIRECT}`, { models: [] });
  const custom = readJSON(CUSTOM_MODELS_PATH, { models: [] });
  const merged = [...(cliData.models || [])];
  for (const m of (custom.models || [])) {
    if (!merged.find(c => c.key === m.key)) merged.push(m);
  }
  return { count: merged.length, models: merged };
}

async function loadSkills() {
  return cliJSONAsync(`openclaw skills list --json ${NULL_REDIRECT}`, { skills: [] });
}

async function loadSessions(limit = 30) {
  return cliJSONAsync(`openclaw sessions list --json --limit ${limit} ${NULL_REDIRECT}`, []);
}

async function loadOpenClawStatus() {
  const whichCmd = IS_WIN ? 'where openclaw' : 'which openclaw';
  const [binPath, version] = await Promise.all([
    cliAsync(whichCmd),
    cliAsync('openclaw --version'),
  ]);

  if (!binPath) return { installed: false };
  return { installed: true, version: version || 'unknown', path: binPath };
}

function loadMemoryFilesList() {
  const files = [];
  const memPath = join(WORKSPACE, 'MEMORY.md');
  if (existsSync(memPath)) {
    const stat = statSync(memPath);
    files.push({ name: 'MEMORY.md', path: 'MEMORY.md', size: stat.size, modified: stat.mtimeMs });
  }

  const memDir = join(WORKSPACE, 'memory');
  if (existsSync(memDir)) {
    for (const f of readdirSync(memDir).filter(f => f.endsWith('.md')).sort().reverse()) {
      const fp = join(memDir, f);
      const stat = statSync(fp);
      files.push({ name: f, path: `memory/${f}`, size: stat.size, modified: stat.mtimeMs });
    }
  }

  for (const f of ['SOUL.md', 'AGENTS.md', 'USER.md', 'TOOLS.md', 'IDENTITY.md', 'HEARTBEAT.md', 'ROUTING.md', 'TASKSHEET.md']) {
    const fp = join(WORKSPACE, f);
    if (existsSync(fp)) {
      const stat = statSync(fp);
      files.push({ name: f, path: f, size: stat.size, modified: stat.mtimeMs });
    }
  }

  return { workspace: WORKSPACE, files };
}

async function loadDoctor() {
  const [status, health, doctorText] = await Promise.all([
    cliJSONAsync(`openclaw status --json ${NULL_REDIRECT}`, {}),
    withCache('health', CACHE_TTLS.health, loadHealth),
    cliAsync('openclaw doctor 2>&1', 15000),
  ]);

  const issues = [];
  for (const line of (doctorText || '').split('\n')) {
    if (line.includes('✗') || line.includes('WARN') || line.includes('ERROR') || line.includes('⚠')) {
      issues.push({ level: line.includes('ERROR') || line.includes('✗') ? 'error' : 'warn', message: line.trim() });
    } else if (line.includes('✓') || line.includes('OK')) {
      issues.push({ level: 'ok', message: line.trim() });
    }
  }

  return { status, health, issues, raw: doctorText || '' };
}

async function loadDocsTreeData() {
  return buildDocsTree(DOCS_PATH);
}

async function loadUsage() {
  const sessions = await loadSessions(100);
  const modelStats = {};
  const dateStats = {};
  let totalTokens = 0;
  let totalCost = 0;
  let activeSessions = 0;

  for (const session of sessions) {
    const model = session.model || 'unknown';
    if (!modelStats[model]) {
      modelStats[model] = { model, tokens: 0, sessions: 0, cost: 0 };
    }
    modelStats[model].sessions++;
    activeSessions++;

    const tokens = session.tokenCount || session.tokens || Math.floor((session.messageCount || 0) * 500);
    modelStats[model].tokens += tokens;
    totalTokens += tokens;

    let costPer1k = 0.01;
    if (model.includes('claude')) costPer1k = 0.03;
    else if (model.includes('gpt-4')) costPer1k = 0.03;
    else if (model.includes('kimi')) costPer1k = 0.015;
    const cost = (tokens / 1000) * costPer1k;
    modelStats[model].cost += cost;
    totalCost += cost;

    const date = session.createdAt ? new Date(session.createdAt).toISOString().split('T')[0] : 'unknown';
    if (!dateStats[date]) {
      dateStats[date] = { date, tokens: 0, cost: 0, sessions: 0 };
    }
    dateStats[date].tokens += tokens;
    dateStats[date].cost += cost;
    dateStats[date].sessions++;
  }

  return {
    summary: {
      totalTokens,
      totalCost: Math.round(totalCost * 1000) / 1000,
      activeSessions,
      avgTokensPerSession: activeSessions > 0 ? Math.round(totalTokens / activeSessions) : 0,
    },
    byModel: Object.values(modelStats).sort((a, b) => b.tokens - a.tokens),
    byDate: Object.values(dateStats).sort((a, b) => a.date.localeCompare(b.date)),
    rawSessions: sessions.slice(0, 20),
  };
}

async function loadSearchItems() {
  const [cronData, agents, skills, docsTree] = await Promise.all([
    withCache('cron', CACHE_TTLS.cron, loadCronJobs),
    withCache('agents', CACHE_TTLS.agents, loadAgents),
    withCache('skills', CACHE_TTLS.skills, loadSkills),
    withCache('docs-tree', CACHE_TTLS.docsTree, loadDocsTreeData),
  ]);

  const items = [];

  items.push(
    { type: 'page', id: '/', title: '仪表盘', icon: '📊' },
    { type: 'page', id: '/monitor', title: '监控', icon: '📈' },
    { type: 'page', id: '/chat', title: '对话', icon: '💬' },
    { type: 'page', id: '/agents', title: '智能体', icon: '🤖' },
    { type: 'page', id: '/agent-graph', title: '组织图', icon: '🏢' },
    { type: 'page', id: '/models', title: '模型', icon: '☁️' },
    { type: 'page', id: '/cron', title: '定时任务', icon: '⏰' },
    { type: 'page', id: '/memory', title: '向量记忆', icon: '💾' },
    { type: 'page', id: '/skills', title: '技能', icon: '🛠️' },
    { type: 'page', id: '/subagents', title: '子智能体', icon: '🚀' },
    { type: 'page', id: '/docs', title: '文档', icon: '📄' },
    { type: 'page', id: '/terminal', title: '终端', icon: '💻' },
    { type: 'page', id: '/kanban', title: '看板', icon: '📋' },
    { type: 'page', id: '/diagnostics', title: '诊断', icon: '🏥' },
    { type: 'page', id: '/usage', title: '用量分析', icon: '📉' },
    { type: 'page', id: '/keys', title: '密钥管理', icon: '🔑' },
    { type: 'page', id: '/permissions', title: '权限管理', icon: '🔐' },
  );

  for (const job of cronData.jobs || []) {
    items.push({
      type: 'cron',
      id: job.id,
      title: job.name,
      subtitle: `定时任务: ${job.schedule?.expr}`,
      url: '/cron',
    });
  }

  for (const agent of agents) {
    items.push({
      type: 'agent',
      id: agent.id,
      title: agent.identityName || agent.name || agent.id,
      subtitle: `Agent: ${agent.id}`,
      url: '/agents',
      icon: agent.identityEmoji || '🤖',
    });
  }

  for (const skill of skills.skills || []) {
    items.push({
      type: 'skill',
      id: skill.name,
      title: skill.name,
      subtitle: skill.description || '技能',
      url: '/skills',
      icon: skill.emoji || '🛠️',
    });
  }

  const memDir = join(WORKSPACE, 'memory');
  if (existsSync(memDir)) {
    for (const f of readdirSync(memDir).filter(f => f.endsWith('.md'))) {
      items.push({
        type: 'memory',
        id: `memory/${f}`,
        title: f,
        subtitle: '记忆文件',
        url: '/memory',
        icon: '📝',
      });
    }
  }

  function addDocsToItems(nodes) {
    for (const node of nodes) {
      if (node.isLeaf) {
        items.push({
          type: 'doc',
          id: `doc/${node.path}`,
          title: node.title,
          subtitle: '文档',
          url: '/docs',
          icon: '📄',
        });
      } else if (node.children) {
        addDocsToItems(node.children);
      }
    }
  }

  addDocsToItems(docsTree);
  return { items };
}

async function loadUpdateStatus() {
  const [result, currentVersion] = await Promise.all([
    cliJSONAsync(`openclaw update status --json ${NULL_REDIRECT}`, null, 30000),
    cliAsync('openclaw --version'),
  ]);
  if (!result) return { error: 'Failed to check update status' };
  return { ...result, currentVersion: currentVersion?.trim() || undefined };
}

async function loadDashboardInit() {
  const [health, agents, models, metrics] = await Promise.all([
    withCache('health', CACHE_TTLS.health, loadHealth),
    withCache('agents', CACHE_TTLS.agents, loadAgents),
    withCache('models', CACHE_TTLS.models, loadModels),
    withCache('system', CACHE_TTLS.system, loadSystemMetrics),
  ]);
  return { health, agents, models, metrics };
}

async function loadPermissions() {
  if (!IS_WIN) {
    const raw = await cliAsync(`python3 -c "
import json,os,subprocess,sys
services=[
  ('kTCCServiceAccessibility','Accessibility','辅助功能','accessibility','♿','system'),
  ('kTCCServiceScreenCapture','Screen Recording','屏幕录制','privacy','📺','system'),
  ('kTCCServiceSystemPolicyAllFiles','Full Disk Access','完全磁盘访问','privacy','💾','storage'),
  ('kTCCServiceMicrophone','Microphone','麦克风','privacy','🎤','media'),
  ('kTCCServiceCamera','Camera','摄像头','privacy','📷','media'),
  ('kTCCServiceAutomation','Automation','自动化','privacy','⚙️','system'),
  ('kTCCServiceSystemPolicyDesktopFolder','Desktop Access','桌面','privacy','🖥️','storage'),
  ('kTCCServiceSystemPolicyDocumentsFolder','Documents Access','文稿','privacy','📄','storage'),
  ('kTCCServiceSystemPolicyDownloadsFolder','Downloads Access','下载','privacy','⬇️','storage'),
  ('kTCCServiceAddressBook','Contacts','通讯录','privacy','👤','data'),
  ('kTCCServicePhotos','Photos','照片','privacy','🖼️','media'),
  ('kTCCServiceReminders','Reminders','提醒事项','privacy','⏰','data'),
  ('kTCCServiceCalendar','Calendar','日历','privacy','📅','data'),
]
all_rows={}
tcc_paths=[
  '/Library/Application Support/com.apple.TCC/TCC.db',
  os.path.expanduser('~/Library/Application Support/com.apple.TCC/TCC.db')
]
for tcc in tcc_paths:
  if not os.path.exists(tcc): continue
  try:
    r=subprocess.run(['sqlite3',tcc,'SELECT service,client,auth_value FROM access'],capture_output=True,text=True,timeout=5)
    if r.returncode==0 and r.stdout.strip():
      for line in r.stdout.strip().split('\\\\n'):
        parts=line.split('|')
        if len(parts)>=3:
          svc,client,auth=parts[0],parts[1],parts[2]
          if svc not in all_rows: all_rows[svc]=[]
          all_rows[svc].append((client,auth))
  except: pass
perms=[]
for svc,name,nameCn,pane,icon,cat in services:
  rows=all_rows.get(svc,[])
  granted=[c for c,a in rows if a=='2']
  denied=[c for c,a in rows if a in('0','4')]
  status='granted' if granted else ('denied' if denied else 'unknown')
  clients=[{'client':c,'granted':True} for c in granted[:5]]+[{'client':c,'granted':False} for c in denied[:3]]
  perms.append({'service':svc,'name':name,'nameCn':nameCn,'icon':icon,'status':status,'clients':clients,'category':cat,'settingsUrl':f'x-apple.systempreferences:com.apple.preference.security?{pane}'})
print(json.dumps({'platform':'macos','permissions':perms}))
"`, 10000);
    if (raw) {
      try { return JSON.parse(raw); } catch {}
    }
    return {
      platform: 'macos',
      permissions: [
        { service: 'kTCCServiceAccessibility', name: 'Accessibility', nameCn: '辅助功能', icon: '♿', status: 'unknown', clients: [], category: 'system', settingsUrl: 'x-apple.systempreferences:com.apple.preference.security?accessibility' },
        { service: 'kTCCServiceScreenCapture', name: 'Screen Recording', nameCn: '屏幕录制', icon: '📺', status: 'unknown', clients: [], category: 'system', settingsUrl: 'x-apple.systempreferences:com.apple.preference.security?privacy' },
        { service: 'kTCCServiceSystemPolicyAllFiles', name: 'Full Disk Access', nameCn: '完全磁盘访问', icon: '💾', status: 'unknown', clients: [], category: 'storage', settingsUrl: 'x-apple.systempreferences:com.apple.preference.security?privacy' },
        { service: 'kTCCServiceMicrophone', name: 'Microphone', nameCn: '麦克风', icon: '🎤', status: 'unknown', clients: [], category: 'media', settingsUrl: 'x-apple.systempreferences:com.apple.preference.security?privacy' },
        { service: 'kTCCServiceAutomation', name: 'Automation', nameCn: '自动化', icon: '⚙️', status: 'unknown', clients: [], category: 'system', settingsUrl: 'x-apple.systempreferences:com.apple.preference.security?privacy' },
      ],
    };
  }

  const raw = await cliAsync(`powershell -Command "
$caps = @('microphone','webcam','location','contacts','appointments','broadFileSystemAccess','userDataTasks')
$perms = @()
foreach($cap in $caps){
  $path = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\' + $cap
  $val = (Get-ItemProperty -Path $path -Name 'Value' -ErrorAction SilentlyContinue).Value
  $status = if($val -eq 'Allow'){'granted'}elseif($val -eq 'Deny'){'denied'}else{'unknown'}
  $perms += @{service=$cap;status=$status}
}
$perms | ConvertTo-Json
"`, 10000);

  const capMeta = {
    microphone: { name: 'Microphone', nameCn: '麦克风', icon: '🎤', category: 'media', settingsUrl: 'ms-settings:privacy-microphone' },
    webcam: { name: 'Camera', nameCn: '摄像头', icon: '📷', category: 'media', settingsUrl: 'ms-settings:privacy-webcam' },
    location: { name: 'Location', nameCn: '位置', icon: '📍', category: 'system', settingsUrl: 'ms-settings:privacy-location' },
    contacts: { name: 'Contacts', nameCn: '通讯录', icon: '👤', category: 'data', settingsUrl: 'ms-settings:privacy-contacts' },
    appointments: { name: 'Calendar', nameCn: '日历', icon: '📅', category: 'data', settingsUrl: 'ms-settings:privacy-appointments' },
    broadFileSystemAccess: { name: 'File System Access', nameCn: '文件系统访问', icon: '💾', category: 'storage', settingsUrl: 'ms-settings:privacy-broadfilesystemaccess' },
    userDataTasks: { name: 'Tasks', nameCn: '任务', icon: '⏰', category: 'data', settingsUrl: 'ms-settings:privacy-tasks' },
  };

  if (raw) {
    try {
      const items = JSON.parse(raw);
      const arr = Array.isArray(items) ? items : [items];
      return {
        platform: 'windows',
        permissions: arr.map(p => ({
          service: p.service,
          ...(capMeta[p.service] || { name: p.service, nameCn: p.service, icon: '🔒', category: 'system', settingsUrl: 'ms-settings:privacy' }),
          status: p.status || 'unknown',
          clients: [],
        })),
      };
    } catch {}
  }

  return { platform: 'windows', permissions: Object.entries(capMeta).map(([k, v]) => ({ service: k, ...v, status: 'unknown', clients: [] })) };
}

// ─── GET Handlers ───
const getRoutes = {
  '/api/system': () => withCache('system', CACHE_TTLS.system, loadSystemMetrics),
  '/api/processes': () => withCache('processes', CACHE_TTLS.processes, loadProcesses),
  '/api/health': () => withCache('health', CACHE_TTLS.health, loadHealth),
  '/api/agents': () => withCache('agents', CACHE_TTLS.agents, loadAgents),
  '/api/cron': () => withCache('cron', CACHE_TTLS.cron, loadCronJobs),
  '/api/models': () => withCache('models', CACHE_TTLS.models, loadModels),
  '/api/skills': () => withCache('skills', CACHE_TTLS.skills, loadSkills),
  '/api/sessions': () => withCache('sessions:30', CACHE_TTLS.sessions, () => loadSessions(30)),
  '/api/openclaw-status': () => withCache('openclaw-status', CACHE_TTLS.openclawStatus, loadOpenClawStatus),
  '/api/custom-models': () => readJSON(CUSTOM_MODELS_PATH, { models: [] }),

  '/api/token-log': (url) => {
    const urlObj = new URL(url, `http://localhost:${PORT}`);
    const range = urlObj.searchParams.get('range') || 'week';
    const log = readJSON(TOKEN_LOG_PATH, {});
    const today = new Date().toISOString().split('T')[0];

    if (range === 'today') {
      return { date: today, ...(log[today] || { models: {}, total: 0 }) };
    }

    // Return last 7 days
    const result = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      result.push({ date: dateStr, ...(log[dateStr] || { models: {}, total: 0 }) });
    }
    return { days: result };
  },

  // Gateway diagnostics
  '/api/doctor': () => withCache('doctor', CACHE_TTLS.doctor, loadDoctor),

  // Memory files (workspace)
  '/api/memory/files': () => loadMemoryFilesList(),

  '/api/memory/read': () => ({ error: 'Use POST with { path }' }),

  // Subagents
  '/api/subagents': () => withCache('sessions:50', CACHE_TTLS.sessions, async () => ({ sessions: await loadSessions(50) })),

  // Docs API
  '/api/docs': async () => {
    const files = await withCache('docs-tree', CACHE_TTLS.docsTree, loadDocsTreeData);
    return {
      files,
      rootPath: DOCS_PATH,
      count: files.length,
    };
  },
  
  '/api/docs/content': (url) => {
    const urlObj = new URL(url, `http://localhost:${PORT}`);
    const path = urlObj.searchParams.get('path');
    
    if (!path) {
      return { error: 'Missing path parameter' };
    }
    
    // Security: prevent directory traversal
    const safePath = path.replace(/\.\./g, '').replace(/^\//, '');
    const fullPath = join(DOCS_PATH, safePath);
    
    // Ensure path is within docs directory
    if (!fullPath.startsWith(DOCS_PATH)) {
      return { error: 'Invalid path' };
    }
    
    if (!existsSync(fullPath)) {
      return { error: 'File not found', path: safePath };
    }
    
    try {
      const content = readFileSync(fullPath, 'utf-8');
      return { path: safePath, content, size: content.length };
    } catch (e) {
      return { error: e.message };
    }
  },

  // Usage data - analyze sessions for token consumption
  '/api/usage': () => withCache('usage', 30000, loadUsage),

  // API Keys - read from config
  '/api/keys': () => {
    try {
      const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
      const keys = [];

      // Web search key
      if (config.tools?.web?.search?.apiKey) {
        keys.push({
          id: 'web-search',
          name: 'Web Search (Brave)',
          provider: 'brave',
          key: maskKey(config.tools.web.search.apiKey),
          fullKey: config.tools.web.search.apiKey,
          category: 'search',
        });
      }

      // Model provider keys
      if (config.models?.providers) {
        for (const [provider, cfg] of Object.entries(config.models.providers)) {
          if (cfg.apiKey) {
            keys.push({
              id: `model-${provider}`,
              name: `${provider.charAt(0).toUpperCase() + provider.slice(1)} API`,
              provider,
              key: maskKey(cfg.apiKey),
              fullKey: cfg.apiKey,
              category: 'model',
              baseUrl: cfg.baseUrl,
            });
          }
        }
      }

      // Skills keys
      if (config.skills?.entries) {
        for (const [skill, cfg] of Object.entries(config.skills.entries)) {
          if (cfg.apiKey) {
            keys.push({
              id: `skill-${skill}`,
              name: `Skill: ${skill}`,
              provider: skill,
              key: maskKey(cfg.apiKey),
              fullKey: cfg.apiKey,
              category: 'skill',
            });
          }
        }
      }

      // Gateway token
      if (config.gateway?.auth?.token) {
        keys.push({
          id: 'gateway',
          name: 'Gateway Auth',
          provider: 'openclaw',
          key: maskKey(config.gateway.auth.token),
          fullKey: config.gateway.auth.token,
          category: 'gateway',
        });
      }

      return { keys };
    } catch (e) {
      return { keys: [], error: e.message };
    }
  },

  // Kanban board
  '/api/kanban': () => {
    const kanbanPath = join(WORKSPACE, 'kanban.json');
    if (existsSync(kanbanPath)) {
      try {
        return JSON.parse(readFileSync(kanbanPath, 'utf-8'));
      } catch {
        return { columns: { todo: [], inProgress: [], done: [] } };
      }
    }
    return { columns: { todo: [], inProgress: [], done: [] } };
  },

  // Searchable items for CmdK
  '/api/search/items': () => withCache('search-items', CACHE_TTLS.searchItems, loadSearchItems),

  '/api/update-status': () => withCache('update-status', CACHE_TTLS.updateStatus, loadUpdateStatus),

  '/api/config': () => withCache('config', CACHE_TTLS.config, async () => {
    try {
      return JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));
    } catch (e) {
      return { error: e.message };
    }
  }),

  '/api/config/agents': () => withCache('config:agents', CACHE_TTLS.config, loadAgents),
  '/api/config/channels': () => withCache('config:channels', CACHE_TTLS.config, () => cliJSONAsync(`openclaw channels list --json ${NULL_REDIRECT}`, [])),
  '/api/config/plugins': () => withCache('config:plugins', CACHE_TTLS.config, () => cliJSONAsync(`openclaw plugins list --json ${NULL_REDIRECT}`, [])),
  '/api/config/hooks': () => withCache('config:hooks', CACHE_TTLS.config, () => cliJSONAsync(`openclaw hooks list --json ${NULL_REDIRECT}`, [])),
  '/api/dashboard-init': () => withCache('dashboard-init', CACHE_TTLS.dashboardInit, loadDashboardInit),
  '/api/permissions': () => withCache('permissions', CACHE_TTLS.permissions, loadPermissions),
};

// Helper to mask API keys
function maskKey(key) {
  if (!key || key.length <= 8) return '••••••••';
  return key.slice(0, 4) + '•'.repeat(Math.min(key.length - 8, 20)) + key.slice(-4);
}

// ─── POST Handlers ───
// Track active install process
let installProcess = null;
let installLog = [];

const postRoutes = {
  // OpenClaw install (desktop only)
  '/api/openclaw-install': async () => {
    if (installProcess) return { ok: false, error: 'Installation already in progress' };
    installLog = [];
    return new Promise((resolve) => {
      installProcess = spawn('npm', ['install', '-g', 'openclaw@latest'], {
        shell: true,
        env: { ...process.env },
      });
      installProcess.stdout?.on('data', d => installLog.push(d.toString()));
      installProcess.stderr?.on('data', d => installLog.push(d.toString()));
      installProcess.on('close', (code) => {
        installProcess = null;
        invalidateCache('openclaw-status', 'health', 'doctor', 'update-status');
        resolve({ ok: code === 0, log: installLog.join(''), exitCode: code });
      });
      installProcess.on('error', (err) => {
        installProcess = null;
        resolve({ ok: false, error: err.message, log: installLog.join('') });
      });
    });
  },

  // Custom model CRUD
  '/api/custom-models': async (body) => {
    const { action } = body;
    const data = readJSON(CUSTOM_MODELS_PATH, { models: [] });

    if (action === 'add') {
      const { key, name, provider, contextWindow, input, alias, available } = body;
      if (!key || !name) return { error: 'Missing key or name' };
      if (data.models.find(m => m.key === key)) return { error: 'Model key already exists' };
      const tags = [];
      if (alias) tags.push(`alias:${alias}`);
      data.models.push({
        key, name, input: input || 'text', contextWindow: contextWindow || 128000,
        local: false, available: available !== false, tags, provider: provider || '',
        custom: true,
      });
      writeJSON(CUSTOM_MODELS_PATH, data);
      invalidateCache('models', 'dashboard-init');
      return { ok: true };
    }

    if (action === 'update') {
      const { key, name, provider, contextWindow, input, alias, available } = body;
      if (!key) return { error: 'Missing key' };
      const idx = data.models.findIndex(m => m.key === key);
      if (idx === -1) return { error: 'Model not found' };
      const tags = [];
      if (alias) tags.push(`alias:${alias}`);
      data.models[idx] = { ...data.models[idx], name, provider, contextWindow, input, available, tags };
      writeJSON(CUSTOM_MODELS_PATH, data);
      invalidateCache('models', 'dashboard-init');
      return { ok: true };
    }

    if (action === 'delete') {
      const { key } = body;
      if (!key) return { error: 'Missing key' };
      data.models = data.models.filter(m => m.key !== key);
      writeJSON(CUSTOM_MODELS_PATH, data);
      invalidateCache('models', 'dashboard-init');
      return { ok: true };
    }

    return { error: 'Unknown action. Use add, update, or delete.' };
  },

  // Token log recording
  '/api/token-log': async (body) => {
    const { model, tokens } = body;
    if (!model || !tokens) return { error: 'Missing model or tokens' };
    const log = readJSON(TOKEN_LOG_PATH, {});
    const today = new Date().toISOString().split('T')[0];
    if (!log[today]) log[today] = { models: {}, total: 0 };
    if (!log[today].models[model]) log[today].models[model] = { tokens: 0 };
    log[today].models[model].tokens += tokens;
    log[today].total += tokens;

    // Prune entries older than 30 days
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    const cutoffStr = cutoff.toISOString().split('T')[0];
    for (const key of Object.keys(log)) {
      if (key < cutoffStr) delete log[key];
    }

    writeJSON(TOKEN_LOG_PATH, log);
    invalidateCache('usage');
    return { ok: true };
  },

  // Cron CRUD
  '/api/cron/run': async (body) => {
    const { id } = body;
    if (!id) return { error: 'Missing job id' };
    const result = cli(`openclaw cron run ${id} 2>&1`, 30000);
    invalidateCache('cron', 'search-items');
    return { ok: true, result };
  },
  '/api/cron/toggle': async (body) => {
    const { id, enabled } = body;
    if (!id) return { error: 'Missing job id' };
    const cmd = enabled ? 'enable' : 'disable';
    const result = cli(`openclaw cron ${cmd} ${id} 2>&1`);
    invalidateCache('cron', 'search-items');
    return { ok: true, result };
  },
  '/api/cron/delete': async (body) => {
    const { id } = body;
    if (!id) return { error: 'Missing job id' };
    const result = cli(`openclaw cron delete ${id} --yes 2>&1`);
    invalidateCache('cron', 'search-items');
    return { ok: true, result };
  },
  '/api/cron/add': async (body) => {
    const { name, schedule, tz, message, agentId } = body;
    if (!name || !schedule || !message) return { error: 'Missing required fields' };
    let cmd = `openclaw cron add --name "${name}" --schedule "${schedule}" --message "${message}"`;
    if (tz) cmd += ` --tz "${tz}"`;
    if (agentId) cmd += ` --agent "${agentId}"`;
    const result = cli(`${cmd} 2>&1`, 10000);
    invalidateCache('cron', 'search-items');
    return { ok: true, result };
  },

  // Memory read/write
  '/api/memory/read': async (body) => {
    const { path: filePath } = body;
    if (!filePath) return { error: 'Missing path' };
    const safePath = filePath.replace(/\.\./g, '');
    const fullPath = join(WORKSPACE, safePath);
    if (!existsSync(fullPath)) return { error: 'File not found', path: safePath };
    const content = readFileSync(fullPath, 'utf-8');
    return { path: safePath, content };
  },
  '/api/memory/write': async (body) => {
    const { path: filePath, content } = body;
    if (!filePath || content === undefined) return { error: 'Missing path or content' };
    const safePath = filePath.replace(/\.\./g, '');
    const fullPath = join(WORKSPACE, safePath);
    // Ensure directory exists
    const dir = dirname(fullPath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(fullPath, content, 'utf-8');
    invalidateCache('search-items');
    return { ok: true, path: safePath, size: Buffer.byteLength(content) };
  },

  // Subagent operations
  '/api/subagents/spawn': async (body) => {
    const { task, agentId, model } = body;
    if (!task) return { error: 'Missing task' };
    let cmd = `openclaw sessions spawn --task "${task.replace(/"/g, '\\"')}"`;
    if (agentId) cmd += ` --agent "${agentId}"`;
    if (model) cmd += ` --model "${model}"`;
    const result = cli(`${cmd} 2>&1`, 30000);
    invalidateCacheByPrefix('sessions:');
    invalidateCache('usage');
    return { ok: true, result };
  },
  '/api/subagents/kill': async (body) => {
    const { sessionKey } = body;
    if (!sessionKey) return { error: 'Missing sessionKey' };
    const result = cli(`openclaw sessions kill "${sessionKey}" 2>&1`);
    invalidateCacheByPrefix('sessions:');
    invalidateCache('usage');
    return { ok: true, result };
  },

  // Kanban save
  '/api/kanban': async (body) => {
    const kanbanPath = join(WORKSPACE, 'kanban.json');
    writeFileSync(kanbanPath, JSON.stringify(body, null, 2), 'utf-8');
    return { ok: true };
  },

  // Generic CLI exec (for diagnostics etc)
  '/api/exec': async (body) => {
    const { command } = body;
    if (!command) return { error: 'Missing command' };
    // Only allow openclaw commands for safety
    if (!command.startsWith('openclaw ')) return { error: 'Only openclaw commands allowed' };
    const result = cli(`${command} 2>&1`, 30000);
    return { ok: true, result };
  },

  '/api/update-perform': async () => {
    try {
      const oldVersion = cli('openclaw --version');
      if (!oldVersion) return { ok: false, error: 'Cannot determine current version' };

      const status = cliJSON(`openclaw update status --json ${NULL_REDIRECT}`, null, 30000);
      if (!status?.update?.root) return { ok: false, error: 'Cannot determine install path' };

      const root = status.update.root;
      const timestamp = Date.now();
      const backupPath = `${root}.bak-${timestamp}`;

      try {
        if (IS_WIN) {
          execSync(`xcopy /E /I /H /Y "${root}" "${backupPath}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
        } else {
          execSync(`cp -r "${root}" "${backupPath}"`, { encoding: 'utf-8' });
        }
      } catch (e) {
        return { ok: false, error: `Backup failed: ${e.message}` };
      }

      try {
        const updateResult = cliJSON('openclaw update --yes --json', null, 120000);
        const newVersion = cli('openclaw --version');

        if (!newVersion) throw new Error('Cannot verify new version after update');

        if (newVersion === oldVersion && status.availability?.available) {
          throw new Error(`Version unchanged after update (still ${oldVersion})`);
        }

        try {
          execSync('openclaw gateway restart 2>&1', { encoding: 'utf-8', timeout: 15000, shell: IS_WIN ? 'cmd.exe' : undefined });
        } catch (restartErr) {
          try {
            if (IS_WIN) {
              execSync(`rmdir /S /Q "${root}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
              execSync(`move "${backupPath}" "${root}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
            } else {
              execSync(`rm -rf "${root}" && mv "${backupPath}" "${root}"`, { encoding: 'utf-8' });
            }
            return { ok: false, error: `Gateway 重启失败: ${restartErr.message}，已恢复至 ${oldVersion}`, restored: true };
          } catch (restoreErr) {
            return { ok: false, error: `Gateway 重启失败且恢复失败: ${restartErr.message}`, restored: false, restoreError: restoreErr.message };
          }
        }

        try {
          if (IS_WIN) {
            execSync(`rmdir /S /Q "${backupPath}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
          } else {
            execSync(`rm -rf "${backupPath}"`, { encoding: 'utf-8' });
          }
        } catch { /* backup cleanup is non-critical */ }

        invalidateCache('openclaw-status', 'update-status', 'health', 'doctor');
        return { ok: true, oldVersion, newVersion, updateResult };
      } catch (updateErr) {
        let restored = false;
        try {
          if (IS_WIN) {
            execSync(`rmdir /S /Q "${root}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
            execSync(`move "${backupPath}" "${root}"`, { encoding: 'utf-8', shell: 'cmd.exe' });
          } else {
            execSync(`rm -rf "${root}" && mv "${backupPath}" "${root}"`, { encoding: 'utf-8' });
          }
          restored = true;
        } catch (restoreErr) {
          return { ok: false, error: updateErr.message, restored: false, restoreError: restoreErr.message };
        }
        return { ok: false, error: updateErr.message, restored };
      }
    } catch (e) {
      return { ok: false, error: e.message };
    }
  },

  '/api/config': async (body) => {
    try {
      if (body.action === 'write' && body.config) {
        writeFileSync(CONFIG_PATH, JSON.stringify(body.config, null, 2), 'utf-8');
        invalidateCache('config', 'config:agents', 'config:channels', 'config:plugins', 'config:hooks', 'health', 'agents', 'skills', 'dashboard-init', 'search-items');
        return { ok: true };
      }
      const { path: dotPath, value } = body;
      if (!dotPath) return { error: 'Missing path' };
      const result = cli(`openclaw config set ${dotPath} ${JSON.stringify(JSON.stringify(value))} 2>&1`);
      invalidateCache('config', 'config:agents', 'config:channels', 'config:plugins', 'config:hooks', 'health', 'agents', 'skills', 'dashboard-init', 'search-items');
      return { ok: true, result };
    } catch (e) {
      return { error: e.message };
    }
  },

  // Open system settings for a specific permission
  '/api/permissions/open-settings': async (body) => {
    const { url } = body;
    if (!url) return { error: 'Missing url' };
    // Validate: only allow known URL schemes
    if (!url.startsWith('x-apple.systempreferences:') && !url.startsWith('ms-settings:')) {
      return { error: 'Invalid settings URL scheme' };
    }
    const openCmd = IS_WIN ? `start "" "${url}"` : `open "${url}"`;
    cli(openCmd, 5000);
    invalidateCache('permissions');
    return { ok: true };
  },

  // Revoke a permission (macOS only via tccutil)
  '/api/permissions/revoke': async (body) => {
    const { service, bundleId } = body;
    if (!service) return { error: 'Missing service' };
    if (IS_WIN) return { error: 'Not supported on Windows — please use Settings app' };
    const cmd = bundleId
      ? `tccutil reset ${service} "${bundleId}" 2>&1`
      : `tccutil reset ${service} 2>&1`;
    const result = cli(cmd, 10000);
    invalidateCache('permissions');
    return { ok: true, result: result || 'Done' };
  },

  // Update API key
  '/api/keys': async (body) => {
    const { action, id, provider, key, category, baseUrl } = body;

    try {
      const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));

      if (action === 'delete') {
        // Remove key from config
        if (id?.startsWith('model-') && config.models?.providers) {
          const prov = id.replace('model-', '');
          if (config.models.providers[prov]) {
            delete config.models.providers[prov].apiKey;
          }
        } else if (id?.startsWith('skill-') && config.skills?.entries) {
          const skill = id.replace('skill-', '');
          if (config.skills.entries[skill]) {
            delete config.skills.entries[skill].apiKey;
          }
        } else if (id === 'web-search' && config.tools?.web?.search) {
          delete config.tools.web.search.apiKey;
        }
        writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
        invalidateCache('config');
        return { ok: true };
      }

      if (action === 'update' || action === 'add') {
        // Validate key format (basic checks)
        if (!key || key.length < 8) {
          return { error: 'Invalid key format (too short)' };
        }

        // Update config based on category
        if (category === 'model' || id?.startsWith('model-')) {
          if (!config.models) config.models = { providers: {} };
          if (!config.models.providers) config.models.providers = {};
          if (!config.models.providers[provider]) {
            config.models.providers[provider] = {};
          }
          config.models.providers[provider].apiKey = key;
          if (baseUrl) {
            config.models.providers[provider].baseUrl = baseUrl;
          }
        } else if (category === 'skill' || id?.startsWith('skill-')) {
          if (!config.skills) config.skills = { entries: {} };
          if (!config.skills.entries) config.skills.entries = {};
          const skillName = provider || id?.replace('skill-', '') || 'unknown';
          if (!config.skills.entries[skillName]) {
            config.skills.entries[skillName] = {};
          }
          config.skills.entries[skillName].apiKey = key;
        } else if (category === 'search' || id === 'web-search') {
          if (!config.tools) config.tools = { web: { search: {} } };
          if (!config.tools.web) config.tools.web = { search: {} };
          config.tools.web.search.apiKey = key;
        }

        writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
        invalidateCache('config');
        return { ok: true };
      }

      return { error: 'Unknown action' };
    } catch (e) {
      return { error: e.message };
    }
  },
};

// ─── Server ───
const server = createServer(async (req, res) => {
  const requestStartedAt = process.hrtime.bigint();
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = req.url?.split('?')[0];

  // SSE Chat endpoint — streams openclaw agent output token-by-token
  if (req.method === 'POST' && url === '/api/chat') {
    const body = await readBody(req);
    const { message, agent = 'main' } = body;
    if (!message) {
      writeJSONResponse(res, 400, { error: 'message is required' }, url, requestStartedAt);
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const args = ['agent', '--agent', agent, '-m', message, '--timeout', '120'];
    const proc = spawn('openclaw', args, {
      env: { ...process.env },
      cwd: WORKSPACE,
    });

    let closed = false;
    const cleanup = () => { if (!closed) { closed = true; proc.kill(); } };
    req.on('close', cleanup);

    proc.stdout.on('data', (chunk) => {
      if (closed) return;
      const text = chunk.toString();
      res.write(`data: ${JSON.stringify({ type: 'token', content: text })}\n\n`);
    });

    proc.stderr.on('data', (chunk) => {
      if (closed) return;
      const text = chunk.toString();
      if (text.includes('token') || text.includes('消耗')) {
        res.write(`data: ${JSON.stringify({ type: 'meta', content: text.trim() })}\n\n`);
      }
    });

    proc.on('close', (code) => {
      if (closed) return;
      res.write(`data: ${JSON.stringify({ type: 'done', code })}\n\n`);
      res.end();
      closed = true;
    });

    proc.on('error', (err) => {
      if (closed) return;
      res.write(`data: ${JSON.stringify({ type: 'error', content: err.message })}\n\n`);
      res.end();
      closed = true;
    });
    return;
  }

  try {
    if (req.method === 'GET' && getRoutes[url]) {
      const result = await Promise.resolve(getRoutes[url](req.url));
      writeJSONResponse(res, 200, result, url, requestStartedAt);
    } else if (req.method === 'POST' && postRoutes[url]) {
      const body = await readBody(req);
      const result = await postRoutes[url](body);
      writeJSONResponse(res, result.error ? 400 : 200, result, url, requestStartedAt);
    } else {
      writeJSONResponse(res, 404, { error: 'Not found' }, url, requestStartedAt);
    }
  } catch (e) {
    writeJSONResponse(res, 500, { error: e.message }, url, requestStartedAt);
  }
});

// ─── WebSocket Terminal Server ───
const wss = new WebSocketServer({ server, path: '/terminal' });

// Track active PTY sessions
const ptySessions = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const sessionId = url.searchParams.get('id') || `term-${Date.now()}`;
  
  console.log(`[Terminal] New connection: ${sessionId}`);

  // Detect shell
  const shell = process.platform === 'win32' ? 'powershell.exe' : 'zsh';
  const shellArgs = ['-l'];

  // Spawn PTY
  let ptyProcess;
  try {
    ptyProcess = pty.spawn(shell, shellArgs, {
      name: 'xterm-color',
      cols: 80,
      rows: 30,
      cwd: WORKSPACE,
      env: process.env,
    });
  } catch (e) {
    console.error('[Terminal] Failed to spawn PTY:', e.message);
    ws.send(JSON.stringify({ type: 'error', message: 'Failed to spawn terminal' }));
    ws.close();
    return;
  }

  ptySessions.set(sessionId, { ws, pty: ptyProcess });

  // Forward PTY output to WebSocket
  ptyProcess.onData((data) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }));
    }
  });

  ptyProcess.onExit(({ exitCode, signal }) => {
    console.log(`[Terminal] Session ${sessionId} exited: ${exitCode}`);
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'exit', code: exitCode, signal }));
    }
    ptySessions.delete(sessionId);
  });

  // Handle WebSocket messages
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'input':
          ptyProcess.write(data.data);
          break;
        case 'resize':
          ptyProcess.resize(data.cols, data.rows);
          break;
        default:
          console.log('[Terminal] Unknown message type:', data.type);
      }
    } catch (e) {
      // Raw input
      ptyProcess.write(message.toString());
    }
  });

  ws.on('close', () => {
    console.log(`[Terminal] Connection closed: ${sessionId}`);
    ptyProcess.kill();
    ptySessions.delete(sessionId);
  });

  ws.on('error', (err) => {
    console.error(`[Terminal] WebSocket error for ${sessionId}:`, err);
    ptyProcess.kill();
    ptySessions.delete(sessionId);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`📊 OpenClaw Studio API running on http://127.0.0.1:${PORT}`);
  console.log(`   Workspace: ${WORKSPACE}`);
  console.log(`   WebSocket Terminal: ws://127.0.0.1:${PORT}/terminal`);
});
