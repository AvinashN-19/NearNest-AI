import { spawn } from 'node:child_process'

const isWin = process.platform === 'win32'
const npmCmd = isWin ? 'npm.cmd' : 'npm'

const apiProc = spawn(process.execPath, ['server/index.js'], { stdio: 'inherit' })
const viteProc = spawn(npmCmd, ['run', 'dev'], { stdio: 'inherit', shell: isWin })

function shutdown() {
  apiProc.kill()
  viteProc.kill()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
