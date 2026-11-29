import type { IPageContext } from '../conversation/pagecontext.types.js';
import type { RagSourceType } from '../sources/ragsource.types.js';
import type { IRetrievalPlan, RetrievalTopic } from './retrievalplan.types.js';
import type { IRetrievalRoute } from './retrievalroute.types.js';
import { TECHNICAL_WRITING_SOURCE_TYPES } from '../claims/technologyclaims.js';
import { normalizeName } from '../shared/text.js';
import { isCompanyOrTeamEntity } from '../technologies/technologynames.js';

export type { IRetrievalRoute, RetrievalRouteKind } from './retrievalroute.types.js';

export const BLOG_SOURCE_TYPES: RagSourceType[] = ['blog_post'];
export const OFFICIAL_WEBSITE_SOURCE_TYPES: RagSourceType[] = [
  'homepage',
  'about',
  'project',
  'partner',
  'careers',
  'working_with_us',
];
export const FAQ_SOURCE_TYPES: RagSourceType[] = ['faq'];
export const CAREERS_SOURCE_TYPES: RagSourceType[] = ['careers'];
export const TRUSTED_EXTERNAL_SOURCE_TYPES: RagSourceType[] = ['external_page'];
export const DIRECT_EVIDENCE_SOURCE_TYPES: RagSourceType[] = [
  ...OFFICIAL_WEBSITE_SOURCE_TYPES,
  ...FAQ_SOURCE_TYPES,
];

const AGENT_SKILLS_SOURCE_KEY = 'agent-skills';
const AUDIT_OFFERING_SOURCE_KEYS = [
  'arg-architect',
  'report-review',
  'architecture-review',
  'pricing-overview',
];
const TECHNICAL_TOPICS: RetrievalTopic[] = ['technology', 'architecture', 'engineering_practice'];

// The retrieval planner classifies each item (category, topic, technology), so routing reads those fields
// instead of matching words in the question.
export function resolveRetrievalRoute(
  retrievalQuestion: string,
  plan: Pick<IRetrievalPlan, 'mode' | 'entity' | 'subject' | 'technology' | 'topic' | 'category'>,
  knownProjectNames: string[] = [],
  pageContext: IPageContext | null = null
): IRetrievalRoute {
  if (plan.category === 'privacy' || plan.category === 'terms') {
    return createLegalPolicyRoute(plan.category);
  }

  if (plan.category === 'gaspar_profile') {
    return {
      kind: 'company_services',
      firstPartySourceTypes: ['homepage'],
      entity: 'Gaspar',
      subject: plan.subject || 'assistant profile',
      sourceKeys: ['assistant-profile'],
      forceFirstChunks: true,
    };
  }

  if (plan.mode === 'article_discovery') {
    return {
      kind: 'blog',
      blogKind: plan.category === 'latest_articles' ? 'latest' : 'topic_discovery',
      firstPartySourceTypes: BLOG_SOURCE_TYPES,
      entity: plan.entity,
      subject: plan.subject,
    };
  }

  if (plan.category === 'audit_offerings') {
    return {
      kind: 'audit_offerings',
      firstPartySourceTypes: ['working_with_us'],
      entity: plan.entity,
      subject: plan.subject,
      sourceKeys: AUDIT_OFFERING_SOURCE_KEYS,
    };
  }

  const projectEntity = resolveProjectEntity(`${retrievalQuestion} ${plan.entity} ${plan.subject}`, plan.entity, knownProjectNames);
  const planWithResolvedEntity = projectEntity ? { ...plan, entity: projectEntity } : plan;

  if (plan.category === 'open_source') {
    return createRoute('open_source', ['homepage'], plan);
  }

  if (plan.category === 'external_link') {
    return createRoute('link_action', ['homepage'], plan);
  }

  if (plan.category === 'project_budget') {
    return createCommercialRoute(projectEntity ? 'project_budget' : 'general_pricing', planWithResolvedEntity);
  }

  if (plan.category === 'engagement_duration' || plan.category === 'project_duration') {
    return createCommercialRoute(projectEntity ? plan.category : 'timeline_estimate', planWithResolvedEntity);
  }

  if (plan.category === 'timeline_estimate' || plan.category === 'general_pricing') {
    return createCommercialRoute(plan.category, planWithResolvedEntity);
  }

  // Explaining a technical topic draws on articles and pattern pages; listing articles stays blog-only.
  if (plan.mode === 'editorial') {
    return {
      kind: 'blog',
      blogKind: 'answer',
      firstPartySourceTypes: TECHNICAL_WRITING_SOURCE_TYPES,
      entity: plan.entity,
      subject: plan.subject,
    };
  }

  if (plan.category === 'unresolved_person' && !plan.entity) {
    return {
      kind: 'people',
      firstPartySourceTypes: DIRECT_EVIDENCE_SOURCE_TYPES,
      entity: '',
      subject: plan.subject,
      requiresPersonClarification: true,
    };
  }

  if (plan.category === 'careers') {
    // The careers sources state whether any roles or internships are open.
    return {
      ...createRoute('careers', CAREERS_SOURCE_TYPES, plan),
      sourceKeys: ['careers-page', 'jobs'],
      forceFirstChunks: true,
    };
  }

  if (plan.category === 'agent_skills' || (plan.category === 'unclear_skills' && isSkillsPage(pageContext))) {
    return createAgentSkillsRoute(plan);
  }

  if (plan.category === 'unclear_skills') {
    return {
      kind: 'company_services',
      firstPartySourceTypes: DIRECT_EVIDENCE_SOURCE_TYPES,
      entity: plan.entity,
      subject: plan.subject,
      requiresSkillsClarification: true,
    };
  }

  if (projectEntity) {
    return createRoute(
      'portfolio_work',
      ['homepage', 'project', 'partner', 'local_document'],
      planWithResolvedEntity
    );
  }

  if (plan.technology || TECHNICAL_TOPICS.includes(plan.topic)) {
    return createRoute('technology_quality', DIRECT_EVIDENCE_SOURCE_TYPES, plan);
  }

  return createRoute('company_services', DIRECT_EVIDENCE_SOURCE_TYPES, plan);
}

