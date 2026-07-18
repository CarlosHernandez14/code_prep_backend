import { java21Questions, topics } from "../prisma/seed-data/java21/index.ts";

const topicCounts = Object.fromEntries(
  topics.map((topic) => [
    topic.slug,
    java21Questions.filter((question) => question.topic === topic.key).length,
  ]),
);
const withCode = java21Questions.filter((question) =>
  question.content.stem.some((block) => block.type === "code"),
).length;
const compilerVerified = java21Questions.filter(
  (question) => question.verification !== undefined,
).length;
const multipleChoice = java21Questions.filter(
  (question) => question.content.kind === "MULTIPLE_CHOICE",
).length;
const averageDifficulty =
  java21Questions.reduce(
    (total, question) => total + question.content.difficulty,
    0,
  ) / java21Questions.length;

process.stdout.write(
  `${JSON.stringify(
    {
      total: java21Questions.length,
      topicCounts,
      averageDifficulty: Number(averageDifficulty.toFixed(2)),
      codeCentered: withCode,
      compilerVerified,
      multipleChoice,
      singleChoice: java21Questions.length - multipleChoice,
    },
    null,
    2,
  )}\n`,
);
