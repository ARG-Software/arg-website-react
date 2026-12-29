import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBlocks } from '../../../src/frontend/utils/blog/articleContent.js';
import {
  buildBlogPostStaticContent,
  buildProjectStaticContent,
  buildSkillStaticContent,
  injectStaticContent,
} from '../../../plugins/seo-prerender/static-content.js';
import {
  buildCrawlableBlock,
  injectCrawlableBlock,
} from '../../../plugins/seo-prerender/crawlable-block.js';

test('renders complete blog content inside the React root', () => {
  const blocks = parseBlocks(
    `Intro with [\`ARG\`](https://arg.software), **strong \`defaults\`**, and \`inline code\`.\n\n## Architecture\n\n- **Use \`Result\`.** Safe by default\n- Production ready\n\n\`\`\`js\nconst safe = true;\n\`\`\``
  );
  const content = buildBlogPostStaticContent(
    {
      title: 'Engineering article',
      slug: 'engineering-article',
      author: 'ARG',
      authorUrl: 'https://www.linkedin.com/company/arg-software',
      reviewedOn: 'September 17, 2026',
    },
    blocks
  );
  const html = injectStaticContent('<body><div id="root"></div></body>', content);

  assert.match(html, /<div id="root"><div class="page-wrapper" data-prerendered-content>/);
  assert.match(html, /page-header page-header--small page-header--article bp-article-page-header/);
  assert.match(html, /page-header__heading-line/);
  assert.match(html, /<h2 id="architecture"/);
  assert.match(html, /Safe by default/);
  assert.match(html, /const safe = true;/);
  assert.match(html, /href="https:\/\/arg\.software"/);
  assert.match(
    html,
    /<a href="https:\/\/arg\.software"[^>]*><code class="inline-markdown-code">ARG<\/code><\/a>/
  );
  assert.match(
    html,
    /<strong>strong <code class="inline-markdown-code">defaults<\/code><\/strong>/
  );
  assert.match(
    html,
    /<span class="bp-list-label">Use <code class="inline-markdown-code">Result<\/code>\.<\/span>/
  );
  assert.match(html, /<code class="inline-markdown-code">inline code<\/code>/);
  assert.match(html, /<em>Reviewed on September 17, 2026\.<\/em><\/p>\s*<\/article>/);
  assert.doesNotMatch(html, /bp-header-meta">[^<]*Reviewed on/);
  assert.match(
    html,
    /<a href="https:\/\/www\.linkedin\.com\/company\/arg-software" rel="author noopener noreferrer">ARG<\/a>/
  );
  assert.doesNotMatch(html, /aria-hidden="true"/);
});

test('renders a blank-separated ordered list as one ol', () => {
  const blocks = parseBlocks('1. First\n\n1. Second\n\n1. Third');
  const content = buildBlogPostStaticContent(
    {
      title: 'Engineering article',
      slug: 'engineering-article',
      author: 'ARG',
    },
    blocks
  );

  assert.equal((content.match(/<ol class="bp-list bp-list--ordered">/g) || []).length, 1);
  assert.equal((content.match(/<li class="bp-list-item">/g) || []).length, 3);
});

test('renders a pipe table as an HTML table', () => {
  const blocks = parseBlocks('| Tag | Size |\n| --- | --- |\n| `a:3b` | <2 GB |');
  const content = buildBlogPostStaticContent(
    { title: 'Engineering article', slug: 'engineering-article', author: 'ARG' },
    blocks
  );

  assert.match(content, /<th scope="col">Tag<\/th>/);
  assert.match(
    content,
    /<td><code class="inline-markdown-code">a:3b<\/code><\/td><td>&lt;2 GB<\/td>/
  );
});

test('renders complete project evidence inside semantic sections', () => {
  const content = buildProjectStaticContent({
    title: 'Payment Platform',
    intro: 'A payment platform.',
    description: 'Built with [Partner](https://example.com/).',
    subtitle: 'Fintech',
    client: 'Example Client',
    timeline: 'Two years',
    services: ['Architecture', 'Backend'],
    stack: 'Node, Kafka',
    challenge: 'First challenge.\n\nFinal challenge evidence.',
    solution: ['Designed the switch', 'Tested settlement'],
    impact: 'Processed production payments.',
    metrics: [
      { value: '2000', suffix: '+', label: 'Transactions per second' },
      { value: '770', displayValue: '770 ms', label: 'Average transfer time' },
    ],
  });

  assert.match(content, /<main>/);
  assert.match(content, /Final challenge evidence\./);
  assert.match(content, /Tested settlement/);
  assert.match(content, /Processed production payments\./);
  assert.match(content, /Featured engagement<\/dt><dd>Two years/);
  assert.match(content, /2000\+/);
  assert.match(content, /770 ms/);
  assert.match(content, /Transactions per second/);
});

test('renders skill install command and what it does for crawlers', () => {
  const content = buildSkillStaticContent({
    title: 'Clean Code',
    summary: 'Keep changes small.',
    installCommand: 'npx skills add https://github.com/ARG-Software/skills --skill clean-code',
    does: ['Prefer the simplest readable implementation.'],
    usedWhen: 'Refactors and reviews.',
    body: 'Helpers appear only when reused.',
  });

  assert.match(content, /page-header page-header--small/);
  assert.match(content, /page-header__heading-line">Clean Code/);
  assert.match(content, /text-color-gradiant">for coding agents\./);
  assert.match(
    content,
    /npx skills add https:\/\/github.com\/ARG-Software\/skills --skill clean-code/
  );
  assert.match(content, /Prefer the simplest readable implementation\./);
  assert.match(content, /href="\/skills\/"/);
});

test('links related pages from the prerendered navigation', () => {
  const content = buildBlogPostStaticContent(
    { title: 'Engineering article', slug: 'engineering-article' },
    parseBlocks('Intro.'),
    [{ href: '/blog/other-post/', label: 'Other post' }]
  );

  assert.match(content, /<a href="\/blog\/">Blog<\/a>/);
  assert.match(content, /<a href="\/blog\/other-post\/">Other post<\/a>/);
});

test('renders the crawlable block as the only h1 inside the React root', () => {
  const html = injectCrawlableBlock(
    '<body><div id="root"></div></body>',
    buildCrawlableBlock('Page heading', { description: 'Page description.' })
  );

  assert.match(html, /<div id="root"><main data-prerendered-content>\s*<h1>Page heading<\/h1>/);
  assert.match(html, /<\/nav>\s*<\/main><\/div><\/body>/);
});