function createRoute(
  kind: IRetrievalRoute['kind'],
  firstPartySourceTypes: RagSourceType[] | null,
  plan: Pick<IRetrievalPlan, 'entity' | 'subject'>
): IRetrievalRoute {
  return {
    kind,
    firstPartySourceTypes,
    entity: plan.entity,
    subject: plan.subject,
  };
}

function createCommercialRoute(
  commercialKind: NonNullable<IRetrievalRoute['commercialKind']>,
  plan: Pick<IRetrievalPlan, 'entity' | 'subject'>
): IRetrievalRoute {
  return {
    kind: 'commercial_delivery',
    commercialKind,
    firstPartySourceTypes: DIRECT_EVIDENCE_SOURCE_TYPES,
    entity: plan.entity,
    subject: plan.subject,
  };
}

function createLegalPolicyRoute(category: 'privacy' | 'terms'): IRetrievalRoute {
  return {
    kind: 'company_services',
    firstPartySourceTypes: ['homepage'],
    entity: 'ARG Software',
    subject:
      category === 'privacy'
        ? 'AI assistant conversations storage history messages data retention encrypted privacy policy'
        : 'terms of service legal terms conditions liability confidentiality payment governing law',
    sourceKeys: [category === 'privacy' ? 'privacy-policy' : 'terms-of-service'],
  };
}

function isSkillsPage(pageContext: IPageContext | null): boolean {
  const pathname = pageContext?.pathname?.replace(/\/+$/, '') || '';
  return (
    pathname === '/skills' || Boolean(pageContext?.sourceKeys?.includes(AGENT_SKILLS_SOURCE_KEY))
  );
}

function createAgentSkillsRoute(plan: Pick<IRetrievalPlan, 'entity' | 'subject'>): IRetrievalRoute {
  return {
    kind: 'company_services',
    firstPartySourceTypes: ['homepage'],
    entity: plan.entity,
    subject: plan.subject || 'agent skills',
    sourceKeys: [AGENT_SKILLS_SOURCE_KEY],
    forceFirstChunks: true,
  };
}

function resolveProjectEntity(
  routeText: string,
  entity: string,
  knownProjectNames: string[]
): string {
  if (entity && !isCompanyOrTeamEntity(entity)) {
    return entity;
  }

  const normalizedRouteText = normalizeName(routeText);
  const match = knownProjectNames.find(projectName =>
    normalizedRouteText.includes(normalizeName(projectName))
  );

  return match ?? '';
}
