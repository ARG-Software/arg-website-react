import type { ConversationTransformTask } from './conversationtransform.types.js';

export type QuestionIntent =
  | 'small_talk'
  | 'rag_question'
  | 'unsupported'
  | 'conversation_transform';

export type FallbackQuestionIntent = Exclude<QuestionIntent, 'rag_question' | 'conversation_transform'>;

export type QuestionPurpose =
  | 'general'
  | 'capability_evaluation'
  | 'explicit_contact_request'
  | 'declined_offer';

// The contact buttons a message calls for. The intent classifier chooses it, so it works in any language.
export type ContactNeed =
  | 'none'
  | 'project'
  | 'contact_options'
  | 'careers'
  | 'architecture_call'
  | 'send_message';

export interface IQuestionIntentResult {
  intent: QuestionIntent;
  purpose: QuestionPurpose;
  contactNeed: ContactNeed;
  response: string;
  language: string;
  task?: ConversationTransformTask;
}
