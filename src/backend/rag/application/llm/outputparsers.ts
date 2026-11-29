import type {
  ConversationTransformTask,
} from '../../domain/conversation/conversationtransform.types.js';
import type {
  ContactNeed,
  IQuestionIntentResult,
  LanguageRequest,
  QuestionPurpose,
} from '../../domain/conversation/questionintent.types.js';
import type {
  RetrievalMode,
  RetrievalTopic,
  RetrievalCategory,
  IRetrievalPlan,
  IRetrievalQuestionPlan,
} from '../../domain/routing/retrievalplan.types.js';

const RAG_INTENT = 'rag_question';
const RETRIEVAL_MODES: RetrievalMode[] = ['direct_evidence', 'editorial', 'article_discovery'];
const RETRIEVAL_CATEGORIES: RetrievalCategory[] = [
  'general',
  'audit_offerings',
  'privacy',
  'terms',
  'gaspar_profile',
  'latest_articles',
  'open_source',
  'external_link',
  'project_budget',
  'project_duration',
  'engagement_duration',
  'timeline_estimate',
  'general_pricing',
  'careers',
  'agent_skills',
  'unclear_skills',
  'unresolved_person',
  'top_projects',
  'person_profile',
];
const RETRIEVAL_TOPICS: RetrievalTopic[] = [
  'technology',
  'architecture',
  'engineering_practice',
  'business_system',
  'industry',
  'location',
  'other',
];
const QUESTION_INTENTS = ['small_talk', RAG_INTENT, 'unsupported', 'conversation_transform'];
const QUESTION_PURPOSES: QuestionPurpose[] = [
  'general',
  'capability_evaluation',
  'explicit_contact_request',
  'declined_offer',
];
const CONTACT_NEEDS: ContactNeed[] = [
  'none',
  'project',
  'contact_options',
  'careers',
  'architecture_call',
  'send_message',
];
const LANGUAGE_REQUESTS: LanguageRequest[] = ['none', 'once', 'always', 'clear'];
const CONVERSATION_TRANSFORM_TASKS: ConversationTransformTask[] = [
  'shorten_previous_answer',
  'simplify_previous_answer',
  'format_previous_answer',
  'expand_previous_answer',
  'translate_previous_answer',
];

export function parseIntentResponse(content: string | undefined): IQuestionIntentResult {
  if (!content) {
    return { intent: RAG_INTENT, purpose: 'general', contactNeed: 'none', response: '', language: '', languageRequest: 'none', answerLanguage: '' };
  }

  try {
    const parsed = JSON.parse(content);

    if (!QUESTION_INTENTS.includes(parsed.intent)) {
      return { intent: RAG_INTENT, purpose: 'general', contactNeed: 'none', response: '', language: '', languageRequest: 'none', answerLanguage: '' };
    }

    const task = parseConversationTransformTask(parsed.task);

    return {
      intent: parsed.intent,
      purpose: QUESTION_PURPOSES.includes(parsed.purpose) ? parsed.purpose : 'general',
      contactNeed: CONTACT_NEEDS.includes(parsed.contactNeed) ? parsed.contactNeed : 'none',
      response: typeof parsed.response === 'string' ? parsed.response.trim() : '',
      language:
        typeof parsed.language === 'string' && parsed.language.length <= 20
          ? parsed.language.trim()
          : '',
      languageRequest: LANGUAGE_REQUESTS.includes(parsed.languageRequest) ? parsed.languageRequest : 'none',
      answerLanguage:
        typeof parsed.answerLanguage === 'string' && parsed.answerLanguage.length <= 20
          ? parsed.answerLanguage.trim()
          : '',
      ...(parsed.intent === 'conversation_transform'
        ? { task: task || 'simplify_previous_answer' }
        : {}),
    };
  } catch {
    return { intent: RAG_INTENT, purpose: 'general', contactNeed: 'none', response: '', language: '', languageRequest: 'none', answerLanguage: '' };
  }
}

function parseConversationTransformTask(value: unknown): ConversationTransformTask | null {
  return typeof value === 'string' &&
    CONVERSATION_TRANSFORM_TASKS.includes(value as ConversationTransformTask)
    ? (value as ConversationTransformTask)
    : null;
}

export function parseRetrievalPlan(content: string | undefined): IRetrievalPlan {
  const fallback: IRetrievalPlan = {
    query: '',
    mode: 'direct_evidence',
    entity: '',
    subject: '',
    technology: '',
    topic: 'other',
    category: 'general',
    currentPage: false,
  };

  if (!content) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(content);
    const questions = Array.isArray(parsed.questions)
      ? parsed.questions.map(parseRetrievalQuestionPlan).filter(Boolean).slice(0, 6)
      : [];

    if (questions.length > 0) {
      return {
        ...questions[0],
        questions,
      };
    }

    return parseRetrievalQuestionPlan(parsed) ?? fallback;
  } catch {
    return fallback;
  }
}

function parseRetrievalQuestionPlan(value: unknown): IRetrievalQuestionPlan | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const parsed = value as Record<string, unknown>;
  const mode = parseRetrievalMode(parsed.mode);

  if (!mode) {
    return null;
  }

  return {
    query: typeof parsed.query === 'string' ? parsed.query.trim().slice(0, 1000) : '',
    mode,
    entity: typeof parsed.entity === 'string' ? parsed.entity.trim().slice(0, 160) : '',
    subject: typeof parsed.subject === 'string' ? parsed.subject.trim().slice(0, 160) : '',
    technology: typeof parsed.technology === 'string' ? parsed.technology.trim().slice(0, 60) : '',
    topic:
      typeof parsed.topic === 'string' && RETRIEVAL_TOPICS.includes(parsed.topic as RetrievalTopic)
        ? (parsed.topic as RetrievalTopic)
        : 'other',
    category: RETRIEVAL_CATEGORIES.includes(parsed.category as RetrievalCategory)
      ? (parsed.category as RetrievalCategory)
      : 'general',
    currentPage: parsed.currentPage === true,
  };
}

function parseRetrievalMode(value: unknown): RetrievalMode | null {
  return typeof value === 'string' && RETRIEVAL_MODES.includes(value as RetrievalMode)
    ? (value as RetrievalMode)
    : null;
}
