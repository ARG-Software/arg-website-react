import fs from 'node:fs';
import { NAV_LINKS } from './constants.js';
import { escapeHtml } from './html-utils.js';
import { getHeadingId, splitArticleTitle } from '../../src/frontend/utils/blog/articleHelpers.js';
import { parseInlineMarkdown } from '../../src/frontend/utils/inlineMarkdown.js';

const SKILLS_PAGE = JSON.parse(
  fs.readFileSync(new URL('../../src/frontend/data/skillsPage.json', import.meta.url), 'utf8')
);

const IMAGE_SIZES = JSON.parse(
  fs.readFileSync(new URL('../../src/frontend/data/blogImageSizes.json', import.meta.url), 'utf8')
);

const EXTERNAL_HREF_PATTERN = /^https?:\/\//i;

export function injectStaticContent(html, content) {
  // Function replacer: content such as C# `$"..."` would otherwise be read as `$&` patterns.
  return html.replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}

export function buildBlogPostStaticContent(meta, blocks, relatedLinks = []) {
  const heroImageIndex = blocks.findIndex(block => block.type === 'image');
  const heroImage = heroImageIndex >= 0 ? blocks[heroImageIndex] : null;
  const articleBlocks = blocks.filter((_, index) => index !== heroImageIndex);
  const headerMeta = [meta.date, meta.readTime].filter(Boolean).map(escapeHtml).join(' · ');
  const author = escapeHtml(meta.author || 'ARG Software');
  const authorLink = meta.authorUrl
    ? `<a href="${escapeHtml(meta.authorUrl)}" rel="author noopener noreferrer">${author}</a>`
    : author;
  const titleLines = splitArticleTitle(meta.title || meta.slug).map(
    (line, index) =>
      `<div class="heading_line"><span class="${
        index === 1 ? 'page-header__heading-line text-color-gradiant' : 'page-header__heading-line'
      }">${escapeHtml(line)}</span></div>`
  );

  return `<div class="page-wrapper" data-prerendered-content>
  <main class="main-wrapper">
    <header class="page-header page-header--small page-header--article bp-article-page-header">
      <div class="page-header__inner page-header__inner--single">
        <div class="page-header__lead">
          <h1>${titleLines.join('')}</h1>
          ${meta.subtitle ? `<p class="page-header__subtitle">${escapeHtml(meta.subtitle)}</p>` : ''}
          <p class="bp-header-meta">${headerMeta}${headerMeta ? ' · ' : ''}${authorLink}</p>
        </div>
      </div>
    </header>
    <section class="bp-body background-color-white padding-section-large border-radius-all">
      <div class="bp-body-inner container container--section padding-global">
        <article class="bp-content">
          ${heroImage ? renderImage(heroImage, 'bp-hero-figure') : ''}
          ${articleBlocks.map(renderBlogBlock).join('\n          ')}
          ${meta.reviewedOn ? `<p class="bp-p"><em>Reviewed on ${escapeHtml(meta.reviewedOn)}.</em></p>` : ''}
        </article>
      </div>
    </section>
    ${renderNavigation([{ href: '/blog/', label: 'Blog' }, ...relatedLinks])}
  </main>
</div>`;
}

