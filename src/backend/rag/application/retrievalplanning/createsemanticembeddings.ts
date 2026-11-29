import type { EmbeddingIndex } from '../../domain/sources/ragsource.types.js';
import type { IRoutedRetrievalItem } from '../../domain/routing/retrievalitems.js';
import type { RetrievalTopic } from '../../domain/routing/retrievalplan.types.js';
import type { RetrievalRouteKind } from '../../domain/routing/retrievalroute.js';
import { isCompanyOrTeamEntity } from '../../domain/technologies/technologynames.js';
import { SemanticEmbeddingResolver } from '../retrieval/embeddingresolver.js';

// Strategies that search with the whole question; every other route searches with its subject.
const QUESTION_SEARCH_ROUTE_KINDS = new Set<RetrievalRouteKind>(['blog', 'audit_offerings', 'open_source']);
const SUBJECT_SEARCH_TOPICS = new Set<RetrievalTopic>(['architecture', 'engineering_practice', 'industry']);

export class SemanticRetrievalEmbeddingPlanner {
  constructor(private readonly embeddingResolver: SemanticEmbeddingResolver) {}

  async createEmbeddings(
    items: IRoutedRetrievalItem[]
  ): Promise<Map<number, { embedding: number[]; index: EmbeddingIndex }>> {
    const semanticItems = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => requiresSemanticEmbedding(item));

    if (semanticItems.length === 0) {
      return new Map();
    }

    const { embeddings, index: embeddingIndex } = await this.embeddingResolver.createEmbeddings(
      semanticItems.map(({ item }) => (isCompanySubjectSearch(item) ? item.route.subject : item.retrievalQuestion))
    );

    return new Map(
      semanticItems.flatMap(({ index }, batchIndex) => {
        const embedding = embeddings[batchIndex];
        return embedding ? [[index, { embedding, index: embeddingIndex }]] : [];
      })
    );
  }
}

// A company-level question about an architecture, practice, or industry searches by that subject
// alone: "ARG Software" in the reworded question would otherwise pull generic company pages over
// the projects that show it. Broad subjects such as "location" or "services offered" match better
// as whole questions, and a named person or project keeps the question that carries the name.
function isCompanySubjectSearch({ plan, route }: IRoutedRetrievalItem): boolean {
  return (
    !QUESTION_SEARCH_ROUTE_KINDS.has(route.kind) &&
    SUBJECT_SEARCH_TOPICS.has(plan.topic) &&
    Boolean(route.subject) &&
    (!route.entity || isCompanyOrTeamEntity(route.entity))
  );
}

function requiresSemanticEmbedding(item: IRoutedRetrievalItem): boolean {
  if (item.route.requiresPersonClarification || item.route.requiresSkillsClarification) {
    return false;
  }

  if (item.route.kind === 'blog' && item.route.blogKind === 'latest') {
    return false;
  }

  if (item.route.kind === 'commercial_delivery' || item.route.kind === 'link_action') {
    return false;
  }

  if (item.route.forceFirstChunks) {
    return false;
  }

  if (item.plan.technology) {
    return false;
  }

  if (item.route.kind !== 'blog' && item.plan.category === 'top_projects') {
    return false;
  }

  return item.route.kind === 'blog' || Boolean(item.plan.subject);
}
