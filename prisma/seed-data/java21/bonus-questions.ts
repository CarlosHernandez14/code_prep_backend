import { defineQuestion } from "./builders.ts";
import type { JavaVerification, SeedQuestion } from "./types.ts";

const java = (source: string, highlightedLines: number[] = []) => ({
  source,
  fileName: "Main.java",
  highlightedLines,
});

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

const multiLevelReportSource = `import java.util.*;
import java.util.stream.*;

public class Main {
    record Order(String city, String customer, List<Integer> amounts) {}

    public static void main(String[] args) {
        var orders = List.of(
                new Order("Rome", "Ann", List.of(4, 6)),
                new Order("Rome", "Bob", List.of(7)),
                new Order("Rome", "Ann", List.of(3)),
                new Order("Oslo", "Bob", List.of(5, 5)));

        Map<String, Map<String, String>> report = orders.stream().collect(
                Collectors.groupingBy(Order::city, TreeMap::new,
                        Collectors.groupingBy(Order::customer, TreeMap::new,
                                Collectors.collectingAndThen(
                                        Collectors.flatMapping(
                                                order -> order.amounts().stream(),
                                                Collectors.teeing(
                                                        Collectors.summingInt(Integer::intValue),
                                                        Collectors.counting(),
                                                        (sum, count) -> sum + "/" + count)),
                                        summary -> "[" + summary + "]"))));

        System.out.println(report);
    }
}`;

const invalidParallelCollectorSource = `import java.util.stream.*;

public class Main {
    public static void main(String[] args) {
        Collector<Integer, StringBuilder, String> collector = Collector.of(
                StringBuilder::new,
                (box, number) -> box.append(number),
                (left, right) -> left.append('|').append(right),
                StringBuilder::toString);

        System.out.println(IntStream.rangeClosed(1, 16)
                .parallel()
                .boxed()
                .collect(collector));
    }
}`;

const lambdaOverloadSource = `import java.util.function.*;

public class Main {
    static void choose(Consumer<String> consumer) {
        System.out.print("C");
    }

    static void choose(Function<String, Integer> function) {
        System.out.print("F");
    }

    public static void main(String[] args) {
        choose(text -> { return text.length(); });
        choose(text -> { text.length(); });
        choose(String::length);
    }
}`;

const dualSearchMethodReferenceSource = `import java.util.function.*;

public class Main {
    static class Gauge {
        int read() {
            return 1;
        }

        static int read(Gauge gauge) {
            return 2;
        }
    }

    public static void main(String[] args) {
        Function<Gauge, Integer> reader = Gauge::read;
        System.out.println(reader.apply(new Gauge()));
    }
}`;

const independentCaptureSource = `import java.util.*;

public class Main {
    static <T> void rotateFirstToEnd(List<T> values) {
        T first = values.remove(0);
        values.add(first);
    }

    static void rotateUnknown(List<?> values) {
        rotateFirstToEnd(values);
    }

    static <T> boolean equalFirst(List<T> left, List<T> right) {
        return Objects.equals(left.get(0), right.get(0));
    }

    static boolean equalUnknownFirst(List<?> left, List<?> right) {
        return equalFirst(left, right);
    }
}`;

const inferredIntersectionSource = `public class Main {
    interface Named {
        String name();
    }

    interface Ranked {
        int rank();
    }

    static final class Alpha implements Named, Ranked {
        public String name() { return "A"; }
        public int rank() { return 1; }
    }

    static final class Beta implements Named, Ranked {
        public String name() { return "B"; }
        public int rank() { return 2; }
    }

    static <T extends Named & Ranked> T choose(T first, T second) {
        return first;
    }

    public static void main(String[] args) {
        var value = choose(new Alpha(), new Beta());
        System.out.print(value.name() + ":" + value.rank());
    }
}`;

