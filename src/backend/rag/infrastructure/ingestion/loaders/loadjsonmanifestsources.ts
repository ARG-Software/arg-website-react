import path from 'node:path';

import { flattenJsonToText } from '../extractors/flattenjson.js';
import { createSource } from '../../../application/ingestion/source.factory.js';
import { HOMEPAGE_SECTION_SCOPES } from '../../../application/config/sourcecatalog.config.js';
import type { ISiteLinksJson, ISkillsJson } from '../sitedata.types.js';
import type { IInlineJsonManifestEntry, IJsonManifestEntry } from '../sourcemanifest.types.js';
import type { IRagSource } from '../../../domain/sources/ragsource.types.js';
import { readJsonFile, resolveRoot } from './loaderfiles.js';

export async function loadHomepageSectionSources(
  rootDir: string,
  entry: IJsonManifestEntry
): Promise<IRagSource[]> {
  const filePath = resolveRoot(rootDir, entry.filePath);
  const homepage = await readJsonFile<Record<string, unknown>>(filePath);

  return Object.entries(HOMEPAGE_SECTION_SCOPES).map(([sectionId, scope]) =>
    createSource({
      sourceType: 'homepage',
      sourceKey: scope.sourceKey,
      title: scope.title,
      url: `/#${sectionId}`,
      path: filePath,
      metadata: { source_file: filePath, section_id: sectionId },
      content: flattenJsonToText(homepage[scope.dataKey], `homepage ${scope.title}`, homepage.ragIgnore),
    })
  );
}

export async function loadJsonSource(filePath: string, options: IJsonManifestEntry): Promise<IRagSource> {
  const sourceKey = options.sourceKey ?? path.basename(filePath, path.extname(filePath));
  const json = await readJsonFile(filePath);
  const sourceJson = options.dataKey ? (json as Record<string, unknown>)[options.dataKey] : json;
  const rootIgnore = options.dataKey ? (json as Record<string, unknown>).ragIgnore : [];
  let content: string;
  let chunks: string[] | undefined;
  if (sourceKey === 'site-links') {
    content = formatSiteLinksSource(sourceJson as ISiteLinksJson, options.label);
  } else if (sourceKey === 'agent-skills') {
    chunks = formatAgentSkillChunks(sourceJson as ISkillsJson);
    content = chunks.join('\n\n');
  } else {
    content = flattenJsonToText(sourceJson, options.label, rootIgnore);
  }

  return createSource({
    sourceType: options.sourceType,
    sourceKey,
    title: options.title ?? sourceKey,
    url: options.url,
    path: filePath,
    metadata: {
      ...(options.metadata ?? {}),
      source_file: filePath,
      ...(options.dataKey ? { data_key: options.dataKey } : {}),
    },
    content,
    chunks,
  });
}

// The skills route reads only the first chunk, so it holds the whole catalog.
function formatAgentSkillChunks(skills: ISkillsJson): string[] {
  const catalog = [
    `ARG publishes ${skills.skills.length} agent skills: installable SKILL.md playbooks for coding agents (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot). Repository: ${skills.repository}`,
    ...skills.skills.map(
      skill =>
        `- ${skill.slug} (${skill.category}; ${skill.tags.join(', ')}): ${skill.summary} Install: ${skill.installCommand}`
    ),
  ].join('\n');

  const details = skills.skills.map(skill =>
    [`Agent skill ${skill.slug} (${skill.title}), category ${skill.category}.`, skill.summary, ...skill.does].join('\n')
  );

  return [catalog, ...details];
}

export function loadInlineJsonSource(rootDir: string, options: IInlineJsonManifestEntry): IRagSource {
  const virtualPath = resolveRoot(rootDir, options.virtualPath);

  return createSource({
    sourceType: options.sourceType,
    sourceKey: options.sourceKey,
    title: options.title,
    url: options.url,
    path: virtualPath,
    metadata: { ...(options.metadata ?? {}), source_file: virtualPath },
    content: flattenJsonToText(options.content, options.label),
  });
}

function formatSiteLinksSource(siteLinks: ISiteLinksJson, label = 'ARG links and contact options'): string {
  return [
    `${label}: Visitors can send a message through Gaspar here in the assistant.`,
    `${label}: Primary general email: ${siteLinks.emails?.hello}.`,
    `${label}: Book a meeting: ${siteLinks.calendar?.project}.`,
    `${label}: Book an architecture call for the architecture review: ${siteLinks.calendar?.architecture}.`,
    `${label}: Install ARG Architect (free extension) for Chrome, Brave, Edge, Opera: ${siteLinks.stores?.chrome}.`,
    `${label}: Install ARG Architect (free extension) for Firefox: ${siteLinks.stores?.firefox}.`,
    `${label}: Contact form and project brief: ${siteLinks.forms?.projectBrief}.`,
    `${label}: GitHub: ${siteLinks.socials?.github}.`,
    `${label}: LinkedIn: ${siteLinks.socials?.linkedin}.`,
    `${label}: Medium: ${siteLinks.socials?.medium}.`,
    `${label}: YouTube: ${siteLinks.socials?.youtube}.`,
    `${label}: Portfolio: ${siteLinks.assets?.portfolio}.`,
    `${label}: RSS feed: ${siteLinks.feeds?.rss}.`,
    `${label}: Atom feed: ${siteLinks.feeds?.atom}.`,
  ]
    .filter(line => !line.endsWith(': undefined.'))
    .join('\n');
}
