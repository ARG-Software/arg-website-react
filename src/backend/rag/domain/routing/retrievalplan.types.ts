export type RetrievalMode = 'direct_evidence' | 'editorial' | 'article_discovery';

export type RetrievalTopic =
  | 'technology'
  | 'architecture'
  | 'engineering_practice'
  | 'business_system'
  | 'industry'
  | 'location'
  | 'other';

export interface IRetrievalQuestionPlan {
  query: string;
  mode: RetrievalMode;
  entity: string;
  subject: string;
  // Canonical name of the one technology the item asks about (e.g. "Angular", ".NET"), or "".
  technology: string;
  topic: RetrievalTopic;
}

export interface IRetrievalPlan extends IRetrievalQuestionPlan {
  questions?: IRetrievalQuestionPlan[];
}
