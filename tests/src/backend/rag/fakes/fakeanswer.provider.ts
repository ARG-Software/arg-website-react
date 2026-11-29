import type { ILlmProvider } from '../../../../../src/backend/rag/application/ports/iproviderports.js';
import type { IAssistantUiCopy } from '../../../../../src/backend/rag/domain/assistant/assistantcopy.types.js';
import type {
  ConversationTransformTask,
} from '../../../../../src/backend/rag/domain/conversation/conversationtransform.types.js';
import type {
  ContactNeed,
  LanguageRequest,
  QuestionIntent,
  QuestionPurpose,
} from '../../../../../src/backend/rag/domain/conversation/questionintent.types.js';
import type {
  IRetrievalPlan,
} from '../../../../../src/backend/rag/domain/routing/retrievalplan.types.js';

export interface IFakeAnswerProviderBehavior {
  intent?: QuestionIntent;
  purpose?: QuestionPurpose;
  contactNeed?: ContactNeed;
  intentResponse?: string;
  language?: string;
  languageRequest?: LanguageRequest;
  answerLanguage?: string;
  plan?: Partial<IRetrievalPlan>;
  generatedAnswer?: string;
  insufficientContextAnswer?: string;
  intentFallbackResponse?: string;
  personClarificationAnswer?: string;
  skillsClarificationAnswer?: string;
  rewrittenAnswer?: string;
  translatedUiCopy?: Partial<IAssistantUiCopy>;
  transformTask?: ConversationTransformTask;
  onClassifyIntent?: (question: string, pageContext: unknown) => void;
  onGenerateAnswer?: (question: string) => void;
  onGeneratePersonClarification?: (question: string, responseLanguage: string) => void;
  onGenerateSkillsClarification?: (question: string, responseLanguage: string) => void;
  onRewritePreviousAnswer?: (
    instruction: string,
    previousAnswer: string,
    task: ConversationTransformTask
  ) => void;
  onTranslateAssistantUiCopy?: () => void;
}

export function createFakeAnswerProvider(
  planQuery: string,
  behavior: IFakeAnswerProviderBehavior = {}
): ILlmProvider {
  const {
    intent = 'rag_question',
    purpose = 'general',
    contactNeed = 'none',
    intentResponse = '',
    language = 'en',
    languageRequest = 'none',
    answerLanguage = '',
    plan,
    generatedAnswer = 'Grounded answer.',
    insufficientContextAnswer = 'Please send us a message so we can help.',
    intentFallbackResponse = 'Please ask about our website.',
    personClarificationAnswer = 'Who do you mean? Please tell me the person name.',
    skillsClarificationAnswer =
      'Do you mean ARG team capabilities, or the published agent skills for coding agents?',
    rewrittenAnswer = 'Rewritten answer.',
    translatedUiCopy = {},
    transformTask,
    onClassifyIntent,
    onGenerateAnswer,
    onGeneratePersonClarification,
    onGenerateSkillsClarification,
    onRewritePreviousAnswer,
    onTranslateAssistantUiCopy,
  } = behavior;

  const retrievalPlan: IRetrievalPlan = {
    query: planQuery,
    mode: 'direct_evidence',
    entity: '',
    subject: '',
    technology: '',
    topic: 'other',
    category: 'general',
    currentPage: false,
    ...plan,
  };

  return {
    async classifyQuestionIntent(question, _messages, pageContext) {
      onClassifyIntent?.(question, pageContext);
      return {
        intent,
        purpose,
        contactNeed,
        response: intentResponse,
        language,
        languageRequest,
        answerLanguage,
        ...(transformTask ? { task: transformTask } : {}),
      };
    },
    async planRetrieval() {
      return retrievalPlan;
    },
    async generateAnswer(question) {
      onGenerateAnswer?.(question);
      return generatedAnswer;
    },
    async generateInsufficientContextAnswer() {
      return insufficientContextAnswer;
    },
    async generateIntentFallbackResponse() {
      return intentFallbackResponse;
    },
    async generatePersonClarification(question, responseLanguage) {
      onGeneratePersonClarification?.(question, responseLanguage);
      return personClarificationAnswer;
    },
    async generateSkillsClarification(question, responseLanguage) {
      onGenerateSkillsClarification?.(question, responseLanguage);
      return skillsClarificationAnswer;
    },
    async rewritePreviousAnswer(instruction, previousAnswer, task) {
      onRewritePreviousAnswer?.(instruction, previousAnswer, task);
      return rewrittenAnswer;
    },
    async translateAssistantUiCopy() {
      onTranslateAssistantUiCopy?.();
      return translatedUiCopy;
    },
  };
}
