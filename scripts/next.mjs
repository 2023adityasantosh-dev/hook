// Runs Next.js. Some Windows PCs block its native compiler ("An Application Control policy has
// blocked this file"), so this falls back to the official WebAssembly one, which is slower but allowed.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url), env = { ...process.env }, [command, ...rest] = process.argv.slice(2);
if (process.platform === 'win32' && command !== 'start') {
  try { require(`@next/swc-win32-${process.arch}-msvc`); }
  catch { try { env.NEXT_TEST_WASM_DIR = path.dirname(require.resolve('@next/swc-wasm-nodejs/package.json')); } catch { /* not installed: Next explains */ } }
}
const args = [require.resolve('next/dist/bin/next'), command, ...(command === 'start' ? [] : ['--webpack']), ...rest];
spawn(process.execPath, args, { stdio: 'inherit', env }).on('exit', (code) => process.exit(code ?? 1));
