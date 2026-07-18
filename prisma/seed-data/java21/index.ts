import { apiQuestions } from "./api-questions.ts";
import { bonusQuestions } from "./bonus-questions.ts";
import { genericsQuestions } from "./generics-questions.ts";
import { languageQuestions } from "./language-questions.ts";
import { streamExtraQuestions } from "./stream-extra-questions.ts";
import { streamQuestions } from "./stream-questions.ts";

export { certificationId, topicIds } from "./types.ts";
export { topics } from "./catalog.ts";
export { validateSeedBank } from "./validation.ts";
export type { SeedQuestion } from "./types.ts";

export const java21Questions = [
  ...languageQuestions,
  ...genericsQuestions,
  ...streamQuestions,
  ...streamExtraQuestions,
  ...apiQuestions,
  ...bonusQuestions,
].toSorted((left, right) => left.sequence - right.sequence);
