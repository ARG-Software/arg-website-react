import type { IRetrievedContext } from '../../../domain/sources/retrievedcontext.types.js';
import type { IRagConfig } from '../../config/irag.configuration.js';
import type { IRagChunkSearchRepository } from '../../ports/iragchunksearch.repository.js';
import { createContextFromMatchedChunk } from '../contextsmapper.js';
import {
  AUTHORITATIVE_TECHNOLOGY_SOURCE_TYPES,
  filterExactTechnologyEvidence,
  getTechnologySourcePriority,
} from '../../../domain/claims/technologyclaims.js';
import { getTechnologySearchTerms } from '../../../domain/technologies/technologyevidence.js';

export class ExactTechnologyEvidenceRetriever {
  constructor(
    private readonly chunkSearchRepository: IRagChunkSearchRepository,
    private readonly config: IRagConfig
  ) {}

  async retrieveAuthoritativeEvidence(technology: string): Promise<IRetrievedContext[]> {
    const contexts = await this.chunkSearchRepository.findChunksByText({
      terms: getTechnologySearchTerms(technology),
      matchCount: Math.max(this.config.matchCount * 4, 20),
      sourceTypes: AUTHORITATIVE_TECHNOLOGY_SOURCE_TYPES,
    }).then(chunks => chunks.map(chunk => createContextFromMatchedChunk(chunk, this.config.siteUrl)));

    return filterExactTechnologyEvidence(contexts, technology)
      .sort((left, right) => getTechnologySourcePriority(left.sourceType) - getTechnologySourcePriority(right.sourceType))
      .slice(0, this.config.matchCount);
  }
}
