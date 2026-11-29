import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL, STATIC_PAGES } from '../constants.js';
import { escapeHtml } from '../html-utils.js';
import { toContentDateOnly } from '../../../src/frontend/utils/contentDate.js';
import { loadPatterns } from '../pages/patterns.js';
import CONTENT_PATHS from '../../../src/frontend/data/contentPaths.json' with { type: 'json' };

const DATA = 'src/frontend/data';
const PAGES = 'src/frontend/pages';
const PROJECT_SOURCES = [`${PAGES}/ProjectDetailPage.jsx`, `${DATA}/projects.json`];
const SKILL_SOURCES = [
  `${PAGES}/SkillDetailPage.jsx`,
  `${DATA}/skills.json`,
  `${DATA}/skillsPage.json`,
];

// Files whose content each page shows; its lastmod is the last commit that touched them. Pages left
// out, such as the changelog that loads its releases at runtime, get no lastmod rather than a wrong one.
const PAGE_SOURCES = {
  '/': [
    `${PAGES}/home`,
    `${DATA}/homePage.json`,
    `${DATA}/faq.json`,
    `${DATA}/partners.json`,
    CONTENT_PATHS.blog,
  ],
  '/partners/': [`${PAGES}/PartnersPage.jsx`, `${DATA}/partners.json`, `${DATA}/partnersPage.json`],
  '/blog/': [`${PAGES}/blog/BlogPage.jsx`, CONTENT_PATHS.blog],
  '/skills/': [`${PAGES}/SkillsPage.jsx`, `${DATA}/skills.json`, `${DATA}/skillsPage.json`],
  '/patterns/': [`${PAGES}/PatternsPage.jsx`, `${DATA}/patternsPage.json`, CONTENT_PATHS.patterns],
  '/careers/': [`${PAGES}/CareersPage.jsx`, `${DATA}/careersPage.json`, `${DATA}/jobs.json`],
  '/working-with-us/': [`${PAGES}/WorkingWithUsPage.jsx`, `${DATA}/workingWithUs.json`],
  '/audit/': [`${PAGES}/AuditPage.jsx`, `${DATA}/auditPage.json`],
  '/audit/architecture-review/': [`${PAGES}/ArchitectureReviewPage.jsx`, `${DATA}/auditPage.json`],
  '/about-us/': [`${PAGES}/AboutUsPage.jsx`, `${DATA}/about.json`],
  '/contact/': [`${PAGES}/ContactPage.jsx`],
  '/privacy/': [
    `${PAGES}/PrivacyPage.jsx`,
    'src/frontend/components/legal',
    `${DATA}/legalPages.json`,
  ],
  '/terms/': [`${PAGES}/TermsPage.jsx`, 'src/frontend/components/legal', `${DATA}/legalPages.json`],
};

// Git's own warnings stay out of the build log.
const GIT_OPTIONS = { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] };

// A shallow clone would date every page to the latest commit, which tells Google nothing,
// so lastmod is left out unless the full history is available.
function readCommitDates() {
  try {
    if (
      execFileSync('git', ['rev-parse', '--is-shallow-repository'], GIT_OPTIONS).trim() === 'true'
    ) {
      console.warn('[seo-prerender] Shallow git clone: sitemap pages get no git-based lastmod.');
      return () => '';
    }
  } catch {
    console.warn('[seo-prerender] No git repository: sitemap pages get no git-based lastmod.');
    return () => '';
  }

  return sources =>
    sources
      ? execFileSync('git', ['log', '-1', '--format=%cs', '--', ...sources], GIT_OPTIONS).trim()
      : '';
}

// Page videos, listed with the video sitemap extension so Google can discover them.
function readPageVideos() {
  const readData = name =>
    JSON.parse(fs.readFileSync(path.resolve('src/frontend/data', name), 'utf-8'));
  const home = readData('homePage.json').faq.video;
  const audit = readData('auditPage.json').architect.video;

  return {
    '/': {
      title: `${home.title}: ${home.label}`,
      description: home.description,
      thumbnail: home.poster,
      src: home.src,
      duration: home.duration,
      uploadDate: home.uploadDate,
    },
    '/audit/': {
      title: `ARG Architect: ${audit.title}`,
      description: audit.text,
      thumbnail: audit.cover,
      src: audit.src,
      duration: audit.duration,
      uploadDate: audit.uploadDate,
    },
  };
}

function renderVideo(video) {
  const [minutes, seconds] = video.duration.split(':').map(Number);
  return `
    <video:video>
      <video:thumbnail_loc>${escapeHtml(SITE_URL + video.thumbnail)}</video:thumbnail_loc>
      <video:title>${escapeHtml(video.title)}</video:title>
      <video:description>${escapeHtml(video.description)}</video:description>
      <video:content_loc>${escapeHtml(SITE_URL + video.src)}</video:content_loc>
      <video:duration>${minutes * 60 + seconds}</video:duration>
      <video:publication_date>${video.uploadDate}</video:publication_date>
    </video:video>`;
}

export function generateSitemap({ distDir, blogPostMetas }) {
  const sitemapUrls = [];
  const pageVideos = readPageVideos();
  const getCommitDate = readCommitDates();

  sitemapUrls.push({
    loc: `${SITE_URL}/`,
    priority: '1.0',
    changefreq: 'weekly',
    lastmod: getCommitDate(PAGE_SOURCES['/']),
    video: pageVideos['/'],
  });
  for (const page of STATIC_PAGES) {
    sitemapUrls.push({
      loc: `${SITE_URL}${page.path}`,
      priority: page.priority,
      changefreq: page.changefreq,
      lastmod: getCommitDate(PAGE_SOURCES[page.path]),
      video: pageVideos[page.path],
    });
  }

  for (const meta of blogPostMetas) {
    const entry = {
      loc: `${SITE_URL}/blog/${meta.slug}/`,
      priority: '0.7',
      changefreq: 'yearly',
    };
    entry.lastmod = toContentDateOnly(meta.dateModified || meta.updated || meta.date);
    sitemapUrls.push(entry);
  }

  const skillsPath = path.resolve('src/frontend/data/skills.json');
  if (fs.existsSync(skillsPath)) {
    const { skills = [] } = JSON.parse(fs.readFileSync(skillsPath, 'utf-8'));
    for (const skill of skills) {
      if (skill.slug) {
        sitemapUrls.push({
          loc: `${SITE_URL}/skills/${skill.slug}/`,
          priority: '0.6',
          changefreq: 'monthly',
          lastmod: getCommitDate(SKILL_SOURCES),
        });
      }
    }
  }

  for (const pattern of loadPatterns()) {
    const entry = {
      loc: `${SITE_URL}/patterns/${pattern.slug}/`,
      priority: '0.7',
      changefreq: 'monthly',
    };
    entry.lastmod = toContentDateOnly(pattern.dateModified);
    sitemapUrls.push(entry);
  }

  const projectsPath = path.resolve('src/frontend/data/projects.json');
  if (fs.existsSync(projectsPath)) {
    const projects = JSON.parse(fs.readFileSync(projectsPath, 'utf-8'));
    for (const project of projects) {
      if (project.slug) {
        sitemapUrls.push({
          loc: `${SITE_URL}/projects/${project.slug}/`,
          priority: '0.7',
          changefreq: 'monthly',
          lastmod: getCommitDate(PROJECT_SOURCES),
        });
      }
    }
  }

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${sitemapUrls
  .map(
    u =>
      `  <url>
    <loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${u.video ? renderVideo(u.video) : ''}
  </url>`
  )
  .join('\n')}
</urlset>`;

  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml);
  return sitemapUrls.length;
}
