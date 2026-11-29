import type { IAssistantAction } from './assistantaction.types.js';
import type { ContactNeed, QuestionPurpose } from '../conversation/questionintent.types.js';

const CONTACT_OPTIONS_ACTIONS: IAssistantAction[] = [
  { type: 'gaspar_message' },
  { type: 'book_meeting' },
  { type: 'contact_form' },
];

export function createAssistantActions(
  contactNeed: ContactNeed,
  purpose: QuestionPurpose = 'general'
): IAssistantAction[] {
  if (contactNeed === 'send_message') {
    return [{ type: 'gaspar_message', autoStart: true }];
  }

  if (contactNeed === 'architecture_call') {
    return [{ type: 'book_architecture_call' }, { type: 'gaspar_message' }];
  }

  if (purpose === 'explicit_contact_request') {
    return contactNeed === 'careers' ? [{ type: 'email_hr' }] : CONTACT_OPTIONS_ACTIONS;
  }

  if (purpose === 'capability_evaluation' || purpose === 'declined_offer') {
    return [];
  }

  if (contactNeed === 'careers') {
    return [{ type: 'email_hr' }];
  }

  if (contactNeed === 'contact_options') {
    return CONTACT_OPTIONS_ACTIONS;
  }

  if (contactNeed === 'project') {
    return [{ type: 'gaspar_message' }];
  }

  return [];
}

export function createInsufficientContextActions(
  contactNeed: ContactNeed,
  purpose: QuestionPurpose = 'general'
): IAssistantAction[] {
  const actions = createAssistantActions(contactNeed, purpose);

  if (actions.length > 0) return actions;

  return purpose === 'capability_evaluation' || purpose === 'declined_offer' ? [] : [{ type: 'gaspar_message' }];
}
