// Tells Bing about new and changed pages through IndexNow; Bing shares them with the other IndexNow engines.
//   node scripts/indexnow.mjs <changed file> …   pages for these repository files (the GitHub Action passes the push's files)
//   node scripts/indexnow.mjs --all             every URL in the live sitemap
// The key file public/<KEY>.txt proves the submission comes from the site.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const KEY = '9970e6b4f315880319c2436376abe88d';
const root = resolve(import.meta.dirname, '..');
const SITE = readFileSync(resolve(root, 'seo.js'), 'utf8').match(/export const SITE = '([^']+)'/)[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sitemapUrls() {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

/** The pages a push changes: a blog post and its language's blog index, or every site page. */
async function urlsFor(files) {
  const urls = new Set();
  let sitePages = false;
  for (const f of files) {
    const post = f.match(/^blog\/posts\/(?:([a-z]{2})\/)?([^/]+)\.md$/);
    if (post) {
      const prefix = post[1] && post[1] !== 'en' ? `/${post[1]}` : '';
      urls.add(`${SITE}${prefix}/blog/${post[2]}/`).add(`${SITE}${prefix}/blog/`);
    } else if (/^(index\.html|[a-z-]+\/index\.html|src\/locales\/|src\/partials\/|seo\.js$)/.test(f) && !f.startsWith('blog/')) {
      sitePages = true;
    }
  }
  if (sitePages) for (const u of await sitemapUrls()) if (!/\/blog\//.test(u)) urls.add(u);
  return [...urls];
}

/** Waits until Vercel serves the first of the new pages (a post that did not exist before the push). */
async function waitLive(urls) {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(urls[0], { method: 'HEAD' }).catch(() => null);
    if (res?.ok) return true;
    await sleep(15000);
  }
  return false;
}

const args = process.argv.slice(2);
const all = args[0] === '--all';
// After a push, wait for the deploy first: the site pages come from the live sitemap, which then includes new pages.
if (!all) await sleep(120000);
const urls = all ? await sitemapUrls() : await urlsFor(args);
if (!urls.length) {
  console.log('No pages to submit.');
  process.exit(0);
}
if (!all && !(await waitLive(urls))) throw new Error(`${urls[0]} is not live after 10 minutes`);
const host = new URL(SITE).host;
for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch('https://www.bing.com/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  // 200 and 202 mean accepted; 403 means the key file is not (yet) on the site.
  console.log(`IndexNow: ${res.status} for ${urls.slice(i, i + 10000).length} URLs`);
  if (!res.ok) process.exitCode = 1;
}
for (const u of urls.slice(0, 20)) console.log(' ', u);
if (urls.length > 20) console.log(`  … and ${urls.length - 20} more`);
