import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, existsSync, statSync, rmSync } from 'node:fs';
import { resolve, dirname, relative, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import MarkdownIt from 'markdown-it';
import { researchReferences } from '../src/references.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_URL = 'https://mathborgess.github.io/ai-security-wiki/';
const REPO = 'https://github.com/MathBorgess/ai-security-wiki';
const RESEARCH_MANIFEST = 'sources/research.json';
export const escapeHtml = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stripFrontmatter = text => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
const slug = text => text.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*#_]/g, '').replace(/\s+/g, ' ').trim();
const walk = dir => readdirSync(resolve(ROOT, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : e.isFile() && e.name.endsWith('.md') ? [`${dir}/${e.name}`] : []);
const pagePath = source => source === 'site/index.md' ? 'index.html' : source.replace(/\.md$/, '.html');
const mdPath = source => source === 'site/index.md' ? 'index.md' : source;

export function publicSources() {
  return ['site/index.md', 'README.md', 'README.pt-BR.md', 'CONTRIBUTING.md', 'SECURITY.md', ...walk('wiki'), ...walk('guides'), ...walk('docs'), 'examples/tenant-boundary.md', 'skills/audit-ai-security/SKILL.md', ...walk('skills/audit-ai-security/references'), 'skills/map-attack-surface/SKILL.md', ...walk('skills/map-attack-surface/references'), 'skills/ask-cyber-specialist/SKILL.md', ...walk('skills/ask-cyber-specialist/references')].sort();
}

export function siteUrl(value = DEFAULT_URL) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('SITE_URL must be an HTTP(S) origin and optional path');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

export function renderMarkdown(text, source, sources, base, markdown = false) {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  // Source table cells use a bare <br> for line breaks; render only that tag, keeping raw HTML disabled.
  md.core.ruler.push('source_line_breaks', state => {
    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) continue;
      block.children = block.children.flatMap(token => {
        if (token.type !== 'text' || !/<br\s*\/?>/i.test(token.content)) return [token];
        return token.content.split(/<br\s*\/?>/i).flatMap((part, index) => {
          const text = Object.assign(new state.Token('text', '', 0), { content: part });
          return index ? [new state.Token('hardbreak', 'br', 0), text] : [text];
        });
      });
    }
  });
  const headings = [];
  const used = new Map();
  const rewrite = href => {
    if (/^(https?:|mailto:|#)/i.test(href)) return href;
    const [path, fragment] = href.split('#');
    const resolved = posix.normalize(posix.join(posix.dirname(source), decodeURIComponent(path)));
    if (sources.has(resolved)) return new URL(markdown ? mdPath(resolved) : pagePath(resolved), base).href + (fragment ? `#${fragment}` : '');
    if (resolved === RESEARCH_MANIFEST) return new URL(resolved, base).href + (fragment ? `#${fragment}` : '');
    // Files that are not public documentation remain explicit repository links.
    return `${REPO}/blob/main/${resolved.split('/').map(encodeURIComponent).join('/')}` + (fragment ? `#${fragment}` : '');
  };
  const linkRule = md.renderer.rules.link_open || ((tokens, i, options, env, self) => self.renderToken(tokens, i, options));
  md.renderer.rules.link_open = (tokens, i, options, env, self) => {
    tokens[i].attrSet('href', rewrite(tokens[i].attrGet('href')));
    return linkRule(tokens, i, options, env, self);
  };
  // A source image is a link, not an automatically fetched third-party resource.
  md.renderer.rules.image = (tokens, i) => `<a href="${escapeHtml(rewrite(tokens[i].attrGet('src')))}">${escapeHtml(tokens[i].content || 'Source image')}</a>`;
  md.renderer.rules.heading_open = (tokens, i, options, env, self) => {
    const title = tokens[i + 1].content;
    const stem = slug(title) || 'section';
    const count = used.get(stem) || 0;
    used.set(stem, count + 1);
    const id = count ? `${stem}-${count}` : stem;
    tokens[i].attrSet('id', id);
    if (tokens[i].tag === 'h2') headings.push({ title: plain(title), id });
    return self.renderToken(tokens, i, options);
  };
  return { html: md.render(stripFrontmatter(text)), headings, rewrite };
}

export function buildSite({ output = resolve(ROOT, '_site'), url = DEFAULT_URL } = {}) {
  const base = siteUrl(url);
  const files = publicSources();
  const sources = new Set(files);
  const catalog = JSON.parse(readFileSync(resolve(ROOT, 'data/catalog.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'sources/manifest.json'), 'utf8'));
  const sourceHash = createHash('sha256').update(readFileSync(resolve(ROOT, 'data/catalog.json'))).digest('hex');
  if (sourceHash !== manifest.hashes['data/catalog.json']) throw new Error('Catalog hash mismatch');
  // Only clean this generator's own marked output; never remove an arbitrary directory.
  const marker = resolve(output, '.ai-security-site');
  if (existsSync(output)) {
    if (!existsSync(marker)) throw new Error('Refusing to replace an unmarked output directory');
    rmSync(output, { recursive: true });
  }
  mkdirSync(output, { recursive: true });
  writeFileSync(marker, 'Generated by scripts/site.mjs\n');
  const emit = (name, value) => { const path = resolve(output, name); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, value); };
  const href = source => new URL(pagePath(source), base).href;
  const records = [...catalog.risks.map(r => ({ ...r, kind: 'Risk', sourceFile: `wiki/risks/${r.number}.md` })), ...catalog.controls.map(c => ({ ...c, kind: 'Control', sourceFile: `wiki/controls/${c.number}.md` })), ...researchReferences.map(r => ({ id: r.name, title: r.title, kind: 'Reference', sourceFile: r.path }))];
  const catalogByFile = new Map(records.map(r => [r.sourceFile, r]));
  const navigation = [
    ['Audit checklist', 'guides/agent-security-checklist.md'], ['MCP security', 'guides/mcp-security.md'], ['Prompt injection', 'guides/prompt-injection.md'],
    ['Security research', 'wiki/research/index.md'], ['Evidence playbook', 'guides/evidence-driven-audit.md'],
    ['System architecture', 'wiki/index.md'], ['All controls', 'wiki/controls.md'], ['Connect your agent', 'docs/clients.md'], ['MCP tool contract', 'docs/mcp.md'],
    ['Sources and caveats', 'wiki/source-issues.md'], ['What was tested', 'docs/validation.md'], ['About the project', 'README.md'],
  ];
  const pages = [];
  for (const source of files) {
    let raw = readFileSync(resolve(ROOT, source), 'utf8');
    const home = source === 'site/index.md';
    const record = catalogByFile.get(source);
    const title = plain(stripFrontmatter(raw).match(/^# (.+)$/m)?.[1] || source);
    const description = home ? 'Explore 97 DASF risks and 73 controls for ML, GenAI and AI agent security. Audit checklists, MCP security guidance and a local MCP reference server.'
      : (record ? `${record.id}: ${record.title}. ${plain(record.description || '')}` : plain(stripFrontmatter(raw).replace(/^# .+\n/, '').split(/\n\s*\n/).find(p => p.trim() && !p.startsWith('#')) || title)).slice(0, 180);
    const canonical = new URL(home ? '' : pagePath(source), base).href;
    const alternate = new URL(mdPath(source), base).href;
    const rendered = renderMarkdown(raw, source, sources, base);
    let article = rendered.html;
    if (home) {
      const rows = records.map(r => `<tr data-kind="${r.kind}"><td><a href="${href(r.sourceFile)}">${escapeHtml(r.id)}</a></td><td><a href="${href(r.sourceFile)}">${escapeHtml(r.title)}</a></td><td>${r.kind}</td></tr>`).join('');
      article += `<section aria-label="Searchable security reference"><form class="search" role="search"><label for="query">Find a risk, control or research guide<input id="query" type="search" placeholder="Try PentAGI, memory or DASF-64" autocomplete="off"></label><label for="kind">Show<select id="kind"><option value="all">All references</option><option value="Risk">Risks</option><option value="Control">Controls</option><option value="Reference">Research guides</option></select></label></form><p id="result-count" role="status">${records.length} references. Search filters this list locally.</p><div class="table-wrap"><table id="reference-list"><caption>DASF risks and controls, plus complementary research guides</caption><thead><tr><th scope="col">Reference</th><th scope="col">Name</th><th scope="col">Type</th></tr></thead><tbody>${rows}</tbody></table></div><p id="no-results" hidden>No matching references. Try fewer words, a DASF ID, or clear the filters.</p><noscript><p>Search needs JavaScript. All ${records.length} references remain available in the table.</p></noscript></section>`;
      raw += '\n' + records.map(r => `- [${r.id}: ${r.title}](${new URL(mdPath(r.sourceFile), base).href})`).join('\n') + '\n';
    }
    const language = source === 'README.pt-BR.md' ? 'pt-BR' : 'en';
    const schema = { '@context': 'https://schema.org', '@type': home ? 'CollectionPage' : 'TechArticle', name: title, description, url: canonical, inLanguage: language, author: { '@type': 'Person', name: 'Matheus Borges', url: 'https://github.com/MathBorgess' }, isPartOf: { '@type': 'WebSite', name: 'AI Security Wiki', url: base.href }, license: 'https://creativecommons.org/licenses/by-sa/4.0/' };
    const jsonLd = JSON.stringify(schema).replace(/</g, '\\u003c');
    const toc = rendered.headings.map(h => `<li><a href="#${h.id}">${escapeHtml(h.title)}</a></li>`).join('');
    const nav = navigation.map(([label, file]) => `<a href="${href(file)}"${file === source ? ' aria-current="page"' : ''}>${label}</a>`).join('');
    const css = new URL('assets/site.css', base).href;
    const pageTitle = home ? 'AI Agent Security & MCP Risk Reference | AI Security Wiki' : `${title} | AI Security Wiki`;
    const html = `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(pageTitle)}</title><meta name="description" content="${escapeHtml(description)}"><meta name="author" content="Matheus Borges"><meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${canonical}"><link rel="alternate" type="text/markdown" href="${alternate}"><link rel="describedby" href="${new URL('llms.txt', base).href}"><link rel="sitemap" type="application/xml" href="${new URL('sitemap.xml', base).href}">
<meta property="og:type" content="${home ? 'website' : 'article'}"><meta property="og:site_name" content="AI Security Wiki"><meta property="og:title" content="${escapeHtml(pageTitle)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${canonical}"><meta name="twitter:card" content="summary">
<link rel="icon" href="${new URL('assets/favicon.svg', base).href}" type="image/svg+xml"><link rel="stylesheet" href="${css}"><script type="application/ld+json">${jsonLd}</script><script src="${new URL('assets/search.js', base).href}" defer></script></head>
<body><a class="skip" href="#main">Skip to content</a><header class="masthead"><a class="brand" href="${base.href}">AI Security Wiki<span>Evidence before assurance.</span></a><nav aria-label="Primary"><a href="${href('guides/agent-security-checklist.md')}">Audit guide</a><a href="${base.href}#explore-the-reference">Reference</a><a href="${href('docs/clients.md')}">Use the MCP</a><a href="${REPO}">GitHub</a></nav></header>
<div class="layout${home ? ' home' : ''}"><aside class="sidebar"><details open><summary>In this reference</summary><nav aria-label="Documentation">${nav}</nav></details><p>DASF 3.0<br>Source snapshot<br><time datetime="2026-10-22">22 October 2026</time></p><a href="${href('README.pt-BR.md')}" lang="pt-BR">Leia em português</a></aside>
<main id="main">${home ? '' : `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="${base.href}">Reference library</a><span aria-hidden="true"> / </span><span>${escapeHtml(record ? record.kind : source.startsWith('guides/') ? 'Guides' : 'Documentation')}</span></nav>`}<article>${article}</article><div class="document-tools"><a href="${alternate}">Read Markdown</a><a href="${REPO}/blob/main/${source}">View source</a><a href="${REPO}/issues/new?title=${encodeURIComponent(`Reference correction: ${title}`)}">Suggest a correction</a></div></main>
<aside class="contents" aria-label="On this page"><p>On this page</p><ol>${toc}</ol></aside></div>
<footer><p>Built by <a href="https://github.com/MathBorgess">Matheus Borges</a> to study and share defensive AI security. Independent of Databricks.</p><p><a href="${href('wiki/sources.md')}">Sources & attribution</a> · <a href="${REPO}/blob/main/NOTICE">CC BY-SA knowledge / Apache-2.0 code</a> · <a href="${new URL('llms.txt', base).href}">For agents</a> · <a href="${new URL('sitemap.xml', base).href}">Sitemap</a></p></footer></body></html>\n`;
    emit(pagePath(source), html);
    // Same public source text, with absolute Markdown links for direct retrieval.
    const converted = raw.replace(/\]\(([^)]+)\)/g, (all, link) => /^https?:|^mailto:|^#/i.test(link) ? all : `](${renderMarkdown('', source, sources, base, true).rewrite(link)})`);
    emit(mdPath(source), converted);
    pages.push({ source, title, url: canonical, markdown: alternate, sha256: createHash('sha256').update(converted).digest('hex') });
  }
  mkdirSync(resolve(output, 'assets'), { recursive: true });
  for (const asset of ['site.css', 'search.js', 'favicon.svg']) cpSync(resolve(ROOT, `site/${asset}`), resolve(output, `assets/${asset}`));
  for (const [family, filename] of [['source-sans-3', 'source-sans-3-latin-wght-normal.woff2'], ['source-serif-4', 'source-serif-4-latin-wght-normal.woff2']]) {
    cpSync(resolve(ROOT, `node_modules/@fontsource-variable/${family}/files/${filename}`), resolve(output, `assets/${filename}`));
    cpSync(resolve(ROOT, `node_modules/@fontsource-variable/${family}/LICENSE`), resolve(output, `assets/${family}-LICENSE.txt`));
  }
  for (const file of ['data/catalog.json', 'sources/manifest.json', RESEARCH_MANIFEST, 'THIRD_PARTY_NOTICES.txt', 'CITATION.cff']) { mkdirSync(dirname(resolve(output, file)), { recursive: true }); cpSync(resolve(ROOT, file), resolve(output, file)); }
  const index = pages.map(p => `- [${p.title}](${p.markdown})`).join('\n');
  emit('document-index.md', '# Complete document index\n\n' + index + '\n');
  const llms = readFileSync(resolve(ROOT, 'llms.txt'), 'utf8').replace(/\]\(([^)]+)\)/g, (all, link) => /^https?:/i.test(link) ? all : `](${new URL(link, base).href})`);
  emit('llms.txt', llms + `\n## Complete index\n\n- [All public documents](${new URL('document-index.md', base).href}): titles and direct Markdown URLs\n`);
  emit('site-manifest.json', JSON.stringify({ schema_version: 1, site_url: base.href, source_snapshot: catalog.retrieved_on, pages }, null, 2) + '\n');
  emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages.map(p => `<url><loc>${escapeHtml(p.url)}</loc></url>`).join('\n') + '\n</urlset>\n');
  const policy = `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', base).href}\n`;
  emit(base.pathname === '/' ? 'robots.txt' : 'robots.example.txt', base.pathname === '/' ? policy : '# Example only: deploy at the origin root to take effect.\n' + policy);
  emit('.nojekyll', '');
  emit('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | AI Security Wiki</title><link rel="stylesheet" href="${new URL('assets/site.css', base).href}"></head><body><main><h1>That reference is not here.</h1><p>The link may be outdated. <a href="${base.href}">Search the risk and control library</a> or <a href="${href('wiki/index.md')}">browse the index</a>.</p></main></body></html>`);
  return { output, pageCount: pages.length, referenceCount: records.length, pages };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = buildSite({ url: process.env.SITE_URL || DEFAULT_URL });
  console.log(`Built ${result.pageCount} static pages and ${result.referenceCount} reference entries in ${result.output}`);
}
