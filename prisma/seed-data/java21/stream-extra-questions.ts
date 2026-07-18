import { defineQuestion } from "./builders.ts";
import type { JavaVerification, SeedQuestion } from "./types.ts";

const runs = (source: string, expectedOutput: string): JavaVerification => ({
  outcome: "RUNS",
  mainClass: "Main",
  expectedOutput,
  files: { "Main.java": source },
});

const compiles = (source: string): JavaVerification => ({
  outcome: "COMPILES",
  files: { "Main.java": source },
});

const compileError = (source: string): JavaVerification => ({
  outcome: "COMPILE_ERROR",
  files: { "Main.java": source },
});

const primitiveSummarySource = String.raw`import java.util.Locale;
import java.util.stream.IntStream;

class Main {
    public static void main(String[] args) {
        var statistics = IntStream.rangeClosed(1, 4)
                .flatMap(seed -> IntStream.iterate(
                        seed, value -> value <= 4, value -> value + 2))
                .distinct()
                .map(value -> value * value)
                .summaryStatistics();

        System.out.printf(Locale.ROOT, "%d:%d:%d:%d:%.1f%n",
                statistics.getCount(), statistics.getSum(),
                statistics.getMin(), statistics.getMax(),
                statistics.getAverage());
    }
}`;

const encounterOrderSource = String.raw`import java.util.LinkedHashSet;
import java.util.List;
import java.util.stream.Collectors;

class Main {
    public static void main(String[] args) {
        var numbers = List.of(3, 1, 2, 1);

        var list = numbers.parallelStream()
                .map(value -> value * 10)
                .toList();
        var set = numbers.parallelStream()
                .map(value -> value * 10)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        var first = numbers.parallelStream()
                .filter(value -> value < 3)
                .findFirst()
                .orElseThrow();

        System.out.println(list + "|" + set + "|" + first);
    }
}`;

const invalidParallelIdentitySource = String.raw`import java.util.stream.IntStream;

class Main {
    public static void main(String[] args) {
        int total = IntStream.rangeClosed(1, 4)
                .parallel()
                .reduce(10, Integer::sum);
        System.out.println(total);
    }
}`;

const groupingConcurrentSource = String.raw`import java.util.stream.Collector;
import java.util.stream.Collectors;
import java.util.stream.Stream;

class Main {
    record Sale(String department, int amount) {}

    public static void main(String[] args) {
        var collector = Collectors.groupingByConcurrent(
                Sale::department,
                Collectors.mapping(Sale::amount, Collectors.toList()));

        var grouped = Stream.of(
                        new Sale("A", 3), new Sale("B", 4),
                        new Sale("A", 1), new Sale("B", 2))
                .parallel()
                .collect(collector);

        grouped.replaceAll((department, amounts) ->
                amounts.stream().sorted().toList());

        boolean concurrent = collector.characteristics()
                .contains(Collector.Characteristics.CONCURRENT);
        boolean unordered = collector.characteristics()
                .contains(Collector.Characteristics.UNORDERED);
        System.out.println(grouped.get("A") + "|" + grouped.get("B")
                + "|" + concurrent + ":" + unordered);
    }
}`;

const customConcurrentCollectorSource = String.raw`import java.util.concurrent.ConcurrentMap;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.concurrent.atomic.LongAdder;
import java.util.stream.Collector;
import java.util.stream.Stream;

class Main {
    public static void main(String[] args) {
        Collector<String, ConcurrentMap<String, LongAdder>,
                ConcurrentMap<String, LongAdder>> counts = Collector.of(
                ConcurrentSkipListMap::new,
                (map, value) -> map.computeIfAbsent(
                        value, ignored -> new LongAdder()).increment(),
                (left, right) -> {
                    right.forEach((key, value) -> left.computeIfAbsent(
                            key, ignored -> new LongAdder()).add(value.sum()));
                    return left;
                },
                Collector.Characteristics.CONCURRENT,
                Collector.Characteristics.UNORDERED,
                Collector.Characteristics.IDENTITY_FINISH);

        var result = Stream.of("b", "a", "c", "a", "b", "a")
                .parallel()
                .collect(counts);
        System.out.println(result);
    }
}`;

const reuseSource = String.raw`import java.util.ArrayList;
import java.util.List;

class Main {
    public static void main(String[] args) {
        var source = new ArrayList<>(List.of(1, 2, 3));
        var pipeline = source.stream().map(value -> value * 2);

        source.add(4);
        System.out.println(pipeline.toList());

        try {
            System.out.println(pipeline.count());
        } catch (IllegalStateException exception) {
            System.out.println(exception.getClass().getSimpleName());
        }
    }
}`;

