import type { TopicKey, TopicSeed } from "./types.ts";
import { topicIds } from "./types.ts";

export const topics: TopicSeed[] = [
  {
    id: topicIds.fundamentals,
    key: "fundamentals",
    slug: "language-fundamentals",
    title: "Language fundamentals and control flow",
    objectiveCode: "LANG",
    description: "Types, operators, flow scoping, initialization, switch, text blocks, and numeric behavior.",
    sortOrder: 1,
  },
  {
    id: topicIds.objectOriented,
    key: "objectOriented",
    slug: "object-oriented-design",
    title: "Object-oriented design, records, and nested types",
    objectiveCode: "OOP",
    description: "Inheritance, polymorphism, sealed hierarchies, records, nested classes, and contracts.",
    sortOrder: 2,
  },
  {
    id: topicIds.generics,
    key: "generics",
    slug: "generics-and-collections",
    title: "Generics and collections",
    objectiveCode: "GEN",
    description: "Bounds, capture, inference, overloads, comparators, collection contracts, and sequenced collections.",
    sortOrder: 3,
  },
  {
    id: topicIds.streams,
    key: "streams",
    slug: "lambdas-and-streams",
    title: "Lambdas, streams, and collectors",
    objectiveCode: "STREAM",
    description: "Functional interfaces, method references, reductions, grouping, partitioning, and parallel pipelines.",
    sortOrder: 4,
  },
  {
    id: topicIds.exceptions,
    key: "exceptions",
    slug: "exceptions-and-resource-management",
    title: "Exceptions and resource management",
    objectiveCode: "EX",
    description: "Exception analysis, try-with-resources, suppression, assertions, and serialization callbacks.",
    sortOrder: 5,
  },
  {
    id: topicIds.concurrency,
    key: "concurrency",
    slug: "concurrency-and-virtual-threads",
    title: "Concurrency and virtual threads",
    objectiveCode: "CONC",
    description: "Executors, locks, concurrent collections, virtual threads, ordering, and lifecycle.",
    sortOrder: 6,
  },
  {
    id: topicIds.io,
    key: "io",
    slug: "io-nio-and-serialization",
    title: "I/O, NIO.2, and serialization",
    objectiveCode: "IO",
    description: "Paths, symbolic links, file walking, stream wrappers, and serialization inheritance.",
    sortOrder: 7,
  },
  {
    id: topicIds.jdbc,
    key: "jdbc",
    slug: "jdbc",
    title: "JDBC",
    objectiveCode: "JDBC",
    description: "Prepared statements, result sets, transactions, savepoints, and resource ownership.",
    sortOrder: 8,
  },
  {
    id: topicIds.modules,
    key: "modules",
    slug: "modules-services-and-reflection",
    title: "Modules, services, and reflection",
    objectiveCode: "MODULE",
    description: "Readability, exports, opens, automatic and unnamed modules, services, and reflection.",
    sortOrder: 9,
  },
  {
    id: topicIds.localization,
    key: "localization",
    slug: "localization-and-date-time",
    title: "Localization and date/time",
    objectiveCode: "L10N",
    description: "Locales, resource bundles, formatting, parsing, zones, and daylight-saving transitions.",
    sortOrder: 10,
  },
];

export const referenceLinksByTopic: Record<
  TopicKey,
  Array<{ label: string; url: string }>
> = {
  fundamentals: [
    {
      label: "Java Language Specification, Java SE 21",
      url: "https://docs.oracle.com/javase/specs/jls/se21/html/index.html",
    },
  ],
  objectOriented: [
    {
      label: "JLS Chapter 8 — Classes",
      url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html",
    },
  ],
  generics: [
    {
      label: "JLS Chapter 4 — Types, Values, and Variables",
      url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-4.html",
    },
  ],
  streams: [
    {
      label: "java.util.stream package specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/package-summary.html",
    },
  ],
  exceptions: [
    {
      label: "JLS Chapter 11 — Exceptions",
      url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-11.html",
    },
    {
      label: "Java Object Serialization Specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/specs/serialization/index.html",
    },
  ],
  concurrency: [
    {
      label: "java.util.concurrent package specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/package-summary.html",
    },
    {
      label: "Oracle Java 21 guide — Virtual Threads",
      url: "https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html",
    },
  ],
  io: [
    {
      label: "java.nio.file package specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/file/package-summary.html",
    },
    {
      label: "Java Object Serialization Specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/specs/serialization/index.html",
    },
  ],
  jdbc: [
    {
      label: "java.sql module specification",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.sql/module-summary.html",
    },
  ],
  modules: [
    {
      label: "JLS Chapter 7 — Packages and Modules",
      url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-7.html",
    },
    {
      label: "ServiceLoader Java SE 21 API",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ServiceLoader.html",
    },
  ],
  localization: [
    {
      label: "Java SE 21 internationalization APIs",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ResourceBundle.html",
    },
    {
      label: "DateTimeFormatter Java SE 21 API",
      url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/time/format/DateTimeFormatter.html",
    },
  ],
};
