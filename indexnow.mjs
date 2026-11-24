// Tell IndexNow (Bing, Yandex, Seznam, Naver and others) which pages changed.
//
//   node indexnow.mjs                          every URL in dist/sitemap.xml
//   node indexnow.mjs --changed-from <dist>    only pages whose built HTML differs from <dist>
//   node indexnow.mjs --wait <commit>          first wait until salarytrio.com serves <commit>
//   node indexnow.mjs --dry-run                print the URLs without submitting
//
// CI runs it after every push to main (see .github/workflows/ci.yml). Run `node build.mjs` first.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const host = 'salarytrio.com';
const key = '7f3a9c4e2b81d605a4e9f1c3b728d506';
const keyLocation = `https://${host}/${key}.txt`;

const args = process.argv.slice(2);
function option(name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`${name} needs a value`);
  return args[i + 1];
}
const changedFrom = option('--changed-from');
const waitFor = option('--wait');
const dryRun = args.includes('--dry-run');

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const allUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!allUrls.length) throw new Error('No URLs found in dist/sitemap.xml');

function pageFile(url) {
  const path = new URL(url).pathname.replace(/^\/|\/$/g, '');
  return path ? `${path}.html` : 'index.html';
}

let urlList = allUrls;
if (changedFrom) {
  if (existsSync(join(changedFrom, 'sitemap.xml'))) {
    urlList = allUrls.filter((url) => {
      const before = join(changedFrom, pageFile(url));
      return !existsSync(before) || !readFileSync(before).equals(readFileSync(join(dist, pageFile(url))));
    });
  } else {
    console.log(`No previous build at ${changedFrom}; treating every page as changed.`);
  }
}

if (!urlList.length) {
  console.log('No indexable page changed; nothing to submit.');
  process.exit(0);
}
console.log(`Changed pages:\n  ${urlList.join('\n  ')}`);
if (dryRun) process.exit(0);

async function liveText(url) {
  const response = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store' });
  return response.ok ? (await response.text()).trim() : null;
}

// Vercel deploys on its own schedule, so wait until the site serves this commit (or a later
// commit that contains it) before telling crawlers to come and look.
if (waitFor) {
  const deadline = Date.now() + 15 * 60_000;
  for (;;) {
    const live = await liveText(`https://${host}/version.txt`);
    if (live === waitFor) break;
    if (live && /^[0-9a-f]{40}$/.test(live)) {
      try {
        execFileSync('git', ['fetch', '--quiet', 'origin', live], { cwd: root, stdio: 'ignore' });
        execFileSync('git', ['merge-base', '--is-ancestor', waitFor, live], { cwd: root, stdio: 'ignore' });
        console.log(`Site is on ${live.slice(0, 7)}, which includes ${waitFor.slice(0, 7)}.`);
        break;
      } catch {}
    }
    if (Date.now() > deadline) {
      console.error(`Gave up after 15 minutes: the site still serves ${live ?? 'no version.txt'}, not ${waitFor}.`);
      process.exit(1);
    }
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
}

if ((await liveText(keyLocation)) !== key) {
  console.error(`${keyLocation} does not serve the IndexNow key, so the submission would be rejected.`);
  process.exit(1);
}

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation, urlList }),
});

console.log(`IndexNow submitted ${urlList.length} URL(s) -> HTTP ${response.status} ${response.statusText}`);
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
