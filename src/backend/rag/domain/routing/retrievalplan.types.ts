export type RetrievalMode = 'direct_evidence' | 'editorial' | 'article_discovery';

export type RetrievalTopic =
  | 'technology'
  | 'architecture'
  | 'engineering_practice'
  | 'business_system'
  | 'industry'
  | 'location'
  | 'other';

// What kind of question the item is. The retrieval planner chooses it, so routing works in any language.
export type RetrievalCategory =
  | 'general'
  | 'audit_offerings'
  | 'privacy'
  | 'terms'
  | 'gaspar_profile'
  | 'latest_articles'
  | 'open_source'
  | 'external_link'
  | 'project_budget'
  | 'project_duration'
  | 'engagement_duration'
  | 'timeline_estimate'
  | 'general_pricing'
  | 'careers'
  | 'agent_skills'
  | 'unclear_skills'
  | 'unresolved_person'
  | 'top_projects'
  | 'person_profile';

export interface IRetrievalQuestionPlan {
  query: string;
  mode: RetrievalMode;
  entity: string;
  subject: string;
  // Canonical name of the one technology the item asks about (e.g. "Angular", ".NET"), or "".
  technology: string;
  topic: RetrievalTopic;
  category: RetrievalCategory;
  // True when the item asks about the page the visitor is viewing ("this project", "here").
  currentPage: boolean;
}

export interface IRetrievalPlan extends IRetrievalQuestionPlan {
  questions?: IRetrievalQuestionPlan[];
}