export function buildSkillStaticContent(skill, relatedLinks = []) {
  const does = (skill.does || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');
  const detailTitleLine = SKILLS_PAGE.hero?.detailTitleLine || 'for coding agents.';
  const detail = SKILLS_PAGE.detail;
  const title = key =>
    `<h2>${escapeHtml(detail[`${key}Label`])} <span class="text-color-gradiant">${escapeHtml(detail[`${key}Highlight`])}</span></h2>`;

  return `<div class="page-wrapper" data-prerendered-content>
  <main class="main-wrapper">
    <header class="page-header page-header--small">
      <div class="page-header__inner page-header__inner--single">
        <div class="page-header__lead">
          <h1>
            <div class="heading_line"><span class="page-header__heading-line">${escapeHtml(skill.title)}</span></div>
            <div class="heading_line"><span class="page-header__heading-line text-color-gradiant">${escapeHtml(detailTitleLine)}</span></div>
          </h1>
          <p class="page-header__subtitle">${escapeHtml(SKILLS_PAGE.hero.detailSubtitle)}</p>
        </div>
      </div>
    </header>
    <section class="sk-section padding-section-large background-color-white">
      <h2>${escapeHtml(detail.overviewLabel)}</h2>
      <p>${escapeHtml(skill.summary || '')}</p>
      ${title('install')}
      <pre><code>${escapeHtml(skill.installCommand || '')}</code></pre>
      ${title('does')}
      <ul>${does}</ul>
      ${title('usedWhen')}
      <p>${escapeHtml(skill.usedWhen || '')}</p>
      <p>${escapeHtml(skill.body || '')}</p>
    </section>
    ${renderNavigation([{ href: '/skills/', label: 'AI Skills' }, ...relatedLinks])}
  </main>
</div>`;
}

export function buildPatternStaticContent(pattern, relatedLinks = []) {
  return `<div class="page-wrapper" data-prerendered-content>
  <main class="main-wrapper">
    <header class="page-header page-header--small page-header--article bp-article-page-header">
      <div class="page-header__inner page-header__inner--single">
        <div class="page-header__lead">
          <h1>
            <div class="heading_line"><span class="page-header__heading-line">${escapeHtml(pattern.title)}</span></div>
            <div class="heading_line"><span class="page-header__heading-line text-color-gradiant">${escapeHtml(pattern.category || '')}</span></div>
          </h1>
          ${pattern.subtitle ? `<p class="page-header__subtitle">${escapeHtml(pattern.subtitle)}</p>` : ''}
        </div>
      </div>
    </header>
    <section class="bp-body background-color-white padding-section-large border-radius-all">
      <div class="bp-body-inner container container--section padding-global">
        <article class="bp-content">
          ${pattern.blocks.map(renderBlogBlock).join('\n          ')}
        </article>
      </div>
    </section>
    ${renderNavigation([{ href: '/patterns/', label: 'Patterns' }, ...relatedLinks])}
  </main>
</div>`;
}

export function buildProjectStaticContent(project, projectLinks = []) {
  const services = project.services.map(service => `<li>${escapeHtml(service)}</li>`).join('');
  const solution = project.solution.map(item => `<li>${escapeHtml(item)}</li>`).join('');
  const metrics = project.metrics
    .map(
      metric =>
        `<li><strong>${escapeHtml(`${metric.displayValue || metric.value}${metric.suffix || ''}`)}</strong> ${escapeHtml(metric.label)}</li>`
    )
    .join('');
  const description = (project.description || '')
    .split('\n\n')
    .filter(Boolean)
    .map(paragraph => `<p class="prp-section-text">${renderInlineText(paragraph)}</p>`)
    .join('');
  const challenge = project.challenge
    .split('\n\n')
    .map(paragraph => `<p class="prp-section-text">${renderInlineText(paragraph)}</p>`)
    .join('');

  return `<div class="prp-page" data-prerendered-content>
  <main>
    <header class="page-header page-header--small page-header--with-aside">
      <div class="page-header__inner">
        <h1>
          <div class="heading_line"><span class="page-header__heading-line">${escapeHtml(project.title)}</span></div>
          <div class="heading_line"><span class="page-header__heading-line text-color-gradiant">${escapeHtml(project.subtitle)}</span></div>
        </h1>
        <p class="page-header__subtitle">${escapeHtml(project.intro)}</p>
      </div>
    </header>
    <section class="prp-overview padding-section-large border-radius-top background-color-white">
      <div class="container container--section padding-global">
        <h2 class="prp-section-heading">Overview</h2>
        ${description}
        <dl>
          <dt>Category</dt><dd>${escapeHtml(project.subtitle)}</dd>
          <dt>Client</dt><dd>${escapeHtml(project.client)}</dd>
          <dt>Featured engagement</dt><dd>${escapeHtml(project.timeline)}</dd>
          <dt>Technology</dt><dd>${escapeHtml(project.stack)}</dd>
        </dl>
        <h2>Services</h2>
        <ul>${services}</ul>
      </div>
    </section>
    <section class="prp-story padding-section-large background-color-white">
      <div class="container container--section padding-global">
        <h2 class="prp-section-heading">The Problem <span class="text-color-gradiant">what had to be solved</span></h2>
        ${challenge}
        <h2 class="prp-section-heading">The Approach <span class="text-color-gradiant">how we made it work</span></h2>
        <ul class="prp-solution-list">${solution}</ul>
      </div>
    </section>
    <section class="prp-results padding-section-large border-radius-bottom background-color-white">
      <div class="container container--section padding-global">
        <h2 class="prp-section-heading">Results <span class="text-color-gradiant">by the numbers</span></h2>
        <p class="prp-section-text">${renderInlineText(project.impact)}</p>
        <ul class="prp-results-cards">${metrics}</ul>
      </div>
    </section>
    ${renderNavigation(projectLinks)}
  </main>
</div>`;
}

function renderBlogBlock(block) {
  switch (block.type) {
    case 'lead':
      return `<p class="bp-lead">${renderInlineText(block.text)}</p>`;
    case 'paragraph':
      return `<p class="bp-p">${renderInlineText(block.text)}</p>`;
    case 'heading':
      return `<h2 id="${getHeadingId(block.text)}" class="bp-h2">${escapeHtml(block.text)}</h2>`;
    case 'subheading':
      return `<h3 id="${getHeadingId(block.text)}" class="bp-h3">${escapeHtml(block.text)}</h3>`;
    case 'ordered-list':
      return renderList(block.items, 'ol', 'bp-list bp-list--ordered');
    case 'list':
      return renderList(block.items, 'ul', 'bp-list');
    case 'callout':
      return `<blockquote class="bp-callout">${renderInlineText(block.text)}</blockquote>`;
    case 'code':
      return `<pre class="bp-code-pre"><code>${escapeHtml(block.text)}</code></pre>`;
    case 'table':
      return renderTable(block);
    case 'image':
      return renderImage(block, 'bp-figure');
    default:
      return '';
  }
}

function renderList(items, tag, className) {
  const listItems = items
    .map(item => {
      const label = item.label
        ? `<span class="bp-list-label">${renderInlineText(item.label)}</span> `
        : '';
      return `<li class="bp-list-item">${label}${renderInlineText(item.text)}</li>`;
    })
    .join('');
  return `<${tag} class="${className}">${listItems}</${tag}>`;
}

function renderTable({ header, rows }) {
  const headerCells = header.map(cell => `<th scope="col">${renderInlineText(cell)}</th>`).join('');
  const bodyRows = rows
    .map(row => `<tr>${row.map(cell => `<td>${renderInlineText(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="bp-table-scroll"><table class="bp-table"><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
}

function renderImage(image, className) {
  const caption = image.caption ? `<figcaption>${escapeHtml(image.caption)}</figcaption>` : '';
  const [width, height] = IMAGE_SIZES[image.src] || [];
  const size = width ? ` width="${width}" height="${height}"` : '';
  return `<figure class="${className}"><img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt || '')}"${size} class="bp-image" loading="lazy">${caption}</figure>`;
}

function renderInlineText(text) {
  return renderInlineParts(parseInlineMarkdown(text));
}

function renderInlineParts(parts) {
  return parts
    .map(part => {
      if (part.type === 'link') {
        const externalAttributes = EXTERNAL_HREF_PATTERN.test(part.href)
          ? ' target="_blank" rel="noopener noreferrer"'
          : '';
        return `<a href="${escapeHtml(part.href)}"${externalAttributes}>${renderInlineParts(part.parts)}</a>`;
      }
      if (part.type === 'strong') return `<strong>${renderInlineParts(part.parts)}</strong>`;
      if (part.type === 'code') {
        return `<code class="inline-markdown-code">${escapeHtml(part.text)}</code>`;
      }
      return escapeHtml(part.text);
    })
    .join('');
}

function renderNavigation(extraLinks) {
  const links = [...NAV_LINKS, ...extraLinks]
    .map(link => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`)
    .join('\n      ');
  return `<nav aria-label="Site navigation">
      ${links}
    </nav>`;
}
