import type { IPageContext } from '../conversation/pagecontext.types.js';
import type { IRetrievedContext } from '../sources/retrievedcontext.types.js';
import type { IRetrievalPlan, IRetrievalQuestionPlan } from './retrievalplan.types.js';
import type { IRetrievalRoute } from './retrievalroute.types.js';
import { resolveRetrievalRoute } from './retrievalroute.js';

interface IContextualRetrievalItem extends IRetrievalQuestionPlan {
  sourceKeys?: string[];
  forceFirstChunks?: boolean;
}

export interface IRoutedRetrievalItem {
  plan: IRetrievalQuestionPlan;
  retrievalQuestion: string;
  route: IRetrievalRoute;
}

export interface IRetrievalItemResult extends IRoutedRetrievalItem {
  contexts: IRetrievedContext[];
}

const CONTEXTUAL_REFERENCE_PATTERN =
  /\b(?:this|current|that)\s+(?:page|project|case|case study|section|article|post|work)\b|\b(?:here|shown here|on this page)\b/i;

export function createRoutedRetrievalItems(
  plan: IRetrievalPlan & { questions?: IRetrievalQuestionPlan[] },
  question: string,
  pageContext: IPageContext | null = null,
  knownProjectNames: string[] = []
): IRoutedRetrievalItem[] {
  return createRetrievalItems(plan, question, pageContext).map(item => {
    const retrievalQuestion = item.query || question;
    const route = resolveRetrievalRoute(retrievalQuestion, item, knownProjectNames, pageContext);

    return {
      plan: item,
      retrievalQuestion,
      route: {
        ...route,
        technology: item.technology,
        topic: item.topic,
        category: item.category,
        ...(item.sourceKeys ? { sourceKeys: item.sourceKeys } : {}),
        ...(item.forceFirstChunks ? { forceFirstChunks: item.forceFirstChunks } : {}),
      },
    };
  });
}

function createRetrievalItems(
  plan: IRetrievalPlan & { questions?: IRetrievalQuestionPlan[] },
  question: string,
  pageContext: IPageContext | null
): IContextualRetrievalItem[] {
  const items = plan.questions?.length ? plan.questions : [plan];
  return items
    .map(item => ({
      ...item,
      query: item.query || question,
      mode: isTechnologyQuestion(item) ? 'direct_evidence' : item.mode,
    }))
    .map(item => applyPageContext(item, question, pageContext))
    .filter(item => item.query || item.subject || item.entity)
    .slice(0, 6);
}

function applyPageContext(
  item: IRetrievalQuestionPlan,
  originalQuestion: string,
  pageContext: IPageContext | null
): IContextualRetrievalItem {
  if (!pageContext || !isContextualReference(`${originalQuestion} ${item.query}`)) {
    return item;
  }

  if (pageContext.pageKind === 'project' && pageContext.projectName) {
    return applyProjectPageContext(item, originalQuestion, pageContext.projectName);
  }

  if (!pageContext.sourceKeys?.length) {
    return item;
  }

  const targetLabel = getPageContextLabel(pageContext);
  return {
    ...item,
    query: targetLabel ? `${targetLabel} ${item.subject || item.query || originalQuestion}` : item.query,
    sourceKeys: pageContext.sourceKeys,
    forceFirstChunks: true,
  };
}

function applyProjectPageContext(
  item: IRetrievalQuestionPlan,
  originalQuestion: string,
  projectName: string
): IContextualRetrievalItem {
  return {
    ...item,
    entity: isCompanyEntityName(item.entity) ? projectName : item.entity || projectName,
    query: `${projectName} ${item.subject || item.query || originalQuestion}`.trim(),
  };
}

function isContextualReference(value: string): boolean {
  return CONTEXTUAL_REFERENCE_PATTERN.test(value);
}

function isCompanyEntityName(value: string): boolean {
  return !value || /\b(?:arg|arg software|company|team|studio|you|your)\b/i.test(value.trim());
}

function getPageContextLabel(pageContext: IPageContext): string {
  if (pageContext.activeSection) {
    return `${pageContext.activeSection} section`;
  }

  if (pageContext.pageKind === 'blog_post') {
    return `${pageContext.blogSlug || pageContext.title} article`;
  }

  return pageContext.title || pageContext.pathname;
}

function isTechnologyQuestion(item: IRetrievalQuestionPlan): boolean {
  return item.mode !== 'article_discovery' && item.topic === 'technology' && Boolean(item.technology);
}
