// The retrieval planner names the technology (e.g. "Go", ".NET"). These checks confirm that a
// retrieved chunk really mentions it, for names that a plain word match would get wrong.
const TECHNOLOGY_ALIASES: Array<{ names: string[]; pattern: RegExp; searchTerms: string[] }> = [
  // Case-sensitive, so the English verb "go" is not read as the language.
  { names: ['go', 'golang'], pattern: /\b(?:Go|[Gg]olang)\b/u, searchTerms: ['Go', 'Golang'] },
  // Case-sensitive, so the English verb "react" is not read as the library.
  { names: ['react', 'react.js', 'reactjs'], pattern: /\bReact(?:\.?js)?\b/u, searchTerms: ['React'] },
  { names: ['c#', 'csharp', 'c sharp'], pattern: /(?:^|[^a-z0-9])c#(?=$|[^a-z0-9])/iu, searchTerms: ['C#'] },
  {
    names: ['.net', 'dotnet', '.net core'],
    pattern: /(?:^|[^a-z0-9])(?:\.net|dotnet)(?=$|[^a-z0-9])/iu,
    searchTerms: ['.NET', 'dotnet'],
  },
  {
    names: ['asp.net', 'aspnet', 'asp.net core'],
    pattern: /(?:^|[^a-z0-9])(?:asp\.?net|\.net|dotnet)(?:\s+core)?(?=$|[^a-z0-9])/iu,
    searchTerms: ['ASP.NET', 'ASP.NET Core', '.NET', 'dotnet'],
  },
  { names: ['kubernetes', 'k8s'], pattern: /\b(?:kubernetes|k8s)\b/iu, searchTerms: ['Kubernetes', 'k8s'] },
  { names: ['vue', 'vue.js', 'vuejs'], pattern: /\bvue(?:\.?js)?\b/iu, searchTerms: ['Vue'] },
  { names: ['node', 'node.js', 'nodejs'], pattern: /\bnode(?:\.?js)?\b/iu, searchTerms: ['Node'] },
];

export function getTechnologyEvidencePattern(technology: string): RegExp {
  const alias = findAlias(technology);

  if (alias) {
    return alias.pattern;
  }

  const escapedTerms = technology
    .trim()
    .split(/\s+/u)
    .map(term => term.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));

  return new RegExp(`(?:^|[^a-z0-9])${escapedTerms.join('\\s+')}(?=$|[^a-z0-9])`, 'iu');
}

export function getTechnologySearchTerms(technology: string): string[] {
  return findAlias(technology)?.searchTerms ?? [technology];
}

export function removeIdioms(content: string): string {
  return content.replace(/\bgo[-\s]+to\b/giu, '');
}

export function isDisqualifyingTechnologyEvidence(content: string, technology: string): boolean {
  if (!findAlias(technology)?.names.includes('go')) {
    return false;
  }

  return (
    /\bnot evidence\b.{0,120}\b(?:uses?|using)\b.{0,40}\b(?:go|golang)\b/iu.test(content) ||
    /\bdo not say\b.{0,120}\b(?:uses?|using)\b.{0,40}\b(?:go|golang)\b/iu.test(content) ||
    /\bonly claim existing use\b.{0,120}\b(?:go|golang)\b/iu.test(content)
  );
}

function findAlias(technology: string) {
  const name = technology.trim().toLowerCase();
  return TECHNOLOGY_ALIASES.find(alias => alias.names.includes(name));
}