const optionalFallbackSource = `import java.util.*;
import java.util.stream.*;

public class Main {
    static Optional<Integer> parse(String text) {
        try {
            return Optional.of(Integer.parseInt(text));
        } catch (NumberFormatException exception) {
            return Optional.empty();
        }
    }

    static int fallback() {
        System.out.print("F");
        throw new IllegalStateException();
    }

    public static void main(String[] args) {
        try {
            int result = Stream.of("8", "x", "4")
                    .map(Main::parse)
                    .flatMap(Optional::stream)
                    .findFirst()
                    .orElse(fallback());
            System.out.print(result);
        } catch (IllegalStateException exception) {
            System.out.print("E");
        }
    }
}`;

const concurrentFrequencySource = `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.stream.*;

public class Main {
    public static void main(String[] args) {
        ConcurrentHashMap<Integer, LongAdder> counts = new ConcurrentHashMap<>();
        AtomicInteger factories = new AtomicInteger();

        List.of("aa", "b", "cc", "ddd", "e", "ff")
                .parallelStream()
                .forEach(word -> counts.computeIfAbsent(word.length(), key -> {
                    factories.incrementAndGet();
                    return new LongAdder();
                }).increment());

        String report = counts.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> entry.getKey() + "=" + entry.getValue().sum())
                .collect(Collectors.joining(","));

        System.out.print(factories + "|" + report);
    }
}`;

const collectingAndThenMutationSource = `import java.util.*;
import java.util.stream.*;

public class Main {
    public static void main(String[] args) {
        Map<Integer, List<String>> grouped = Stream.of("ant", "ape", "bear")
                .collect(Collectors.groupingBy(
                        String::length,
                        TreeMap::new,
                        Collectors.collectingAndThen(
                                Collectors.mapping(String::toUpperCase, Collectors.toList()),
                                List::copyOf)));

        try {
            grouped.put(5, List.of("MOUSE"));
            System.out.print(grouped.keySet());
            grouped.get(3).add("AXE");
        } catch (UnsupportedOperationException exception) {
            System.out.print(":UOE");
        }
    }
}`;

const intersectionLambdaOverloadSource = `public class Main {
    interface Left {
        int value();
    }

    interface Right {
        int value();
    }

    static void use(Left value) {
        System.out.print("L");
    }

    static void use(Right value) {
        System.out.print("R");
    }

    public static void main(String[] args) {
        var both = (Left & Right) () -> 21;
        System.out.print(both.value());
        use(both);
    }
}`;

