import type { QuestionContentInput } from "../../../src/modules/content/content.schemas.ts";

export const certificationId = "5b2ea05e-624e-4ac2-9c62-6d4a1e28c001";

export const topicIds = {
  fundamentals: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c101",
  objectOriented: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c102",
  generics: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c103",
  streams: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c104",
  exceptions: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c105",
  concurrency: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c106",
  io: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c107",
  jdbc: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c108",
  modules: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c109",
  localization: "5b2ea05e-624e-4ac2-9c62-6d4a1e28c110",
} as const;

export type TopicKey = keyof typeof topicIds;

export interface TopicSeed {
  id: string;
  key: TopicKey;
  slug: string;
  title: string;
  objectiveCode: string;
  description: string;
  sortOrder: number;
}

export interface SeedCodeBlock {
  source: string;
  fileName: string;
  highlightedLines?: number[];
  startLine?: number;
}

export interface SeedOption {
  text: string;
  correct?: boolean;
  rationale: string;
}

export interface JavaVerification {
  outcome: "COMPILES" | "COMPILE_ERROR" | "RUNS";
  mainClass?: string;
  expectedOutput?: string;
  files?: Record<string, string>;
  javacArgs?: string[];
  javaArgs?: string[];
}

export interface QuestionSpec {
  sequence: number;
  version?: number;
  topic: TopicKey;
  slug: string;
  difficulty: 3 | 4 | 5;
  tags: string[];
  prompt: string;
  code?: SeedCodeBlock | SeedCodeBlock[];
  options: SeedOption[];
  explanation: string;
  referenceLinks?: Array<{ label: string; url: string }>;
  verification?: JavaVerification;
}

export interface SeedQuestion {
  sequence: number;
  version: number;
  id: string;
  initialRevisionId: string;
  topicId: string;
  topic: TopicKey;
  slug: string;
  content: QuestionContentInput;
  verification?: JavaVerification;
}
