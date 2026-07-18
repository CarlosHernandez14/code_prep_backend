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

const q48 = `import java.util.List;
import java.util.TreeMap;

import static java.util.stream.Collectors.*;

public class Main {
    record Sale(String department, String item, int quantity) {}

    public static void main(String[] args) {
        var sales = List.of(
                new Sale("A", "x", 1),
                new Sale("A", "y", 2),
                new Sale("B", "z", 1));

        var result = sales.stream().collect(
                groupingBy(Sale::department, TreeMap::new,
                        filtering(s -> s.quantity() >= 2,
                                mapping(Sale::item, joining("|")))));

        System.out.print(result + ":" + result.containsKey("B"));
    }
}`;

const q49 = `import java.util.List;
import java.util.TreeMap;
import java.util.TreeSet;

import static java.util.stream.Collectors.*;

public class Main {
    record Order(String customer, List<String> tags) {}

    public static void main(String[] args) {
        var orders = List.of(
                new Order("Ana", List.of("vip", "new")),
                new Order("Bob", List.of()),
                new Order("Ana", List.of("sale", "vip")));

        var result = orders.stream().collect(
                groupingBy(Order::customer, TreeMap::new,
                        flatMapping(order -> order.tags().stream(),
                                toCollection(TreeSet::new))));

        System.out.print(result);
    }
}`;

const q50 = `import java.util.List;
import java.util.TreeMap;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

public class Main {
    record Member(String team, String name) {}

    public static void main(String[] args) {
        var result = Stream.of(
                        new Member("A", "Ana"),
                        new Member("B", "Bo"),
                        new Member("A", "Al"))
                .collect(groupingBy(Member::team, TreeMap::new,
                        collectingAndThen(
                                mapping(Member::name, toList()),
                                List::copyOf)));

        try {
            result.get("A").add("Ada");
        } catch (UnsupportedOperationException ex) {
            System.out.print(result.get("A") + ":" + result.get("B") + ":fixed");
        }
    }
}`;

const q51 = `import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

public class Main {
    public static void main(String[] args) {
        String result = Stream.of(2, 3, 6, 9).collect(
                teeing(
                        filtering(n -> n % 2 == 0,
                                summingInt(Integer::intValue)),
                        mapping(n -> n / 3, toList()),
                        (evenSum, quotients) -> evenSum + ":" + quotients));

        System.out.print(result);
    }
}`;

const q52 = `import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

public class Main {
    public static void main(String[] args) {
        var result = Stream.of(1, 3, 5).collect(
                partitioningBy(n -> n % 2 == 0,
                        mapping(n -> n * 2,
                                maxBy(Integer::compareTo))));

        System.out.print(result.get(true) + ":"
                + result.get(false) + ":" + result.size());
    }
}`;

const q53 = `import java.util.Locale;
import java.util.TreeMap;
import java.util.stream.Stream;

import static java.util.stream.Collectors.toMap;

public class Main {
    record Price(String code, int amount) {}

    public static void main(String[] args) {
        var result = Stream.of(
                        new Price("B", 5),
                        new Price("a", 10),
                        new Price("A", 3),
                        new Price("b", 2),
                        new Price("A", 1))
                .collect(toMap(
                        p -> p.code().toLowerCase(Locale.ROOT),
                        Price::amount,
                        (existing, incoming) -> existing - incoming,
                        TreeMap::new));

        System.out.print(result.getClass().getSimpleName() + ":" + result);
    }
}`;

const q54 = `import java.util.LinkedHashMap;
import java.util.stream.Stream;

import static java.util.stream.Collectors.toMap;

public class Main {
    record Pair(String key, int value) {}

    public static void main(String[] args) {
        var result = Stream.of(
                        new Pair("A", 1),
                        new Pair("B", 2),
                        new Pair("A", 3),
                        new Pair("A", 4))
                .collect(toMap(
                        Pair::key,
                        Pair::value,
                        (oldValue, newValue) -> newValue == 3
                                ? null
                                : oldValue + newValue,
                        LinkedHashMap::new));

        System.out.print(result);
    }
}`;

const q55 = `import java.util.TreeMap;
import java.util.stream.Stream;

import static java.util.stream.Collectors.*;

public class Main {
    record Bid(String room, int amount, boolean accepted) {}

    public static void main(String[] args) {
        var result = Stream.of(
                        new Bid("A", 90, false),
                        new Bid("A", 70, true),
                        new Bid("B", 5, false))
                .collect(groupingBy(Bid::room, TreeMap::new,
                        filtering(Bid::accepted,
                                reducing(100, Bid::amount, Integer::min))));

        System.out.print(result);
    }
}`;