export const bonusQuestions: SeedQuestion[] = [
  defineQuestion({
    sequence: 110,
    topic: "streams",
    slug: "nested-grouping-flatmapping-teeing-finisher",
    difficulty: 5,
    tags: ["groupingBy", "flatMapping", "teeing", "collectingAndThen", "TreeMap"],
    prompt:
      "What is printed? Pay attention to the level at which each downstream collector operates.",
    code: java(multiLevelReportSource, [16, 17, 18, 19, 20, 21, 22, 23, 24]),
    options: [
      {
        text: "`{Oslo={Bob=[10/2]}, Rome={Ann=[13/3], Bob=[7/1]}}`",
        correct: true,
        rationale:
          "Both TreeMap suppliers sort their keys. flatMapping contributes every amount to the current city/customer group, and teeing formats its sum and element count.",
      },
      {
        text: "`{Oslo={Bob=[10/1]}, Rome={Ann=[13/2], Bob=[7/1]}}`",
        rationale:
          "Those denominators count Order objects. counting is downstream of flatMapping, however, so it counts flattened Integer amounts instead.",
      },
      {
        text: "`{Oslo={Bob=[10/2]}, Rome={Ann=[10/2], Ann=[3/1], Bob=[7/1]}}`",
        rationale:
          "groupingBy merges all orders with the same customer key; a Map cannot retain two separate Ann entries at the same nesting level.",
      },
      {
        text: "`{Oslo={Bob=[30/6]}, Rome={Ann=[30/6], Bob=[30/6]}}`",
        rationale:
          "The flatMapping collector is created independently inside each downstream group; it does not flatten the source globally before either grouping operation.",
      },
      {
        text: "Compilation fails because `teeing` cannot combine an `Integer` result with a `Long` result.",
        rationale:
          "teeing deliberately permits different result types from its two downstream collectors, and the merger accepts the inferred Integer and Long values.",
      },
      {
        text: "An `IllegalStateException` is thrown because Ann occurs twice in Rome.",
        rationale:
          "Duplicate classification keys are normal for groupingBy; each duplicate contributes to the existing downstream reduction rather than colliding like toMap without a merge function.",
      },
    ],
    explanation:
      "The outer and inner grouping collectors establish city/customer buckets. Within each bucket, flatMapping turns every Order into its amount elements, teeing reduces those same elements to a sum and a count, and collectingAndThen decorates the merged summary. The supplied TreeMaps make both key levels deterministic.",
    verification: runs(
      multiLevelReportSource,
      "{Oslo={Bob=[10/2]}, Rome={Ann=[13/3], Bob=[7/1]}}\n",
    ),
  }),
  defineQuestion({
    sequence: 111,
    topic: "streams",
    slug: "parallel-collector-violates-reduction-contract",
    difficulty: 5,
    tags: ["parallel-stream", "Collector", "associativity", "encounter-order"],
    prompt:
      "Which two statements are correct according to the Stream and Collector contracts? **Choose two.**",
    code: java(invalidParallelCollectorSource, [5, 6, 7, 8, 9, 11, 12, 13, 14]),
    options: [
      {
        text: "The program compiles, but the Collector contract does not define one portable exact output for this parallel reduction.",
        correct: true,
        rationale:
          "The type signatures are valid, yet a collector that violates its reduction constraints cannot rely on the usual sequential/parallel equivalence guarantees.",
      },
      {
        text: "The defect is that accumulation and combination are not compatible: combining with an empty result adds `|`, while accumulating no further element does not.",
        correct: true,
        rationale:
          "A supplied empty container must act as an identity for a valid partial result. This combiner changes the represented result by appending a delimiter.",
      },
      {
        text: "Because the source is ordered, Java must print exactly `1|2|3|...|16` on every conforming implementation.",
        rationale:
          "Encounter order constrains a valid reduction; it cannot repair a collector whose accumulator and combiner represent element boundaries inconsistently.",
      },
      {
        text: "A parallel stream is required to allocate exactly one result container for each source element.",
        rationale:
          "Partition sizes and the number of mutable result containers are implementation choices, so a container may accumulate multiple elements.",
      },
      {
        text: "The combiner is never invoked for an ordered stream unless the Collector declares `UNORDERED`.",
        rationale:
          "Parallel ordered reductions may combine partial results while preserving encounter order; UNORDERED is not permission to use a combiner.",
      },
      {
        text: "The finisher must run once for every worker thread and its strings are then concatenated automatically.",
        rationale:
          "Workers reduce mutable intermediate containers; the collection framework combines those containers and applies the collector's finisher to the final reduction result.",
      },
    ],
    explanation:
      "Collector correctness depends on identity and associativity-like compatibility between the supplier, accumulator, and combiner. Here an empty right-hand partial result still introduces a delimiter, and partitions containing multiple elements omit internal delimiters. Ordering rules only preserve encounter order for a valid reduction; they do not specify behavior for a broken collector.",
    verification: compiles(invalidParallelCollectorSource),
  }),
  defineQuestion({
    sequence: 112,
    topic: "streams",
    slug: "block-lambda-shapes-versus-method-reference-overload",
    difficulty: 5,
    tags: ["overload-resolution", "lambdas", "method-references", "void-compatibility"],
    prompt: "What is the exact output?",
    code: java(lambdaOverloadSource, [14, 15, 16]),
    options: [
      {
        text: "`FCF`",
        correct: true,
        rationale:
          "The two blocks force Function then Consumer. For the exact value-returning method reference, result-aware most-specific rules prefer Function over the void Consumer target.",
      },
      {
        text: "`FCC`",
        rationale:
          "Although a method invocation result can be discarded for Consumer compatibility, the exact method reference lets overload resolution prefer the value-returning Function target.",
      },
      {
        text: "`FFF`",
        rationale:
          "The second block has no return statement and is only void-compatible. A method result being available does not force every target to be a Function.",
      },
      {
        text: "Compilation fails because all three calls are ambiguous.",
        rationale:
          "Lambda body shape participates in potential compatibility: a return block and a statement-only block eliminate different functional targets.",
      },
      {
        text: "Compilation fails only at the second call because `text.length();` is not a legal statement expression.",
        rationale:
          "A method invocation is a legal statement expression even when its return value is discarded, making that block a valid Consumer body.",
      },
    ],
    explanation:
      "Overload resolution uses whether a lambda body is void-compatible or value-compatible. The explicit-return block selects Function and the statement-only block selects Consumer. `String::length` is an exact method reference whose referenced method returns a primitive value; the result-sensitive most-specific rules prefer the value-returning Function target over Consumer, producing FCF.",
    referenceLinks: [
      {
        label: "JLS 15.12 — Method Invocation Expressions",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12",
      },
    ],
    verification: runs(lambdaOverloadSource, "FCF"),
  }),
  defineQuestion({
    sequence: 113,
    topic: "streams",
    slug: "reference-type-method-reference-dual-search",
    difficulty: 5,
    tags: ["method-references", "overload-resolution", "static-methods", "instance-methods"],
    prompt: "What happens at the assignment to `reader`?",
    code: java(dualSearchMethodReferenceSource, [15]),
    options: [
      {
        text: "Compilation fails because `Gauge::read` is ambiguous between the static one-argument method and the unbound instance zero-argument method.",
        correct: true,
        rationale:
          "For a reference-type method reference, both searches can produce a function from Gauge to int, so the target descriptor does not distinguish the declarations.",
      },
      {
        text: "It selects the instance method and prints `1` because unbound instance methods always take priority.",
        rationale:
          "There is no general priority rule that discards an equally applicable static method during this dual search.",
      },
      {
        text: "It selects the static method and prints `2` because the qualifier is a type name.",
        rationale:
          "A type-name qualifier is also the syntax for an unbound instance method reference, where the receiver becomes the first functional parameter.",
      },
      {
        text: "Compilation fails because an unbound instance method reference requires `BiFunction<Gauge, Void, Integer>`.",
        rationale:
          "The receiver occupies the Function's single input; the instance method itself declares no additional argument and needs no artificial Void parameter.",
      },
      {
        text: "The assignment compiles, but applying the function throws `IncompatibleClassChangeError`.",
        rationale:
          "Ambiguity is diagnosed while resolving the method reference; the compiler does not emit a call site that defers this choice to runtime.",
      },
    ],
    explanation:
      "A `ReferenceType::method` expression performs searches that can cover a static method with all functional arguments and an instance method whose receiver is supplied as the first functional argument. Both `read(Gauge)` and `Gauge.read()` therefore match `Function<Gauge,Integer>`, and neither declaration is more specific, so compilation fails.",
    referenceLinks: [
      {
        label: "JLS 15.13 — Method Reference Expressions",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.13",
      },
    ],
    verification: compileError(dualSearchMethodReferenceSource),
  }),
  defineQuestion({
    sequence: 114,
    topic: "generics",
    slug: "one-wildcard-capture-helper-versus-two-captures",
    difficulty: 5,
    tags: ["wildcards", "capture-conversion", "type-inference", "generic-helper"],
    prompt: "Which statement best describes compilation?",
    code: java(independentCaptureSource, [10, 18]),
    options: [
      {
        text: "`rotateUnknown` is valid because one capture can be named by the helper, but `equalUnknownFirst` fails because its two `List<?>` expressions have independent capture types.",
        correct: true,
        rationale:
          "A single wildcard list supplies one consistent T to rotateFirstToEnd. No single invariant List<T> type can accept both unrelated captures in equalFirst.",
      },
      {
        text: "Both methods compile because the compiler always replaces every `?` in one invocation with `Object`.",
        rationale:
          "Capture conversion creates fresh unknown types, not List<Object>; separate wildcard expressions are not assumed to denote the same hidden type.",
      },
      {
        text: "`rotateUnknown` fails at `values.add(first)` because no non-null value can ever be added to a `List<?>`.",
        rationale:
          "The add occurs inside a helper whose T names the capture; a value read as that same T can safely be written back to the same list.",
      },
      {
        text: "`equalUnknownFirst` compiles because `Objects.equals` accepts two `Object` arguments.",
        rationale:
          "The failure occurs before entering equalFirst, while inferring one T for both invariant List parameters; the method body cannot rescue that invocation.",
      },
      {
        text: "Both methods compile, but `equalUnknownFirst` inserts a runtime cast that can throw `ClassCastException`.",
        rationale:
          "Generic invocation compatibility is checked statically; Java does not accept unrelated captures by inserting a speculative element cast.",
      },
    ],
    explanation:
      "Capture conversion can turn one `List<?>` expression into `List<CAP>` and infer the helper's T as CAP, which is why the read-then-write rotation is safe. The two parameters of `equalUnknownFirst` undergo separate captures. Because `List` is invariant, there is no single T for which both `List<CAP1>` and `List<CAP2>` are acceptable arguments.",
    verification: compileError(independentCaptureSource),
  }),
  defineQuestion({
    sequence: 115,
    topic: "generics",
    slug: "inferred-nondenotable-intersection-return-with-var",
    difficulty: 5,
    tags: ["intersection-types", "type-inference", "var", "multiple-bounds"],
    prompt: "What happens on Java 21?",
    code: java(inferredIntersectionSource, [23, 24]),
    options: [
      {
        text: "It compiles and prints `A:1`; inference finds a common type satisfying `Named & Ranked`, and `var` preserves access to both interface members.",
        correct: true,
        rationale:
          "T may be inferred as a non-denotable intersection based on the two argument classes and the declared bounds; choose returns its first argument.",
      },
      {
        text: "Compilation fails because `Alpha` and `Beta` have no common superclass other than `Object`.",
        rationale:
          "Their relevant least upper bound includes the common Named and Ranked interfaces, so inference is not limited to writing one concrete class name.",
      },
      {
        text: "It compiles and prints `B:2` because type inference chooses the type of the final argument.",
        rationale:
          "Inference determines a common T but does not alter ordinary argument order; the generic method explicitly returns first.",
      },
      {
        text: "Compilation fails at `value.rank()` because local-variable inference keeps only the leftmost bound, `Named`.",
        rationale:
          "The inferred return type carries both bounds, so members from Named and Ranked are available through the inferred local type.",
      },
      {
        text: "It compiles but throws `ClassCastException` when the inferred intersection is applied to `Alpha`.",
        rationale:
          "Alpha explicitly implements both interfaces, and the compiler does not need an unsafe cast to satisfy either inferred bound.",
      },
    ],
    explanation:
      "Java inference can produce intersection types that cannot be written as an ordinary variable declaration. Both concrete arguments implement Named and Ranked, satisfying the method's multiple bound. The `var` local receives the inferred return type with both useful views, while the method's implementation still returns the first object, Alpha.",
    verification: runs(inferredIntersectionSource, "A:1"),
  }),
  defineQuestion({
    sequence: 116,
    topic: "streams",
    slug: "optional-stream-findfirst-eager-orelse-exception",
    difficulty: 5,
    tags: ["Optional", "flatMap", "findFirst", "orElse", "exceptions"],
    prompt: "What is the exact output?",
    code: java(optionalFallbackSource, [20, 21, 22, 23, 24, 25, 26]),
    options: [
      {
        text: "`FE`",
        correct: true,
        rationale:
          "findFirst produces a present Optional containing 8, but Java evaluates the argument to orElse eagerly; fallback prints F, throws, and the catch prints E.",
      },
      {
        text: "`8`",
        rationale:
          "That would be the result with `orElseGet(Main::fallback)`; `orElse(fallback())` invokes fallback even when the Optional already has a value.",
      },
      {
        text: "`F8`",
        rationale:
          "fallback does print F, but it throws before orElse can return the existing value, so execution never reaches the print of result.",
      },
      {
        text: "`12`",
        rationale:
          "findFirst is a short-circuiting terminal operation and returns the first surviving parsed value; the pipeline does not sum 8 and 4.",
      },
      {
        text: "`E`",
        rationale:
          "The exception is caught, but fallback prints F immediately before throwing it, so that side effect precedes E.",
      },
      {
        text: "An uncaught `NumberFormatException` is thrown for `x`.",
        rationale:
          "parse catches NumberFormatException and converts it to Optional.empty; moreover findFirst can finish after obtaining the first present value.",
      },
    ],
    explanation:
      "`map(Main::parse)` produces Optionals, and `flatMap(Optional::stream)` removes empty parse results. The first remaining element is 8. However, method arguments are evaluated before invocation, so `fallback()` runs before `orElse` can return 8. Its side effect prints F, its exception skips the result print, and the catch prints E.",
    verification: runs(optionalFallbackSource, "FE"),
  }),
  defineQuestion({
    sequence: 117,
    topic: "concurrency",
    slug: "parallel-computeifabsent-longadder-sorted-report",
    difficulty: 5,
    tags: ["ConcurrentHashMap", "computeIfAbsent", "LongAdder", "parallel-stream"],
    prompt: "What is the exact output after the parallel terminal operation completes?",
    code: java(concurrentFrequencySource, [11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22]),
    options: [
      {
        text: "`3|1=2,2=3,3=1`",
        correct: true,
        rationale:
          "There are three distinct lengths, computeIfAbsent installs one LongAdder per key atomically, all six increments finish, and the report sorts keys before joining.",
      },
      {
        text: "`6|1=2,2=3,3=1`",
        rationale:
          "Concurrent contenders do not each invoke the mapping function after a mapping exists; the computation is atomic and applied at most once per absent key here.",
      },
      {
        text: "`3|1=1,2=1,3=1`",
        rationale:
          "LongAdder supports concurrent increments; computeIfAbsent returns the shared accumulator for each length rather than replacing it for every word.",
      },
      {
        text: "The count portion is fixed, but the key order is nondeterministic because `ConcurrentHashMap` is unordered.",
        rationale:
          "The map's encounter order is irrelevant after its entries are explicitly sorted by key in the sequential reporting pipeline.",
      },
      {
        text: "The output can lose increments because `LongAdder.sum()` is not an atomic snapshot.",
        rationale:
          "The parallel forEach has completed before reporting begins, so no increments overlap the sums and every completed update is observed.",
      },
      {
        text: "A `ConcurrentModificationException` may be thrown while the map creates keys.",
        rationale:
          "ConcurrentHashMap's compute operations are designed for concurrent access and do not use fail-fast HashMap mutation checks.",
      },
    ],
    explanation:
      "The parallel stream may process words in any order, but computeIfAbsent atomically creates a value only for a missing length. With no removals or failed computations, its factory runs once for each of the three keys. LongAdder collects every update, the terminal operation waits for completion, and sorting the entry stream makes the final text deterministic.",
    verification: runs(concurrentFrequencySource, "3|1=2,2=3,3=1"),
  }),
  defineQuestion({
    sequence: 118,
    topic: "streams",
    slug: "collectingandthen-freezes-values-not-grouping-map",
    difficulty: 5,
    tags: ["groupingBy", "collectingAndThen", "List.copyOf", "mutability"],
    prompt: "What is the exact output?",
    code: java(collectingAndThenMutationSource, [6, 7, 8, 9, 10, 11, 12, 15, 16, 17]),
    options: [
      {
        text: "`[3, 4, 5]:UOE`",
        correct: true,
        rationale:
          "groupingBy returns the supplied mutable TreeMap, so put adds key 5. collectingAndThen applies List.copyOf to each downstream list, so the later add throws.",
      },
      {
        text: "`:UOE`",
        rationale:
          "The outer map was not passed through an unmodifiable finisher, so its put succeeds and the key set is printed before an inner-list mutation fails.",
      },
      {
        text: "`[3, 4]:UOE`",
        rationale:
          "Key 5 is inserted into the mutable TreeMap before keySet is evaluated; only the list associated with key 3 rejects mutation.",
      },
      {
        text: "`[3, 4, 5]` with no exception",
        rationale:
          "List.copyOf returns an unmodifiable list, so adding AXE cannot complete normally even though the containing map remains mutable.",
      },
      {
        text: "Compilation fails because `List::copyOf` cannot be inferred as a collector finisher.",
        rationale:
          "The downstream collector produces List<String>, which matches the static generic copyOf input and yields another List<String> result.",
      },
      {
        text: "A `NullPointerException` is thrown while collecting the uppercase values.",
        rationale:
          "None of the source strings or mapped uppercase values is null, so List.copyOf's null rejection is not triggered.",
      },
    ],
    explanation:
      "A downstream collectingAndThen finisher transforms each group's accumulated list; it does not transform the outer map produced by groupingBy. Consequently the supplied TreeMap accepts a new mapping and displays its sorted key set. Each original group value came from List.copyOf, however, so attempting to mutate the length-three list throws UnsupportedOperationException.",
    verification: runs(collectingAndThenMutationSource, "[3, 4, 5]:UOE"),
  }),
  defineQuestion({
    sequence: 119,
    topic: "generics",
    slug: "intersection-functional-value-ambiguous-overload",
    difficulty: 5,
    tags: ["intersection-types", "functional-interfaces", "lambdas", "overload-resolution"],
    prompt: "Which statement correctly describes compilation?",
    code: java(intersectionLambdaOverloadSource, [20, 21, 22]),
    options: [
      {
        text: "The intersection cast is a valid functional target and `both.value()` is valid, but `use(both)` is ambiguous because neither overload's parameter type is more specific than the other.",
        correct: true,
        rationale:
          "The identical abstract methods form one function type for the intersection. The later overload comparison still sees unrelated Left and Right formal parameter types.",
      },
      {
        text: "The intersection cast is illegal because two interfaces always contribute two distinct abstract methods.",
        rationale:
          "Abstract methods with matching signatures and compatible returns can represent one function type across an intersection.",
      },
      {
        text: "The call selects `use(Left)` and, if compiled, would print `21L` because the leftmost bound wins overload resolution.",
        rationale:
          "Intersection bound order does not make Left a subtype of Right or make its overload more specific.",
      },
      {
        text: "The call selects `use(Right)` because the rightmost interface is the runtime proxy's primary interface.",
        rationale:
          "Lambda translation details do not participate in source overload resolution, and the source formal types remain unrelated.",
      },
      {
        text: "The class compiles, prints `21LR`, and invokes both overloads once.",
        rationale:
          "A single invocation never dispatches to two overloaded methods; when no unique most-specific overload exists, compilation fails.",
      },
      {
        text: "The class compiles but throws `ClassCastException` while casting the lambda to `Left & Right`.",
        rationale:
          "The lambda is created directly for the legal intersection target; this is not a runtime cast of an object implementing only one interface.",
      },
    ],
    explanation:
      "An intersection of functional interfaces is itself a legal lambda target when the inherited abstract methods describe one compatible function. The inferred local therefore exposes value(). But overload resolution compares the two use declarations by their formal parameter types. Left and Right are unrelated, and intersection-bound order supplies no tie-breaker, so use(both) is ambiguous.",
    referenceLinks: [
      {
        label: "JLS 9.8 — Functional Interfaces",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-9.html#jls-9.8",
      },
    ],
    verification: compileError(intersectionLambdaOverloadSource),
  }),
];
