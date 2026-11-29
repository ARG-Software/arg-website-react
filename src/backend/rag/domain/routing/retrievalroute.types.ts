import type { RagSourceType } from '../sources/ragsource.types.js';
import type { RetrievalCategory, RetrievalTopic } from './retrievalplan.types.js';

export type RetrievalRouteKind =
  | 'audit_offerings'
  | 'blog'
  | 'careers'
  | 'commercial_delivery'
  | 'company_services'
  | 'direct_evidence'
  | 'editorial'
  | 'link_action'
  | 'open_source'
  | 'people'
  | 'portfolio_work'
  | 'technology_quality';

export type BlogRouteKind = 'answer' | 'latest' | 'topic_discovery';

export type CommercialDeliveryKind =
  | 'engagement_duration'
  | 'general_pricing'
  | 'project_budget'
  | 'project_duration'
  | 'timeline_estimate';

export interface IRetrievalRoute {
  kind: RetrievalRouteKind;
  firstPartySourceTypes: RagSourceType[] | null;
  entity: string;
  subject: string;
  technology?: string;
  topic?: RetrievalTopic;
  category?: RetrievalCategory;
  sourceKeys?: string[];
  forceFirstChunks?: boolean;
  blogKind?: BlogRouteKind;
  commercialKind?: CommercialDeliveryKind;
  requiresPersonClarification?: boolean;
  requiresSkillsClarification?: boolean;
}