export const streamQuestions: SeedQuestion[] = [
  defineQuestion({
    sequence: 48,
    topic: "streams",
    slug: "groupingby-downstream-filtering-retains-empty-group",
    difficulty: 5,
    tags: ["groupingby", "filtering", "mapping", "joining"],
    prompt: "What is printed?",
    code: java(q48, [16, 17, 18]),
    options: [
      {
        text: "`{A=y}:false`",
        rationale: "This treats downstream `filtering` as though it were an upstream `filter`, which would prevent department B from reaching the classifier at all.",
      },
      {
        text: "`{A=y, B=}:true`",
        correct: true,
        rationale: "Both departments are classified before the downstream filter runs. B therefore retains a group whose `joining` collector has its empty-string result.",
      },
      {
        text: "`{A=x|y, B=z}:true`",
        rationale: "The filtering collector rejects every sale whose quantity is less than two before the item is mapped into the downstream joiner.",
      },
      {
        text: "`{A=y, B=null}:true`",
        rationale: "An empty `joining` collector finishes as the empty string, not as null; collector finishers do not synthesize null for empty groups.",
      },
      {
        text: "A `NoSuchElementException` is thrown for department B.",
        rationale: "No optional value is unwrapped. `joining` has a valid identity result for zero accepted elements, so collection completes normally.",
      },
    ],
    explanation: "`groupingBy` creates a downstream container after an element reaches a department. The nested `filtering` collector then decides whether that element reaches `mapping`. Consequently B remains present, while its `joining` result is the empty string.",
    verification: runs(q48, "{A=y, B=}:true"),
  }),
  defineQuestion({
    sequence: 49,
    topic: "streams",
    slug: "groupingby-flatmapping-empty-and-deduplicated-groups",
    difficulty: 4,
    tags: ["groupingby", "flatmapping", "treeset", "downstream-collector"],
    prompt: "What is printed?",
    code: java(q49, [17, 18, 19]),
    options: [
      {
        text: "`{Ana=[vip, new, sale, vip]}`",
        rationale: "This ignores both the `TreeSet` downstream collector, which sorts and removes duplicates, and Bob's already-created empty group.",
      },
      {
        text: "`{Ana=[new, sale, vip], Bob=[]}`",
        correct: true,
        rationale: "Each order is classified first, and each tag stream is flattened into that customer's `TreeSet`; Bob's empty tag stream still leaves an empty group.",
      },
      {
        text: "`{Ana=[[vip, new], [sale, vip]], Bob=[[]]}`",
        rationale: "That shape would result from mapping each order to its list. `flatMapping` instead contributes the individual tag elements to the downstream collector.",
      },
      {
        text: "`{Ana=[new, sale, vip]}`",
        rationale: "An empty mapped stream contributes no tags, but it does not undo the grouping operation that already allocated Bob's downstream result container.",
      },
      {
        text: "Compilation fails because `flatMapping` cannot flatten a stream produced by a lambda.",
        rationale: "The mapper required by `flatMapping` is specifically a function producing a stream; this lambda has exactly the required form.",
      },
    ],
    explanation: "The classifier runs on orders, while `flatMapping` converts each order to zero or more tags for its group's downstream `TreeSet`. The set sorts and deduplicates Ana's tags, and Bob's empty mapped stream produces an empty set rather than removing the key.",
    verification: runs(q49, "{Ana=[new, sale, vip], Bob=[]}"),
  }),
  defineQuestion({
    sequence: 50,
    topic: "streams",
    slug: "groupingby-collectingandthen-list-copy-finishers",
    difficulty: 5,
    tags: ["groupingby", "collectingandthen", "mapping", "immutability"],
    prompt: "What is printed?",
    code: java(q50, [15, 16, 17, 18, 21]),
    options: [
      {
        text: "`[Ana, Al]:[Bo]:fixed`",
        correct: true,
        rationale: "The finisher applies `List.copyOf` independently to each group's accumulated name list. Adding to A's copied list therefore throws and reaches the catch block.",
      },
      {
        text: "`[Ana, Al, Ada]:[Bo]:fixed`",
        rationale: "The failed `add` operation does not partially mutate an unmodifiable list, so Ada cannot appear in the value printed by the catch block.",
      },
      {
        text: "Nothing is printed because the outer `TreeMap` is also unmodifiable.",
        rationale: "The finisher transforms each downstream list only. `groupingBy` still creates an ordinary mutable `TreeMap`; the attempted mutation targets a value, not the map.",
      },
      {
        text: "Compilation fails because `List::copyOf` cannot be inferred as a collector finisher.",
        rationale: "The downstream `mapping` collector produces a `List<String>`, providing enough target type information to adapt the generic `List.copyOf` method reference.",
      },
      {
        text: "The `add` succeeds because `toList()` always returns an `ArrayList`.",
        rationale: "Even if the intermediate list happens to be mutable, `collectingAndThen` replaces each finished result with the unmodifiable copy returned by `List.copyOf`.",
      },
    ],
    explanation: "`collectingAndThen` invokes its finisher on every completed downstream result, not on the outer grouping map. Encounter order within each group is retained by the list collector, but the `List.copyOf` results reject mutation, so the catch prints the original names.",
    verification: runs(q50, "[Ana, Al]:[Bo]:fixed"),
  }),
  defineQuestion({
    sequence: 51,
    topic: "streams",
    slug: "teeing-feeds-every-element-to-both-downstreams",
    difficulty: 5,
    tags: ["teeing", "filtering", "mapping", "integer-division"],
    prompt: "What is printed?",
    code: java(q51, [7, 8, 9, 10, 11, 12]),
    options: [
      {
        text: "`8:[0, 1, 2, 3]`",
        correct: true,
        rationale: "Both downstream collectors receive all four source elements. Only the first downstream filters, while the second maps every integer using integer division by three.",
      },
      {
        text: "`8:[0, 2]`",
        rationale: "This incorrectly lets the first downstream's even-number filter constrain the second downstream; `teeing` feeds each input to both collectors independently.",
      },
      {
        text: "`20:[0, 1, 2, 3]`",
        rationale: "The first downstream sums only even values, so 3 and 9 never reach `summingInt`; the even sum is eight rather than twenty.",
      },
      {
        text: "`8:[0.66, 1.0, 2.0, 3.0]`",
        rationale: "Both operands of `n / 3` are integers. The mapped values use truncating integer division and are stored as integers, not floating-point numbers.",
      },
      {
        text: "Compilation fails because a stream cannot have two terminal collectors.",
        rationale: "There is one terminal `collect` operation. `teeing` is a single composite collector containing two downstream accumulation strategies.",
      },
    ],
    explanation: "A teeing collector duplicates the accumulation path: every input is offered to both downstream collectors, and their completed results are passed to the merger. Downstream filtering is local to the even sum, while the quotient list observes all four values.",
    verification: runs(q51, "8:[0, 1, 2, 3]"),
  }),
  defineQuestion({
    sequence: 52,
    topic: "streams",
    slug: "partitioningby-materializes-both-boolean-results",
    difficulty: 4,
    tags: ["partitioningby", "mapping", "maxby", "optional"],
    prompt: "What is printed?",
    code: java(q52, [7, 8, 9, 11, 12]),
    options: [
      {
        text: "`null:Optional[10]:1`",
        rationale: "Unlike a general grouping collector, `partitioningBy` returns entries for both Boolean keys even when one partition receives no elements.",
      },
      {
        text: "`Optional.empty:Optional[10]:2`",
        correct: true,
        rationale: "The even partition exists but its `maxBy` downstream sees no values, producing `Optional.empty`; doubled odd values have a maximum of ten.",
      },
      {
        text: "`Optional.empty:Optional[5]:2`",
        rationale: "The mapping downstream doubles values before `maxBy` compares them, so the false partition's maximum is ten rather than five.",
      },
      {
        text: "`Optional[2]:Optional[10]:2`",
        rationale: "No even source element exists. `partitioningBy` supplies an empty downstream result, but it does not invent an element for that partition.",
      },
      {
        text: "A `NoSuchElementException` is thrown while finishing the even partition.",
        rationale: "`maxBy` represents absence with `Optional.empty`; it does not call `Optional.get` or otherwise throw for an empty input.",
      },
    ],
    explanation: "`partitioningBy` always produces a map containing both `true` and `false` keys. The downstream collector is finished for each partition, so `maxBy` yields an empty optional for the missing even side and `Optional[10]` after doubling the odd values.",
    verification: runs(q52, "Optional.empty:Optional[10]:2"),
  }),
  defineQuestion({
    sequence: 53,
    topic: "streams",
    slug: "tomap-merge-operand-order-and-map-supplier",
    difficulty: 5,
    tags: ["tomap", "merge-function", "treemap", "method-reference"],
    prompt: "What is printed?",
    code: java(q53, [15, 16, 17, 18, 19, 20]),
    options: [
      {
        text: "`TreeMap:{a=6, b=3}`",
        correct: true,
        rationale: "For each collision, the existing value is the first merge argument and the incoming value is second: `10-3-1` is six and `5-2` is three.",
      },
      {
        text: "`TreeMap:{a=8, b=-3}`",
        rationale: "Those values come from reversing the merge operands. The collector passes the value already in the map before the newly encountered value.",
      },
      {
        text: "`LinkedHashMap:{b=3, a=6}`",
        rationale: "Encounter order does not choose the map implementation here; the fourth collector argument explicitly supplies a `TreeMap`, which sorts the normalized keys.",
      },
      {
        text: "An `IllegalStateException` is thrown when `A` normalizes to the existing key `a`.",
        rationale: "Duplicate normalized keys would throw with the two-argument overload, but this call supplies a merge function specifically to resolve collisions.",
      },
      {
        text: "Compilation fails because `Price::amount` returns primitive `int`.",
        rationale: "The value mapper may return a boxed map value; target typing permits boxing the primitive `int` returned by the record accessor to `Integer`.",
      },
    ],
    explanation: "The key mapper normalizes letter case, causing three `a` values and two `b` values to collide. In this sequential ordered pipeline the merge function subtracts each incoming value from the existing value, while the supplier determines the sorted `TreeMap` result.",
    verification: runs(q53, "TreeMap:{a=6, b=3}"),
  }),
  defineQuestion({
    sequence: 54,
    topic: "streams",
    slug: "tomap-null-merge-result-removes-linkedhashmap-entry",
    difficulty: 5,
    tags: ["tomap", "merge-function", "linkedhashmap", "null-result"],
    prompt: "What is printed?",
    code: java(q54, [14, 15, 16, 17, 18, 19, 20]),
    options: [
      {
        text: "`{A=4, B=2}`",
        rationale: "This has the right final values but overlooks insertion order: A is removed on the collision with 3 and later reinserted after B.",
      },
      {
        text: "`{B=2, A=4}`",
        correct: true,
        rationale: "The null remapping result removes A. The final A value is then a fresh insertion into the supplied `LinkedHashMap`, placing it after B.",
      },
      {
        text: "`{A=null, B=2}`",
        rationale: "A null merge result removes the mapping; it is not stored as a null value. The later A element inserts a new mapping with value four.",
      },
      {
        text: "`{A=8, B=2}`",
        rationale: "The value three is not added to one. It triggers a null remapping result that removes A, so the later four has no old value to combine with.",
      },
      {
        text: "A `NullPointerException` is thrown because collector merge functions may not return null.",
        rationale: "This `toMap` overload applies map-merge semantics: a null remapping result removes an existing mapping rather than storing null or necessarily throwing.",
      },
    ],
    explanation: "The duplicate A with value three invokes the merge function and returns null, which removes A under `Map.merge` semantics. When A with value four arrives, it is inserted anew. The supplied insertion-ordered map therefore prints B before the reinserted A.",
    verification: runs(q54, "{B=2, A=4}"),
  }),
  defineQuestion({
    sequence: 55,
    topic: "streams",
    slug: "groupingby-filtering-reducing-identity-empty-group",
    difficulty: 5,
    tags: ["groupingby", "filtering", "reducing", "identity"],
    prompt: "What is printed?",
    code: java(q55, [14, 15, 16]),
    options: [
      {
        text: "`{A=70}`",
        rationale: "This treats filtering as an upstream operation. Room B is classified before its rejected bid reaches the downstream filter, so its key remains.",
      },
      {
        text: "`{A=70, B=100}`",
        correct: true,
        rationale: "Room A reduces the identity and its accepted amount with `min`. B keeps a downstream container but accepts no bids, so its reduction finishes as the identity 100.",
      },
      {
        text: "`{A=70, B=5}`",
        rationale: "B's amount belongs to a rejected bid. It creates the group through classification but never reaches the downstream reducing collector.",
      },
      {
        text: "`{A=100, B=100}`",
        rationale: "The reduction identity is a starting value, not an absorbing result. `Integer.min(100, 70)` changes A's accumulated value to seventy.",
      },
      {
        text: "`{A=Optional[70], B=Optional.empty}`",
        rationale: "That shape belongs to the no-identity reducing overload. Supplying identity 100 makes the downstream result a plain `Integer`, including for empty input.",
      },
    ],
    explanation: "Classification happens before downstream filtering, so even a room with no accepted bids has a group. The identity-based reducing collector returns an `Integer` rather than an optional and finishes an empty accepted-bid group with its identity value of 100.",
    verification: runs(q55, "{A=70, B=100}"),
  }),
];
