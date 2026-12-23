import { readdir, readFile, writeFile, chmod, chown } from 'node:fs/promises';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';

const api = `${process.env.PISTON_URL ?? 'http://piston:2000'}/api/v2`;

async function request(path, options = {}, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const body = options.body ?? null;
    const req = httpRequest(`${api}${path}`, {
      method: options.method ?? 'GET',
      headers: options.headers,
      timeout,
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error(`Piston ${path} returned HTTP ${response.statusCode}`));
          return;
        }
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch (error) { reject(error); }
      });
      response.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error(`Piston ${path} timed out after ${timeout} ms`)));
    req.on('error', reject);
    req.end(body);
  });
}

const hasRuntime = (runtimes, name) => runtimes.some(runtime =>
  runtime.language === name || runtime.aliases?.includes(name));

async function ensureRuntime(name, packageLanguages) {
  if (hasRuntime(await request('/runtimes'), name)) return;
  const catalog = await request('/packages');
  const chosen = catalog.filter(item => packageLanguages.includes(item.language))
    .sort((a, b) => b.language_version.localeCompare(a.language_version, undefined, { numeric: true }))[0];
  if (!chosen) throw new Error(`No Piston package found for ${name}`);
  console.log(`Installing ${name} ${chosen.language_version}`);
  await request('/packages', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ language: chosen.language, version: chosen.language_version }),
  }, 1800000);
  for (let attempt = 0; attempt < 20; attempt++) {
    if (hasRuntime(await request('/runtimes'), name)) return;
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  throw new Error(`Piston installed ${name}, but it did not appear in /runtimes`);
}

async function replacePackageScripts(language, fileName, content) {
  const root = join('/piston/packages', language);
  const versions = await readdir(root, { withFileTypes: true });
  if (!versions.some(version => version.isDirectory())) throw new Error(`No installed ${language} package`);
  for (const version of versions.filter(item => item.isDirectory())) {
    const target = join(root, version.name, fileName);
    const existing = await readFile(target, 'utf8').catch(() => null);
    if (existing === content) continue;
    await writeFile(target, content);
    await chmod(target, 0o755);
    await chown(target, 1001, 1001);
    console.log(`Updated ${language}/${version.name}/${fileName}`);
  }
}

const javaCompile = `#!/usr/bin/env bash
for f in "$@"; do
    case "$f" in
        *.java) ;;
        *) mv "$f" "\${f}.java" ;;
    esac
done
javac -J-XX:ActiveProcessorCount=2 -J-XX:+TieredCompilation -J-XX:TieredStopAtLevel=1 -encoding UTF-8 *.java
`;
const javaRun = `#!/usr/bin/env bash
main="\${1%.java}"
shift
exec java -XX:ActiveProcessorCount=2 "$main" "$@"
`;
const gccCompile = `#!/usr/bin/env bash
set -e
case "\${PISTON_LANGUAGE}" in
    c)
        for f in "$@"; do
            case "$f" in
                *.c) ;;
                *) mv "$f" "\${f}.c" ;;
            esac
        done
        gcc -std=c11 *.c -lm
        ;;
    c++)
        for f in "$@"; do
            case "$f" in
                *.cpp) ;;
                *) mv "$f" "\${f}.cpp" ;;
            esac
        done
        g++ -std=c++17 *.cpp
        ;;
    d)
        rename 's/.code$/\\.d/' "$@"
        gdc *.d
        ;;
    fortran)
        rename 's/.code$/\\.f90/' "$@"
        gfortran *.f90
        ;;
    *)
        echo "How did you get here? (\${PISTON_LANGUAGE})"
        exit 1
        ;;
esac
chmod +x a.out
`;

async function smoke(language, fileName, source) {
  const result = await request('/execute', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ language, version: '*', files: [{ name: fileName, content: source }],
      stdin: '', run_timeout: 2000, run_memory_limit: 268435456 }),
  }, 60000);
  if (result.compile && result.compile.code !== 0) throw new Error(`${language} compiler smoke test failed`);
  if (result.run?.code !== 0 || result.run?.stdout?.trim() !== '5') {
    throw new Error(`${language} execution smoke test failed`);
  }
  console.log(`${language} runtime ready`);
}

await ensureRuntime('python', ['python']);
await ensureRuntime('java', ['java', 'openjdk', 'jdk']);
await ensureRuntime('c++', ['gcc']);
await replacePackageScripts('java', 'compile', javaCompile);
await replacePackageScripts('java', 'run', javaRun);
await replacePackageScripts('gcc', 'compile', gccCompile);
await smoke('python', 'main.py', 'print(5)');
await smoke('java', 'Main.java', 'public class Main { public static void main(String[] args) { System.out.println(5); } }');
await smoke('c++', 'main.cpp', '#include <iostream>\nint main() { std::cout << 5; }');