const methodReferenceAmbiguitySource = String.raw`import java.util.ArrayList;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.stream.Stream;

class Main {
    static <T> Stream<T> pipe(
            Stream<T> source, Consumer<? super T> sink) {
        return source.peek(sink);
    }

    static <T, R> Stream<R> pipe(
            Stream<T> source, Function<? super T, ? extends R> mapper) {
        return source.map(mapper);
    }

    public static void main(String[] args) {
        var seen = new ArrayList<String>();
        var result = pipe(Stream.of("a", "bb"), seen::add).toList();
        System.out.println(result + "|" + seen);
    }
}`;

export const streamExtraQuestions: SeedQuestion[] = [
  defineQuestion({
    sequence: 56,
    topic: "streams",
    slug: "primitive-flatmap-distinct-summary-statistics",
    difficulty: 4,
    tags: ["primitive-streams", "flatmap", "distinct", "summary-statistics"],
    prompt: "What is the result of compiling and running this program?",
    code: { source: primitiveSummarySource, fileName: "Main.java" },
    options: [
      {
        text: "It prints `4:30:1:16:7.5`.",
        correct: true,
        rationale:
          "The nested streams encounter 1, 3, 2, 4 after `distinct()`, whose squares have count 4, sum 30, minimum 1, maximum 16, and average 7.5.",
      },
      {
        text: "It prints `6:44:1:16:7.3` because `distinct()` compares boxed stream elements only.",
        rationale:
          "`IntStream.distinct()` removes duplicate primitive int values as well; boxing is not required for distinctness to apply.",
      },
      {
        text: "It prints `4:10:1:4:2.5` because the statistics are collected before `map()`.",
        rationale:
          "Pipeline stages execute in declared order, so `summaryStatistics()` observes the squared values produced by the preceding `map()` stage.",
      },
      {
        text: "Compilation fails because the three-argument `IntStream.iterate()` cannot be used inside `flatMap()`.",
        rationale:
          "The overload returns an `IntStream`, exactly the result type required from the `IntFunction` passed to `IntStream.flatMap()`.",
      },
      {
        text: "It throws `IllegalStateException` because each nested stream is consumed more than once.",
        rationale:
          "Each `iterate()` call creates a new stream for one seed, and `flatMap()` consumes every such nested stream exactly once.",
      },
    ],
    explanation:
      "The nested streams are `[1,3]`, `[2,4]`, `[3]`, and `[4]`. In encounter order their concatenation is `1,3,2,4,3,4`; primitive `distinct()` retains the first occurrence of each value, and `map()` then produces `1,9,4,16`. `IntSummaryStatistics` therefore reports count 4, sum 30, minimum 1, maximum 16, and average 7.5.",
    verification: runs(primitiveSummarySource, "4:30:1:16:7.5"),
  }),

  defineQuestion({
    sequence: 57,
    topic: "streams",
    slug: "parallel-stream-encounter-order-terminal-operations",
    difficulty: 5,
    tags: ["parallel-streams", "encounter-order", "find-first", "collectors"],
    prompt: "What is the result of compiling and running this program?",
    code: { source: encounterOrderSource, fileName: "Main.java" },
    options: [
      {
        text: "It prints `[30, 10, 20, 10]|[30, 10, 20]|1`.",
        correct: true,
        rationale:
          "Parallel execution does not discard the ordered list source's encounter order for `toList()`, the ordered collector, or `findFirst()`.",
      },
      {
        text: "It may print any permutation for both collections because calling `parallelStream()` makes the pipeline unordered.",
        rationale:
          "Parallelism changes how work may execute, but it does not by itself remove encounter order from a stream whose list source is ordered.",
      },
      {
        text: "It prints `[30, 10, 20, 10]|[10, 20, 30]|2` because sets and parallel searches use natural order.",
        rationale:
          "Neither `LinkedHashSet` nor `findFirst()` sorts values; they follow the relevant encounter order established by the source and pipeline.",
      },
      {
        text: "The last value may be either `1` or `2` because `findFirst()` becomes `findAny()` on a parallel stream.",
        rationale:
          "`findFirst()` preserves first-element semantics for an ordered stream even in parallel, though that ordering constraint can reduce performance.",
      },
      {
        text: "Compilation fails because `Collectors.toCollection()` cannot combine `LinkedHashSet` instances in parallel.",
        rationale:
          "The collector supplies and combines independent mutable containers correctly, and its lack of `UNORDERED` preserves ordered reduction semantics.",
      },
    ],
    explanation:
      "A list supplies a defined encounter order, and requesting parallel execution does not erase it. `Stream.toList()` retains that order, while `toCollection(LinkedHashSet::new)` uses an order-sensitive collector whose insertion order reflects the ordered reduction. After filtering, the first qualifying source element is 1, so `findFirst()` returns 1 rather than an arbitrary match.",
    verification: runs(encounterOrderSource, "[30, 10, 20, 10]|[30, 10, 20]|1"),
  }),

  defineQuestion({
    sequence: 58,
    topic: "streams",
    slug: "parallel-reduce-invalid-nonneutral-identity",
    difficulty: 5,
    tags: ["parallel-streams", "reduce", "identity", "associativity"],
    prompt:
      "The program compiles, but the question does not ask for one machine-specific printed number. Which **three** statements correctly analyze the reduction?",
    code: { source: invalidParallelIdentitySource, fileName: "Main.java" },
    options: [
      {
        text: "`10` violates the identity requirement because `10 + x` is not equal to `x`.",
        correct: true,
        rationale:
          "A reduction identity must be neutral for every possible stream value, and ten is not the neutral element of integer addition.",
      },
      {
        text: "A parallel implementation may apply the identity to multiple partial reductions, so the API does not require the result to equal the sequential value `20`.",
        correct: true,
        rationale:
          "Parallel reduction may seed several partitions independently, exposing the invalid identity even though a sequential traversal adds it only once.",
      },
      {
        text: "Replacing `10` with `0` establishes a valid additive identity and makes the result `10` for this input in sequential or parallel execution.",
        correct: true,
        rationale:
          "Zero is neutral for integer addition, and `Integer::sum` is associative for Java int arithmetic, so valid partitioning preserves the sum.",
      },
      {
        text: "The result is guaranteed to be `50` because `rangeClosed(1, 4)` always creates exactly four parallel partitions.",
        rationale:
          "The stream API does not specify a fixed partition count, and a range element does not necessarily correspond to one reduction partition.",
      },
      {
        text: "The reduction is valid because the identity only has to be the value used when the stream is empty.",
        rationale:
          "Besides determining the empty result, the identity participates in partial reductions and must be neutral for all accumulated values.",
      },
      {
        text: "Calling `sequential()` after `parallel()` repairs the reduction contract, so `10` becomes a valid identity.",
        rationale:
          "Sequential execution can hide the contract violation for this input, but it cannot turn a nonneutral value into a lawful identity.",
      },
    ],
    explanation:
      "The two-argument reduction requires an identity that is neutral for the accumulator and an associative accumulator. Ten fails the neutrality rule for addition. A sequential traversal happens to add ten once and print 20, but a parallel reduction is free to create multiple partial results, each seeded with the identity. Using zero satisfies the contract and yields the stable sum 10 without relying on a particular partition strategy.",
    verification: compiles(invalidParallelIdentitySource),
  }),

  defineQuestion({
    sequence: 59,
    topic: "streams",
    slug: "groupingbyconcurrent-downstream-order-and-characteristics",
    difficulty: 5,
    tags: ["grouping-by-concurrent", "downstream-collectors", "collector-characteristics"],
    prompt: "Which **three** statements about this program are correct?",
    code: { source: groupingConcurrentSource, fileName: "Main.java" },
    options: [
      {
        text: "The program deterministically prints `[1, 3]|[2, 4]|true:true`.",
        correct: true,
        rationale:
          "Both per-key lists are explicitly sorted after collection, and the returned collector declares both `CONCURRENT` and `UNORDERED`.",
      },
      {
        text: "Before `replaceAll()`, the values for department A are guaranteed to be `[3, 1]` because the source stream has encounter order.",
        rationale:
          "`groupingByConcurrent()` produces an unordered collector, so the downstream list's element order is not promised for parallel collection.",
      },
      {
        text: "Using `Collectors.toList()` downstream is supported even though that downstream collector itself is not concurrent.",
        correct: true,
        rationale:
          "`groupingByConcurrent()` coordinates downstream accumulation; callers need not replace every downstream collector with a concurrent one.",
      },
      {
        text: "The collector returned by `groupingByConcurrent()` has the `CONCURRENT` and `UNORDERED` characteristics.",
        correct: true,
        rationale:
          "Those characteristics allow concurrent grouping without preserving source encounter order, independently of the downstream list's characteristics.",
      },
      {
        text: "`Collectors.mapping()` automatically adds `CONCURRENT` to the downstream collector.",
        rationale:
          "The adapting collector forwards relevant downstream characteristics; it does not invent thread safety that `toList()` never declared.",
      },
      {
        text: "Replacing `groupingByConcurrent()` with `groupingBy()` would make `parallel()` a compilation error.",
        rationale:
          "Ordinary `groupingBy()` supports parallel reduction through separate partial maps and a combiner, even though it is not a concurrent collector.",
      },
    ],
    explanation:
      "`groupingByConcurrent()` returns a concurrent, unordered collector. That means an ordered parallel source does not guarantee encounter order inside each accumulated list. A nonconcurrent downstream collector such as `toList()` is nevertheless a supported argument because the grouping collector controls how downstream containers are updated. The program sorts each list after the terminal operation, making its displayed values deterministic.",
    verification: runs(groupingConcurrentSource, "[1, 3]|[2, 4]|true:true"),
  }),

  defineQuestion({
    sequence: 60,
    topic: "streams",
    slug: "custom-concurrent-collector-contracts",
    difficulty: 5,
    tags: ["custom-collectors", "concurrent", "unordered", "identity-finish"],
    prompt: "Which **three** statements about this custom collector are correct?",
    code: { source: customConcurrentCollectorSource, fileName: "Main.java" },
    options: [
      {
        text: "`CONCURRENT` together with `UNORDERED` permits multiple worker threads to call the accumulator on the same result container.",
        correct: true,
        rationale:
          "Those characteristics allow a parallel unordered reduction to share a container, so the map and its counter updates must be thread-safe.",
      },
      {
        text: "The combiner must still be associative and correct even if a particular parallel execution never calls it.",
        correct: true,
        rationale:
          "Collector contracts cannot depend on one execution strategy; the implementation remains free to create and combine partial containers.",
      },
      {
        text: "`IDENTITY_FINISH` means the stream implementation must invoke a finisher exactly once.",
        rationale:
          "Identity finish says the accumulator can be used as the final result and permits the framework to elide a separate finishing transformation.",
      },
      {
        text: "Declaring `CONCURRENT` would make a plain `HashMap<String, Integer>` with `get()` followed by `put()` safe as the accumulator.",
        rationale:
          "A characteristic is a promise about an implementation, not synchronization supplied by the framework; the mutable container must actually be safe.",
      },
      {
        text: "The program prints `{a=3, b=2, c=1}` regardless of encounter order because keys are held in a sorted concurrent map and increments are atomic.",
        correct: true,
        rationale:
          "`ConcurrentSkipListMap` gives sorted key iteration, while each `LongAdder` records the frequency without depending on element ordering.",
      },
      {
        text: "The collector is invalid because `LongAdder` cannot be stored in a map used by a parallel stream.",
        rationale:
          "`LongAdder` is specifically designed for thread-safe high-contention accumulation and is a valid mutable value in this collector.",
      },
    ],
    explanation:
      "A concurrent collector is making a strong thread-safety promise: when unordered reduction is allowed, several workers may update one accumulator object. Here both the sorted concurrent map and each `LongAdder` meet that requirement. `IDENTITY_FINISH` allows the mutable map itself to be returned. The combiner must still implement a correct associative merge because the stream framework may choose a partitioned strategy.",
    verification: runs(customConcurrentCollectorSource, "{a=3, b=2, c=1}"),
  }),

  defineQuestion({
    sequence: 61,
    topic: "streams",
    slug: "late-binding-source-mutation-and-stream-reuse",
    difficulty: 5,
    tags: ["stream-reuse", "noninterference", "late-binding", "laziness"],
    prompt: "What is the result of compiling and running this program?",
    code: { source: reuseSource, fileName: "Main.java" },
    options: [
      {
        text: "It prints `[2, 4, 6, 8]` and then `IllegalStateException`.",
        correct: true,
        rationale:
          "The ArrayList source binds when traversal begins, so the pre-terminal addition is visible; the completed pipeline then cannot be reused.",
      },
      {
        text: "It throws `ConcurrentModificationException` before printing the first line.",
        rationale:
          "The list changes before the terminal operation starts, not during traversal, and ArrayList's stream source is late-binding for this case.",
      },
      {
        text: "It prints `[2, 4, 6]` and then `3` because a stream captures a snapshot when `stream()` is called.",
        rationale:
          "An ArrayList stream is not an eager snapshot, and a stream pipeline is single-use even when its source collection remains available.",
      },
      {
        text: "It prints `[2, 4, 6, 8]` and then `4` because terminal operations automatically restart the pipeline.",
        rationale:
          "A terminal operation consumes the stream object; obtaining another result requires constructing a fresh stream from the collection.",
      },
      {
        text: "Compilation fails because a variable of type `Stream` cannot be referenced by two terminal-operation expressions.",
        rationale:
          "The compiler permits both calls; the one-shot stream lifecycle is enforced at runtime by the second terminal operation.",
      },
    ],
    explanation:
      "Stream pipelines are lazy, and the ArrayList spliterator used here binds to the list when traversal starts. Because `source.add(4)` occurs before `toList()` begins traversal, the added element is included; this is different from interfering with the source while a terminal operation is executing. After `toList()` consumes the pipeline, calling `count()` on the same stream violates its single-use lifecycle and throws `IllegalStateException`.",
    referenceLinks: [
      {
        label: "Java SE 21 Stream package — non-interference and side effects",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/package-summary.html#NonInterference",
      },
      {
        label: "Java SE 21 ArrayList spliterator late-binding behavior",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/ArrayList.html#spliterator()",
      },
    ],
    verification: runs(reuseSource, "[2, 4, 6, 8]\nIllegalStateException"),
  }),

  defineQuestion({
    sequence: 62,
    topic: "streams",
    slug: "pipeline-method-reference-consumer-function-ambiguity",
    difficulty: 5,
    tags: ["method-references", "lambdas", "overload-resolution", "pipelines"],
    prompt:
      "As written, compilation fails. Which **four** statements about the failure and proposed replacements for `seen::add` are correct?",
    code: { source: methodReferenceAmbiguitySource, fileName: "Main.java" },
    options: [
      {
        text: "The original call is ambiguous because `seen::add` is compatible with both a value-discarding `Consumer<String>` and a value-returning `Function<String, Boolean>`.",
        correct: true,
        rationale:
          "`List.add()` returns boolean, which a consumer target may discard or a function target may preserve, and neither functional interface is more specific.",
      },
      {
        text: "Replacing it with `value -> { seen.add(value); }` selects the `Consumer` overload; the collected stream result is `[a, bb]`, but the Stream specification does not guarantee the final contents of `seen`.",
        correct: true,
        rationale:
          "A block lambda with no return is only void-compatible. The Consumer path uses `peek`, whose actions may be elided even though `toList()` still returns the source elements.",
      },
      {
        text: "Replacing it with `value -> seen.add(value)` unambiguously selects the `Function` overload.",
        rationale:
          "A statement-expression lambda returning a value is both value-compatible and void-compatible, so this concise form preserves the overload ambiguity.",
      },
      {
        text: "Casting the reference to `Function<String, Boolean>` selects mapping and produces `[true, true]|[a, bb]`.",
        correct: true,
        rationale:
          "The explicit target keeps each boolean result from `add()`, while the terminal operation causes both additions to be evaluated.",
      },
      {
        text: "Casting the reference to `Consumer<String>` selects `peek()` and discards `add()`'s result, but it does not guarantee how often the side-effecting action is invoked.",
        correct: true,
        rationale:
          "The cast fixes the Consumer descriptor and leaves the original strings as stream elements; stream implementations may elide `peek` actions when they do not affect the result.",
      },
      {
        text: "Changing the reference to `ArrayList<String>::add` fixes the call because an unbound reference has the same one-argument shape.",
        rationale:
          "An unbound instance reference needs both an ArrayList receiver and a String argument, so it cannot satisfy either one-argument overload here.",
      },
    ],
    explanation:
      "A bound reference to `seen.add(String)` can adapt to `Consumer<String>` by discarding the boolean result or to `Function<String,Boolean>` by retaining it. The unrelated overloads are therefore ambiguous. A void-only block lambda or explicit cast resolves the call, but Consumer selects `peek`, whose side effects are not guaranteed to execute. Function selects `map`; its boolean results are required by `toList()`. The expression lambda remains both void- and value-compatible because a method invocation is a statement expression.",
    referenceLinks: [
      {
        label: "JLS 15.12 — Method invocation expressions and overload resolution",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12",
      },
      {
        label: "JLS 15.13 — Method reference expressions",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.13",
      },
      {
        label: "JLS 15.27 — Lambda expressions",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.27",
      },
      {
        label: "Java SE 21 Stream package — side effects",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/stream/package-summary.html#SideEffects",
      },
    ],
    verification: compileError(methodReferenceAmbiguitySource),
  }),
];
