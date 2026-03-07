// System metrics - fetched via shell commands through gateway
import { invokeGateway } from './gateway';

export interface SystemMetrics {
  os: string;
  arch: string;
  hostname: string;
  cpuUsage: number;
  memoryTotal: number;
  memoryUsed: number;
  memoryPercent: number;
  diskTotal: number;
  diskUsed: number;
  diskPercent: number;
  uptime: number;
  loadAvg: number[];
}

export async function getSystemMetrics(): Promise<SystemMetrics> {
  const result = await invokeGateway<{ content: { text: string }[] }>({
    tool: 'exec',
    args: {
      command: `python3 -c "
import json, os, platform, psutil, time
cpu = psutil.cpu_percent(interval=0.5)
mem = psutil.virtual_memory()
disk = psutil.disk_usage('/')
load = os.getloadavg()
print(json.dumps({
    'os': platform.system() + ' ' + platform.release(),
    'arch': platform.machine(),
    'hostname': platform.node(),
    'cpuUsage': cpu,
    'memoryTotal': mem.total,
    'memoryUsed': mem.used,
    'memoryPercent': mem.percent,
    'diskTotal': disk.total,
    'diskUsed': disk.used,
    'diskPercent': disk.percent,
    'uptime': time.time() - psutil.boot_time(),
    'loadAvg': list(load)
}))
"`,
    },
  });
  // Parse exec result - the tool returns content array
  const text = typeof result === 'string' ? result :
    Array.isArray(result) ? (result as { text: string }[])[0]?.text :
    (result as { content: { text: string }[] })?.content?.[0]?.text || '{}';
  // Extract JSON from the text (may contain extra output)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return jsonMatch ? JSON.parse(jsonMatch[0]) : {} as SystemMetrics;
}
