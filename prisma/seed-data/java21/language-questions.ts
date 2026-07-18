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

const compileError = (source: string): JavaVerification => ({
  outcome: "COMPILE_ERROR",
  files: { "Main.java": source },
});

const q01 = `public class Main {
    static int length(String value) {
        return switch (value) {
            case CharSequence sequence -> sequence.length();
            case String text -> text.strip().length();
        };
    }
}`;

const q02 = `public class Main {
    static String classify(Object value) {
        return switch (value) {
            case Integer i when i > 0 -> "P";
            case Integer i -> "I";
            case null -> "N";
            default -> "O";
        };
    }

    public static void main(String[] args) {
        System.out.print(classify(3) + classify(0) + classify(null));
    }
}`;

const q03 = `public class Main {
    sealed interface Expr permits Lit, Add {}
    record Lit(int value) implements Expr {}
    record Add(Expr left, Expr right) implements Expr {}

    static int evaluate(Expr expression) {
        return switch (expression) {
            case Lit(var n) -> n;
            case Add(Lit(var a), Add(Lit(var b), Lit(var c))) -> a + b + c;
            case Add(var left, var right) -> evaluate(left) + evaluate(right);
        };
    }

    public static void main(String[] args) {
        System.out.print(evaluate(new Add(new Lit(1),
                new Add(new Lit(2), new Lit(3)))));
    }
}`;

const q04 = `public class Main {
    record Box<T>(T value) {}
    record Pair<T, U>(T first, U second) {}

    static String expand(Pair<Box<String>, Integer> pair) {
        return switch (pair) {
            case Pair(Box(var text), var count) -> text.repeat(count);
        };
    }

    public static void main(String[] args) {
        System.out.print(expand(new Pair<>(new Box<>("ab"), 2)));
    }
}`;

const q05 = `public class Main {
    sealed interface Token permits Word, End {}
    record Word(String text) implements Token {}
    record End() implements Token {}

    static int width(Token token) {
        return switch (token) {
            case Word(var text) -> text.length();
            case End ignored -> 0;
        };
    }

    public static void main(String[] args) {
        try {
            System.out.print(width(null));
        } catch (NullPointerException ex) {
            System.out.print("NPE");
        }
    }
}`;

const q07 = `public class Main {
    static boolean useful(Object value) {
        if (value instanceof String text || text.isBlank()) {
            return !text.isEmpty();
        }
        return false;
    }
}`;

const q08 = `public class Main {
    static int width(Object value) {
        if (!(value instanceof String text)) {
            return -1;
        }
        return text.strip().length();
    }

    public static void main(String[] args) {
        System.out.print(width("  cat ") + ":" + width(7));
    }
}`;

const q09 = `public class Main {
    static int value(int selector) {
        final int result;
        switch (selector) {
            case 0:
                result = 10;
            case 1:
                result = 20;
                break;
            default:
                result = 30;
        }
        return result;
    }
}`;

const q10 = `public class Main {
    public static void main(String[] args) {
        int count = 1;
        Runnable task = () -> System.out.print(count);
        count += 1;
        task.run();
    }
}`;

const q11 = `class A {
    static int value = B.value + 1;
    static { System.out.print("A=" + value + ";"); }
}

class B {
    static int value = A.value + 1;
    static { System.out.print("B=" + value + ";"); }
}

public class Main {
    public static void main(String[] args) {
        System.out.print(A.value + "," + B.value);
    }
}`;

const q12 = `class Flags {
    static { System.out.print("init "); }
    static final int SIZE = 3;
    static final Integer BOXED = 4;
}

public class Main {
    public static void main(String[] args) {
        System.out.print(Flags.SIZE + " ");
        System.out.print(Flags.BOXED);
    }
}`;

const q13 = `public class Main {
    static void choose(long value)    { System.out.print("L"); }
    static void choose(Integer value) { System.out.print("I"); }
    static void choose(int... value)  { System.out.print("V"); }

    public static void main(String[] args) {
        int value = 7;
        choose(value);
    }
}`;

const q14 = `public class Main {
    static void inspect(String value)        { System.out.print("S"); }
    static void inspect(StringBuilder value) { System.out.print("B"); }
    static void inspect(Object value)        { System.out.print("O"); }

    public static void main(String[] args) {
        inspect(null);
    }
}`;

const q15 = `public class Main {
    public static void main(String[] args) {
        short small = 1;
        small += 1.9;
        var total = small + 1;
        char letter = 'A';
        letter++;
        System.out.print(total + ":" + small + ":" + letter);
    }
}`;

const q16 = `public class Main {
    public static void main(String[] args) {
        double value = Double.NaN;
        var set = new java.util.HashSet<Double>();
        set.add(value);
        System.out.print((value == value) + ":"
                + (value != value) + ":"
                + set.contains(Double.NaN) + ":"
                + Double.compare(value, Double.NaN));
    }
}`;

const q17 = `public class Main {
    public static void main(String[] args) {
        // \\u000d System.out.print("A");
        System.out.print("B");
    }
}`;

const q18 = `public class Main {
    public static void main(String[] args) {
        String text = """
                alpha
                  beta\\
                gamma
                """;
        System.out.print(text.replace(" ", "·").replace("\\n", "|"));
    }
}`;

const q19 = `class Parent {
    static void reset() {}
}

class Child extends Parent {
    void reset() {}
}

public class Main {}`;

const q20 = `class Base {
    int value = mark("B", 1);

    Base() { show(); }

    static int mark(String label, int value) {
        System.out.print(label + ";");
        return value;
    }

    void show() { System.out.print("base=" + value + ";"); }
}

class Derived extends Base {
    int value = mark("D", 2);

    Derived() { show(); }

    @Override void show() { System.out.print(value + ";"); }
}

public class Main {
    public static void main(String[] args) { new Derived(); }
}`;

const q21 = `import java.util.concurrent.Callable;

public class Main {
    public static void main(String[] args) {
        Callable<String> task = new Callable<>() {
            public String call() { return "done"; }
            public void reset() {}
        };
        System.out.print(task);
    }
}`;

const q22 = `public class Main {
    public static void main(String[] args) {
        int factor = 2;
        class Multiplier {
            int apply(int value) { return value * factor; }
        }
        factor++;
        System.out.print(new Multiplier().apply(3));
    }
}`;

const q23 = `public class Main {
    private final int base;

    Main(int base) { this.base = base; }

    class Adder {
        int add(int value) { return base + value; }
    }

    public static void main(String[] args) {
        Main first = new Main(3);
        Main second = new Main(10);
        Main.Adder adder = first.new Adder();
        System.out.print(adder.add(2) + ":" + second.new Adder().add(2));
    }
}`;

const q24 = `public class Main {
    int value = 1;

    class Middle {
        int value = 2;

        class Inner {
            int value = 3;

            void print() {
                System.out.print(value + ":" + this.value + ":"
                        + Middle.this.value + ":" + Main.this.value);
            }
        }
    }

    public static void main(String[] args) {
        new Main().new Middle().new Inner().print();
    }
}`;

const q25 = `class Base {
    String name() { return "B"; }
}

public class Main extends Base {
    @Override String name() { return "C"; }

    class Inner {
        String names() { return Main.super.name() + Main.this.name(); }
    }

    public static void main(String[] args) {
        Main owner = new Main();
        System.out.print(owner.new Inner().names());
    }
}`;

const q26 = `public class Main {
    record Range(int low, int high) {
        Range {
            if (low > high) {
                int temporary = low;
                low = high;
                high = temporary;
            }
            this.low = low;
        }
    }
}`;

const q27 = `public class Main {
    record Data(int[] values) {}

    public static void main(String[] args) {
        int[] shared = { 1, 2 };
        Data first = new Data(shared);
        Data second = new Data(new int[] { 1, 2 });
        Data third = new Data(shared);
        System.out.print(first.equals(second) + ":"
                + first.equals(third) + ":"
                + java.util.Arrays.equals(first.values(), second.values()));
    }
}`;

const q28 = `public class Main {
    static final class Key {
        private final int id;
        Key(int id) { this.id = id; }

        @Override public boolean equals(Object other) {
            return other instanceof Key key && id % 10 == key.id % 10;
        }

        @Override public int hashCode() { return id; }
    }

    public static void main(String[] args) {
        Key one = new Key(1);
        Key eleven = new Key(11);
        System.out.print(one.equals(eleven) + ":"
                + (one.hashCode() == eleven.hashCode()));
    }
}`;

const q29 = `import java.util.HashSet;
import java.util.TreeSet;

public class Main {
    record Student(int id, String name) implements Comparable<Student> {
        @Override public int compareTo(Student other) {
            return name.compareTo(other.name);
        }
    }

    public static void main(String[] args) {
        Student first = new Student(1, "Ana");
        Student second = new Student(2, "Ana");
        var sorted = new TreeSet<Student>();
        var hashed = new HashSet<Student>();
        sorted.add(first); sorted.add(second);
        hashed.add(first); hashed.add(second);
        System.out.print(sorted.size() + ":" + hashed.size());
    }
}`;

const q30 = `import java.util.ArrayList;
import java.util.Comparator;

public class Main {
    record Item(String name, int score) {}

    public static void main(String[] args) {
        var items = new ArrayList<Item>();
        items.add(new Item("B", 2));
        items.add(new Item("Z", 1));
        items.add(new Item("A", 2));

        Comparator<Item> order = Comparator.comparingInt(Item::score)
                .reversed()
                .thenComparing(Item::name);
        items.sort(order);
        items.forEach(item -> System.out.print(item.name()));
    }
}`;

const q31 = `sealed class Root permits Branch {}
non-sealed class Branch extends Root {}
final class Leaf extends Root {}

public class Main {}`;

const q32 = `interface Resettable {
    private void reset() {}
}

public class Main implements Resettable {
    @Override
    public void reset() {}
}`;

const q33 = `import java.util.List;

public class Main {
    @SafeVarargs
    void merge(List<String>... groups) {}
}`;

const q34 = `import java.io.FileNotFoundException;
import java.io.IOException;

class Parent {
    protected Number read() throws IOException { return 1; }
}

public class Main extends Parent {
    @Override
    public Integer read() throws FileNotFoundException { return 2; }

    public static void main(String[] args) throws IOException {
        Parent value = new Main();
        System.out.print(value.read());
    }
}`;

const q35 = `import java.lang.annotation.Inherited;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;

@Inherited
@Retention(RetentionPolicy.RUNTIME)
@interface Marker {}

@Marker class Base {}
@Marker interface Tagged {}
class FromClass extends Base {}
class FromInterface implements Tagged {}

public class Main {
    public static void main(String[] args) {
        System.out.print(FromClass.class.isAnnotationPresent(Marker.class)
                + ":" + FromInterface.class.isAnnotationPresent(Marker.class));
    }
}`;

export const languageQuestions: SeedQuestion[] = [
  defineQuestion({
    sequence: 1,
    topic: "fundamentals",
    slug: "pattern-dominance-supertype-before-subtype",
    difficulty: 5,
    tags: ["pattern-matching", "switch", "dominance", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q01, [4, 5]),
    options: [
      { text: "It compiles; `length(\" cat \")` returns `5`.", rationale: "This assumes the first applicable case merely has priority. The later `String` pattern is illegal because the preceding `CharSequence` pattern matches every possible `String` selector.", },
      { text: "It compiles; `length(\" cat \")` returns `3`.", rationale: "That would require the `String` case to be reachable, but it is dominated before runtime selection is relevant.", },
      { text: "Compilation fails because the `String` case is dominated by the `CharSequence` case.", correct: true, rationale: "`String` implements `CharSequence`; with a selector statically typed as `String`, the first type pattern covers all values the second type pattern could match.", },
      { text: "Compilation fails because a pattern switch over `String` must include `default`.", rationale: "An unconditional pattern for the selector type can make the switch exhaustive; the error is dominance, not exhaustiveness.", },
      { text: "It compiles but throws `MatchException` for `null` only.", rationale: "The source never compiles, so no runtime match behavior can occur.", },
    ],
    explanation: "Case labels are checked for dominance at compile time. A `CharSequence` type pattern dominates a later `String` type pattern because every `String` is a `CharSequence`. Reversing the two labels would make both reachable.",
    verification: compileError(q01),
  }),
  defineQuestion({
    sequence: 2,
    topic: "fundamentals",
    slug: "guarded-pattern-order-and-null-case",
    difficulty: 4,
    tags: ["pattern-matching", "guards", "null", "switch"],
    prompt: "Which three statements are true? Choose exactly three.",
    code: java(q02, [4, 5, 6]),
    options: [
      { text: "`classify(3)` returns `\"P\"`.", correct: true, rationale: "The `Integer` pattern matches and its `i > 0` guard is true, so the first case is selected.", },
      { text: "`classify(0)` returns `\"I\"`.", correct: true, rationale: "The positive guard rejects zero, after which the unguarded `Integer` pattern accepts it.", },
      { text: "`classify(null)` returns `\"N\"`.", correct: true, rationale: "The explicit null label accepts the null selector before `default` is considered.", },
      { text: "The guarded `Integer` case is dominated by the unguarded `Integer` case.", rationale: "The guarded pattern appears first. Reversing the two cases would create dominance, but the shown order keeps both reachable.", },
      { text: "Compilation fails because `default` and `case null` cannot appear in the same switch.", rationale: "The labels cover different values and are valid together: null is explicit, while default handles remaining non-null objects.", },
    ],
    explanation: "A guard refines a pattern but does not make the following unguarded pattern redundant. Null must be selected explicitly; here it is, so the calls print `P`, `I`, and `N`.",
    verification: runs(q02, "PIN"),
  }),
  defineQuestion({
    sequence: 3,
    topic: "fundamentals",
    slug: "nested-record-pattern-specific-before-general",
    difficulty: 5,
    tags: ["record-patterns", "sealed-types", "switch", "deconstruction"],
    prompt: "What is printed?",
    code: java(q03, [8, 9, 10]),
    options: [
      { text: "`3`", rationale: "This overlooks the third literal. The nested pattern binds `a`, `b`, and `c`, whose values sum to six.", },
      { text: "`6`", correct: true, rationale: "The value has exactly the nested `Add(Lit, Add(Lit, Lit))` shape, so the specialized case matches first and adds `1 + 2 + 3`.", },
      { text: "Compilation fails because a record pattern cannot contain another record pattern.", rationale: "Java 21 supports nested record patterns; compatible component patterns can be recursively deconstructed.", },
      { text: "Compilation fails because `Add(var left, var right)` dominates the preceding nested case.", rationale: "Dominance is sensitive to order. The broad `Add` case follows the specialized case, so both are reachable.", },
      { text: "A `MatchException` is thrown because `Expr` has no `default` case.", rationale: "The sealed hierarchy is exhaustively covered by `Lit` and the general `Add` pattern; no `default` is required.", },
    ],
    explanation: "The specialized nested record pattern is tested before the catch-all `Add` deconstruction. It binds all three literal components directly and yields six. The final `Add` case also makes arbitrary addition trees exhaustive.",
    verification: runs(q03, "6"),
  }),
  defineQuestion({
    sequence: 4,
    topic: "fundamentals",
    slug: "generic-record-pattern-type-inference",
    difficulty: 5,
    tags: ["record-patterns", "generics", "type-inference", "deconstruction"],
    prompt: "What is printed?",
    code: java(q04, [7]),
    options: [
      { text: "`abab`", correct: true, rationale: "The selector type lets the compiler infer `text` as `String` and `count` as `Integer`; unboxing supplies the `int` accepted by `String.repeat`.", },
      { text: "`ab2`", rationale: "Record patterns deconstruct both components; the method calls `repeat(count)` rather than concatenating the count.", },
      { text: "Compilation fails because generic record patterns must spell out every type argument.", rationale: "Java 21 supports inference of generic record-pattern type arguments from the selector and component types.", },
      { text: "Compilation fails because the nested `Box(var text)` has erased type `Object`.", rationale: "Pattern type inference preserves the statically known `Box<String>` component type here, so `text` is a `String`.", },
      { text: "A `ClassCastException` is thrown when `Integer` is unboxed.", rationale: "The second component was created as an `Integer` compatible with `Pair<Box<String>, Integer>`; ordinary unboxing succeeds.", },
    ],
    explanation: "Record-pattern inference works through nested generic components. The statically known pair type establishes `Box<String>` and `Integer`, allowing `text.repeat(count)` to compile and produce `abab`.",
    verification: runs(q04, "abab"),
  }),
  defineQuestion({
    sequence: 5,
    topic: "fundamentals",
    slug: "exhaustive-sealed-switch-null-selector",
    difficulty: 5,
    tags: ["sealed-types", "switch", "null", "exhaustiveness"],
    prompt: "Which two statements are true? Choose exactly two.",
    code: java(q05, [8, 9, 10, 16]),
    options: [
      { text: "The switch expression compiles without a `default` label.", correct: true, rationale: "The two type patterns cover every permitted implementation of the sealed `Token` interface, satisfying exhaustiveness for non-null values.", },
      { text: "The program prints `NPE`.", correct: true, rationale: "Neither type pattern accepts null, so `width(null)` throws `NullPointerException`, which the surrounding catch converts to the shown output.", },
      { text: "`null` matches `End ignored` because `End` has no record components.", rationale: "A type pattern never treats null as an instance of its type; the number of record components is irrelevant.", },
      { text: "The program prints `MatchException`.", rationale: "A null selector without `case null` throws `NullPointerException`; `MatchException` addresses unexpected non-null values after separate compilation.", },
      { text: "The declaration `case End ignored` is an illegal zero-component record pattern.", rationale: "It is a legal type pattern binding an `End` reference, not the record deconstruction syntax `End()`.", },
    ],
    explanation: "Exhaustiveness and null handling are separate. Covering every permitted subtype satisfies compile-time exhaustiveness, while null still needs `case null` if it should be handled rather than rejected.",
    verification: runs(q05, "NPE"),
  }),
  defineQuestion({
    sequence: 6,
    topic: "fundamentals",
    slug: "enum-switch-separate-compilation-match-exception",
    difficulty: 5,
    tags: ["switch", "enums", "binary-compatibility", "match-exception"],
    prompt: "Version 1 of `Mode` and `Main` is compiled together. Later, `Mode.java` is recompiled after adding `EXECUTE`, and `Runner.java` is compiled against the new enum plus the old `Main.class`. What happens when `Runner` is run?",
    code: [
      { fileName: "Mode.java (version 1)", source: "enum Mode { READ, WRITE }" },
      { fileName: "Main.java (compiled against version 1)", source: `public class Main {
    static int code(Mode mode) {
        return switch (mode) {
            case READ -> 1;
            case WRITE -> 2;
        };
    }
}` },
      { fileName: "Mode.java (version 2)", source: "enum Mode { READ, WRITE, EXECUTE }" },
      { fileName: "Runner.java (compiled against version 2)", source: `public class Runner {
    public static void main(String[] args) {
        System.out.print(Main.code(Mode.EXECUTE));
    }
}` },
    ],
    options: [
      { text: "The old switch returns `0` for `EXECUTE`.", rationale: "A switch expression cannot silently synthesize a numeric result for an unmatched constant.", },
      { text: "The old switch selects `WRITE` because it was the last compiled case.", rationale: "Enum dispatch does not fall through to the last arrow case when no label matches.", },
      { text: "The JVM refuses to load `Main.class` with `IncompatibleClassChangeError` before `code` runs.", rationale: "Adding an enum constant is binary compatible; the failure is represented by the switch's synthetic exceptional path when that value is selected.", },
      { text: "Calling `code(EXECUTE)` throws `MatchException`.", correct: true, rationale: "Java 21 compilers synthesize an exceptional default for exhaustive enum switch expressions to protect against a hierarchy or enum changed by separate compilation.", },
      { text: "Recompiling only `Mode.java` fails because an enum used by another class is frozen.", rationale: "Java compilation does not track or prohibit this form of separate evolution.", },
    ],
    explanation: "The source switch was exhaustive when compiled, so no written `default` was required. Java 21 nevertheless emits a synthetic path that throws `MatchException` if binary evolution later presents an enum constant unknown at compile time.",
    referenceLinks: [
      {
        label: "JLS 13.4.26 — Evolution of Enum Classes",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-13.html#jls-13.4.26",
      },
      {
        label: "JLS 15.28.2 — Run-Time Evaluation of switch Expressions",
        url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.28.2",
      },
    ],
  }),
  defineQuestion({
    sequence: 7,
    topic: "fundamentals",
    slug: "pattern-variable-flow-scope-with-or",
    difficulty: 4,
    tags: ["pattern-matching", "flow-scoping", "boolean-operators", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q07, [3, 4]),
    options: [
      { text: "It compiles and returns `true` for every nonempty string.", rationale: "The `||` right operand can be evaluated specifically when the pattern was false, so `text` cannot be in scope there.", },
      { text: "It compiles but may throw `ClassCastException` for non-strings.", rationale: "No cast is generated before the language's scope rules are checked; the illegal references cause compilation to fail.", },
      { text: "Compilation fails because `text` is not in scope in the right operand of `||` or necessarily in the `if` body.", correct: true, rationale: "When the pattern is false, evaluation proceeds to the right operand; when the right operand makes the condition true, the body could also be reached without a successful match.", },
      { text: "Compilation fails only because pattern variables may not be used in a return expression.", rationale: "Pattern variables may be used in return expressions whenever flow analysis establishes their scope.", },
      { text: "Compilation succeeds if `||` is replaced by the non-short-circuit operator `|`.", rationale: "`|` evaluates both operands and still cannot establish that `text` exists for the right operand; it makes the problem stricter, not safer.", },
    ],
    explanation: "Flow scoping follows the paths on which a pattern definitely matched. With `&&`, the right operand runs only after a successful match. With `||`, it runs after a failed match, so the pattern variable is unavailable.",
    verification: compileError(q07),
  }),
  defineQuestion({
    sequence: 8,
    topic: "fundamentals",
    slug: "pattern-variable-scope-after-negated-return",
    difficulty: 4,
    tags: ["pattern-matching", "flow-scoping", "control-flow"],
    prompt: "What is printed?",
    code: java(q08, [3, 6, 10]),
    options: [
      { text: "`6:-1`", rationale: "`strip()` removes the two leading and one trailing spaces, leaving `cat` with length three, not six.", },
      { text: "`3:-1`", correct: true, rationale: "Returning on the failed pattern path means every path reaching the final return has matched a `String`; `text` remains in scope and `strip().length()` is three.", },
      { text: "Compilation fails because `text` leaves scope at the closing brace of the `if`.", rationale: "Flow scoping can extend beyond a negated test when the nonmatching branch cannot complete normally.", },
      { text: "A `ClassCastException` is thrown by `width(7)`.", rationale: "The failed pattern immediately returns `-1`; no cast-dependent use of `text` occurs on that path.", },
      { text: "`3:0`", rationale: "The method explicitly returns `-1`, not zero, for every value that is not a `String`.", },
    ],
    explanation: "Because the negated-pattern branch returns, flow analysis knows that reaching the next statement implies a successful `String` match. The pattern variable is therefore definitely matched and in scope.",
    verification: runs(q08, "3:-1"),
  }),
  defineQuestion({
    sequence: 9,
    topic: "fundamentals",
    slug: "blank-final-switch-fallthrough-assignment",
    difficulty: 5,
    tags: ["definite-assignment", "final", "switch", "fall-through"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q09, [6, 8]),
    options: [
      { text: "It compiles and `value(0)` returns `20` because execution falls through.", rationale: "The runtime path would assign 10 and then 20, but a blank `final` local cannot be assigned twice on that path, so compilation stops first.", },
      { text: "It compiles and `value(0)` returns `10` because arrow semantics apply automatically.", rationale: "Colon labels retain fall-through; they do not acquire arrow-case behavior.", },
      { text: "Compilation fails because `result` might be unassigned after the switch.", rationale: "Every switch entry path assigns `result`; the relevant problem is potential reassignment on the `case 0` fall-through path.", },
      { text: "Compilation fails because `result` might be assigned a second time after entering `case 0`.", correct: true, rationale: "A path exists from `case 0` to `case 1` with no break, making the second assignment illegal for a blank final variable.", },
      { text: "Compilation fails because a `final` local must be initialized in its declaration.", rationale: "Blank final locals are legal when definite-assignment analysis proves exactly one assignment before use.", },
    ],
    explanation: "Definite assignment for blank finals considers every reachable path. The colon-form switch falls through from `case 0` into `case 1`, creating a path with two writes to `result`.",
    verification: compileError(q09),
  }),
  defineQuestion({
    sequence: 10,
    topic: "fundamentals",
    slug: "lambda-capture-later-compound-assignment",
    difficulty: 4,
    tags: ["lambdas", "effectively-final", "capture", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q10, [4, 5]),
    options: [
      { text: "It prints `1` because lambdas capture the value present when they are created.", rationale: "Java lambdas may capture a local only if that local is final or effectively final; this code is rejected rather than snapshotting an assignable local.", },
      { text: "It prints `2` because lambdas capture local variables by reference.", rationale: "Captured locals are not mutable closure cells in Java, and the later compound assignment destroys effective finality.", },
      { text: "Compilation fails because `count += 1` means `count = (int)(count + 1)`, so `count` is not effectively final.", correct: true, rationale: "Any assignment after initialization, including a compound assignment or increment, prevents a captured local from being effectively final.", },
      { text: "Compilation fails because `Runnable` lambdas may not access primitive values.", rationale: "Primitive local variables can be captured normally when they are final or effectively final.", },
      { text: "It throws `ConcurrentModificationException` when `task.run()` executes.", rationale: "No collection or concurrent modification mechanism is involved; this is a compile-time capture rule.", },
    ],
    explanation: "Effective finality is evaluated across the entire method, not just up to the lambda expression. The later compound assignment is another write, so the lambda cannot capture `count`.",
    verification: compileError(q10),
  }),
  defineQuestion({
    sequence: 11,
    topic: "fundamentals",
    slug: "class-initialization-cycle-default-values",
    difficulty: 5,
    tags: ["class-initialization", "cycles", "static-fields", "default-values"],
    prompt: "What is printed?",
    code: java(q11, [2, 7, 13]),
    options: [
      { text: "`A=2;B=1;2,1`", rationale: "`A` cannot finish its initializer until `B` finishes, so `B`'s static block prints before `A`'s static block.", },
      { text: "`B=1;A=2;2,1`", correct: true, rationale: "While `A` is initializing, `B` reads `A.value` at its prepared default `0`, sets its own value to 1 and completes; `A` then becomes 2.", },
      { text: "`B=2;A=3;3,2`", rationale: "This assumes recursive initialization recomputes `A.value`; the same thread observes the in-progress class and reads the field's current default instead.", },
      { text: "A `StackOverflowError` is thrown.", rationale: "JVM class-initialization state detects that `A` is already being initialized by the current thread; it does not recursively invoke the initializer forever.", },
      { text: "An `ExceptionInInitializerError` is thrown because static cycles are prohibited.", rationale: "Circular static dependencies are legal. They are dangerous because reads can observe prepared default values, not because the JVM rejects them.", },
    ],
    explanation: "Class preparation gives static fields default values before initialization. `B` is triggered while `A.value` is still zero, so `B.value` becomes one. Once `B` completes, `A.value` becomes two.",
    verification: runs(q11, "B=1;A=2;2,1"),
  }),
  defineQuestion({
    sequence: 12,
    topic: "fundamentals",
    slug: "constant-variable-access-class-initialization",
    difficulty: 5,
    tags: ["constant-variables", "class-initialization", "boxing", "static-fields"],
    prompt: "Which two statements are true? Choose exactly two.",
    code: java(q12, [3, 4, 9, 10]),
    options: [
      { text: "Reading `Flags.SIZE` does not by itself initialize `Flags`.", correct: true, rationale: "`SIZE` is a primitive `static final` field initialized by a constant expression, so its value is a compile-time constant that can be inlined.", },
      { text: "Reading `Flags.BOXED` is an active use that initializes `Flags`.", correct: true, rationale: "A reference-typed `Integer` field is not a constant variable, even when it is `static final`, so its read triggers initialization.", },
      { text: "The static initializer runs before the value `3` is printed.", rationale: "The first expression uses only the inlined constant; initialization is postponed until the later `BOXED` field access.", },
      { text: "`BOXED` is a constant variable because autoboxing occurs at compile time.", rationale: "The JLS restricts constant variables to primitive and `String` types; an `Integer` field cannot qualify.", },
      { text: "The program prints `3 4` without executing the static block.", rationale: "The nonconstant `BOXED` read initializes its declaring class, causing the static block to print `init ` between the two values.", },
    ],
    explanation: "Only a `static final` primitive or `String` initialized by a constant expression is a constant variable. Access to `SIZE` is inlined; access to `BOXED` is an active use that triggers `Flags` initialization.",
    verification: runs(q12, "3 init 4"),
  }),
  defineQuestion({
    sequence: 13,
    topic: "fundamentals",
    slug: "overload-widening-before-boxing-and-varargs",
    difficulty: 4,
    tags: ["overloading", "method-invocation", "boxing", "varargs"],
    prompt: "What is printed?",
    code: java(q13, [2, 3, 4, 8]),
    options: [
      { text: "`L`", correct: true, rationale: "`int` widens to `long` in the strict invocation phase, which is considered before the boxing and variable-arity phases.", },
      { text: "`I`", rationale: "Although boxing to `Integer` is applicable, primitive widening is found in an earlier overload-resolution phase.", },
      { text: "`V`", rationale: "A fixed-arity interpretation of `int...` would require an `int[]`; packaging one `int` into the varargs array occurs only after fixed-arity candidates are considered.", },
      { text: "Compilation fails because `choose(long)` and `choose(Integer)` are equally specific.", rationale: "Applicability phases resolve the call before a cross-phase specificity comparison is needed.", },
      { text: "A `NullPointerException` is thrown while unboxing `value`.", rationale: "`value` is a primitive `int`, and the selected overload performs widening, not unboxing.", },
    ],
    explanation: "Overload resolution first searches strict fixed-arity invocation, including primitive widening. Only if it finds none does it consider loose invocation with boxing, then variable arity.",
    verification: runs(q13, "L"),
  }),
  defineQuestion({
    sequence: 14,
    topic: "fundamentals",
    slug: "overload-null-unrelated-most-specific-types",
    difficulty: 4,
    tags: ["overloading", "null", "most-specific", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q14, [2, 3, 7]),
    options: [
      { text: "It prints `S` because `String` is more specific than `Object`.", rationale: "`String` is more specific than `Object`, but it is not more specific than the also-applicable, unrelated `StringBuilder` overload.", },
      { text: "It prints `B` because the most recently declared applicable overload wins.", rationale: "Declaration order does not break overload ambiguity.", },
      { text: "It prints `O` because null has compile-time type `Object`.", rationale: "The null type can convert to every reference type, and overload resolution prefers more specific parameter types over `Object`.", },
      { text: "Compilation fails because neither `String` nor `StringBuilder` is more specific than the other.", correct: true, rationale: "Both are applicable to null and both beat `Object`, but the two final candidates are unrelated, leaving no uniquely most-specific method.", },
      { text: "It compiles and throws `NullPointerException` before entering an overload.", rationale: "Passing null does not dereference it; selection fails earlier at compile time because the invocation is ambiguous.", },
    ],
    explanation: "The null type converts to any reference type. The `Object` overload is less specific, but `String` and `StringBuilder` are unrelated, so neither wins and the invocation is ambiguous.",
    verification: compileError(q14),
  }),
  defineQuestion({
    sequence: 15,
    topic: "fundamentals",
    slug: "compound-assignment-narrowing-numeric-promotion",
    difficulty: 5,
    tags: ["numeric-promotion", "compound-assignment", "casting", "char"],
    prompt: "What is printed?",
    code: java(q15, [4, 5, 7, 8]),
    options: [
      { text: "`3:2:B`", correct: true, rationale: "`small += 1.9` includes an implicit narrowing cast to `short`, producing 2; `small + 1` is promoted to `int` 3, and `letter++` narrows back to `char` B.", },
      { text: "`3.9:2.9:B`", rationale: "Compound assignment does not change the declared type of `small`; it casts the computed double result back to `short`, discarding the fraction.", },
      { text: "`3:2:66`", rationale: "String concatenation invokes the character representation of `letter`; it prints `B`, not its numeric code point.", },
      { text: "Compilation fails at `small += 1.9` because a `double` cannot be assigned to `short`.", rationale: "Unlike simple assignment, compound assignment includes an implicit cast to the left operand's type.", },
      { text: "Compilation fails at `letter++` because increment promotes `char` to `int`.", rationale: "Increment performs numeric addition and an implicit narrowing conversion back to the variable type, so incrementing a `char` is legal.", },
    ],
    explanation: "Compound assignment and increment contain implicit narrowing conversions that ordinary `small = small + 1.9` would require explicitly. Binary numeric promotion still makes `small + 1` an `int`.",
    verification: runs(q15, "3:2:B"),
  }),
  defineQuestion({
    sequence: 16,
    topic: "fundamentals",
    slug: "nan-operators-wrapper-equality-and-ordering",
    difficulty: 5,
    tags: ["floating-point", "nan", "equality", "collections"],
    prompt: "What is printed?",
    code: java(q16, [3, 6, 7, 8, 9]),
    options: [
      { text: "`true:false:true:0`", rationale: "Primitive `==` is deliberately false for NaN, even when both operands are the same NaN value.", },
      { text: "`false:true:false:1`", rationale: "`Double.equals` and hashing define all NaN bit patterns as equal for collection behavior, and `Double.compare(NaN, NaN)` returns zero.", },
      { text: "`false:true:true:0`", correct: true, rationale: "IEEE comparisons make NaN unequal to itself, while `Double`'s object equality/hash contract treats NaN values as equal and its total ordering compares them as equal.", },
      { text: "`false:false:true:0`", rationale: "For primitive floating-point comparisons, if `==` is false between NaNs then `!=` is true.", },
      { text: "A `NumberFormatException` is thrown when `Double.NaN` enters the set.", rationale: "NaN is a valid `double` value and a valid boxed `Double` key; no parsing occurs.", },
    ],
    explanation: "Primitive IEEE operators and `Double`'s object contract intentionally differ. NaN is never `==` to a primitive value, including itself, but boxed NaNs compare equal for `equals`, hashing, and `Double.compare`.",
    verification: runs(q16, "false:true:true:0"),
  }),
  defineQuestion({
    sequence: 17,
    topic: "fundamentals",
    slug: "unicode-escape-terminates-line-comment",
    difficulty: 5,
    tags: ["unicode-escapes", "lexical-translation", "comments"],
    prompt: "The characters shown are saved exactly as `Main.java`. What is printed?",
    code: java(q17, [3, 4]),
    options: [
      { text: "`B`", rationale: "This assumes comments are recognized before Unicode escapes. Java translates eligible Unicode escapes before tokenizing comments.", },
      { text: "`AB`", correct: true, rationale: "The Unicode escape becomes a line terminator during the earliest translation step, ending the `//` comment before `System.out.print(\"A\")`.", },
      { text: "`A`", rationale: "After the escape ends the comment, both print statements remain executable; the ordinary next line still prints B.", },
      { text: "Compilation fails because Unicode escapes are forbidden in comments.", rationale: "Unicode escapes are processed even inside what visually appears to be a comment.", },
      { text: "Compilation fails because the translated line has no semicolon.", rationale: "The source following the translated newline is a complete `System.out.print(\"A\");` statement with its semicolon.", },
    ],
    explanation: "Unicode escape translation precedes line terminator recognition and comment tokenization. `\\u000d` becomes a newline, so the rest of the visually commented line becomes code and prints A before the next statement prints B.",
    verification: runs(q17, "AB"),
  }),
  defineQuestion({
    sequence: 18,
    topic: "fundamentals",
    slug: "text-block-incidental-indent-and-line-continuation",
    difficulty: 5,
    tags: ["text-blocks", "indentation", "escape-sequences", "strings"],
    prompt: "What is printed? The middle line of the text block begins with two more spaces than the other content lines.",
    code: java(q18, [3, 5, 8]),
    options: [
      { text: "`alpha|··beta|gamma|`", rationale: "The backslash at the end of the `beta` line suppresses that line terminator, so there is no separator before `gamma`.", },
      { text: "`alpha|··betagamma|`", correct: true, rationale: "Common incidental indentation is removed, the two extra spaces before `beta` remain, and the line-continuation escape joins `beta` directly to `gamma`.", },
      { text: "`········alpha|··········beta|········gamma|`", rationale: "Text blocks strip incidental indentation determined from the content and closing delimiter; the shared leading spaces do not become content.", },
      { text: "`alpha|betagamma|`", rationale: "Only common indentation is stripped. The two spaces unique to the `beta` line are significant and remain.", },
      { text: "Compilation fails because a backslash cannot continue a line inside a text block.", rationale: "The line-continuation escape is specifically supported in text blocks and suppresses insertion of that newline.", },
    ],
    explanation: "Text-block processing first removes incidental indentation, leaving two intentional spaces before `beta`. Escape processing then treats the terminal backslash as a line continuation, concatenating `beta` and `gamma`.",
    verification: runs(q18, "alpha|··betagamma|"),
  }),
  defineQuestion({
    sequence: 19,
    topic: "objectOriented",
    slug: "static-method-cannot-be-overridden-by-instance-method",
    difficulty: 4,
    tags: ["inheritance", "static-methods", "hiding", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q19, [2, 6]),
    options: [
      { text: "It compiles; `Child.reset()` hides `Parent.reset()`.", rationale: "Static hiding requires another static declaration. An instance method cannot hide a static method with an override-equivalent signature.", },
      { text: "It compiles; a `Child` reference invokes the instance method while a `Parent` reference invokes the static method.", rationale: "The language rejects the conflicting declarations before invocation rules or reference types can matter.", },
      { text: "Compilation fails because an instance method cannot override or hide an inherited static method with the same signature.", correct: true, rationale: "Static and instance methods cannot replace one another across an inheritance relationship; `Child.reset` conflicts with the inherited static declaration.", },
      { text: "Compilation fails only because `Child.reset()` has weaker access than `Parent.reset()`.", rationale: "Both methods have package access. Even making the child method public would leave the fundamental static-versus-instance conflict.", },
      { text: "It compiles but calling `new Child().reset()` throws `IncompatibleClassChangeError`.", rationale: "This source-level conflict is diagnosed by `javac`; it is not deferred to a JVM linkage error.", },
    ],
    explanation: "A static method may be hidden only by another static method, while an instance method may override only an instance method. Mixing the two with override-equivalent signatures in a subclass is a compile-time error.",
    verification: compileError(q19),
  }),
  defineQuestion({
    sequence: 20,
    topic: "objectOriented",
    slug: "constructor-dispatch-before-subclass-field-initialization",
    difficulty: 5,
    tags: ["initialization", "constructors", "dynamic-dispatch", "field-hiding"],
    prompt: "What is printed?",
    code: java(q20, [2, 4, 15, 17]),
    options: [
      { text: "`B;base=1;D;2;`", rationale: "The call from the base constructor is dynamically dispatched; it does not invoke `Base.show()` merely because that constructor contains the call.", },
      { text: "`B;0;D;2;`", correct: true, rationale: "Base field initialization prints B, then the base constructor dispatches to `Derived.show` before the derived field initializer runs, so it sees zero. Derived initialization then prints D and the derived constructor prints 2.", },
      { text: "`B;D;2;2;`", rationale: "Subclass instance fields are initialized only after the superclass constructor returns, not before the dynamically dispatched call from that constructor.", },
      { text: "`B;1;D;2;`", rationale: "`Derived.show()` accesses the hidden `Derived.value` field, whose current default is zero; it does not dynamically select `Base.value` with value one.", },
      { text: "A `NullPointerException` occurs in `Derived.show()`.", rationale: "The uninitialized field has primitive type `int`, so it holds the default value zero rather than null.", },
    ],
    explanation: "Object construction initializes superclass state and runs the superclass constructor before subclass field initializers. Instance calls still dispatch virtually during construction, exposing the subclass field's prepared default value zero.",
    verification: runs(q20, "B;0;D;2;"),
  }),
  defineQuestion({
    sequence: 21,
    topic: "objectOriented",
    slug: "anonymous-class-diamond-nonoverriding-method",
    difficulty: 5,
    tags: ["anonymous-classes", "diamond", "generics", "compilation"],
    prompt: "The shown source does not compile. Which two independent edits make it compile? Choose exactly two.",
    code: java(q21, [5, 7]),
    options: [
      { text: "Change `public void reset()` to `private void reset()`.", correct: true, rationale: "The diamond restriction applies to non-private methods newly declared by the anonymous class; a private helper is allowed.", },
      { text: "Replace `new Callable<>()` with `new Callable<String>()`.", correct: true, rationale: "Without diamond, the special prohibition on a new non-private anonymous-class method does not apply, so `reset` may remain public.", },
      { text: "Add `@Override` to `reset()`.", rationale: "`Callable` declares no `reset` method, so the annotation would introduce a second compile-time error instead of making the method an override.", },
      { text: "Change `call()` to return `Object`.", rationale: "`Callable<String>.call()` must return `String` or a subtype; `Object` would not be a covariant implementation.", },
      { text: "Remove the target type and write `var task = new Callable<>() { ... }`.", rationale: "With no target type, diamond infers `Callable<Object>`; `String call()` remains a valid covariant override, but the new public `reset` method still violates the anonymous-diamond rule.", },
    ],
    explanation: "When diamond is used for an anonymous class, every newly declared non-private method must override a supertype method. `reset` does not, so making it private works; spelling out `Callable<String>` also removes that diamond-specific restriction.",
    verification: compileError(q21),
  }),
  defineQuestion({
    sequence: 22,
    topic: "objectOriented",
    slug: "local-class-captures-non-effectively-final-local",
    difficulty: 4,
    tags: ["local-classes", "capture", "effectively-final", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q22, [3, 5, 7]),
    options: [
      { text: "It prints `6` because the local class captures the initial value two.", rationale: "Java does not snapshot an assignable local for a local class; capture requires the variable to remain final or effectively final throughout the method.", },
      { text: "It prints `9` because the local class observes the incremented value three.", rationale: "Captured method locals are not shared mutable cells. The source is rejected because `factor` is assigned again.", },
      { text: "Compilation fails because `factor` is captured but is not effectively final.", correct: true, rationale: "The postfix increment is another assignment, so `factor` fails the same capture rule that applies to lambdas and anonymous classes.", },
      { text: "Compilation fails because a local class may not declare instance methods.", rationale: "Local classes can declare ordinary instance methods; the illegal part is access to the modified enclosing local.", },
      { text: "It compiles but throws `IllegalAccessError` when `apply` reads `factor`.", rationale: "The compiler generates any needed synthetic capture state for legal captures; invalid captures are compile-time errors rather than runtime access failures.", },
    ],
    explanation: "A local class can capture variables from its enclosing method only when they are final or effectively final. `factor++` is a write after initialization, so the capture in `apply` makes the program fail compilation.",
    verification: compileError(q22),
  }),
  defineQuestion({
    sequence: 23,
    topic: "objectOriented",
    slug: "inner-class-instance-bound-to-enclosing-object",
    difficulty: 4,
    tags: ["inner-classes", "instantiation", "enclosing-instance", "qualified-new"],
    prompt: "What is printed?",
    code: java(q23, [11, 13, 14]),
    options: [
      { text: "`5:5`", rationale: "Each `Adder` retains the particular enclosing `Main` used to instantiate it; the second one is bound to base ten, not base three.", },
      { text: "`12:12`", rationale: "The first inner instance was created with `first.new Adder()` and therefore reads `first.base`, not the most recently declared outer variable.", },
      { text: "`5:12`", correct: true, rationale: "The first `Adder` is bound to `first` with base three and the expression-created second `Adder` is bound to `second` with base ten.", },
      { text: "Compilation fails because `Adder` must be instantiated as `new Main.Adder()`.", rationale: "A non-static inner class requires an enclosing object, expressed outside the outer class as `outerExpression.new Inner()`.", },
      { text: "Compilation fails because a private outer field is inaccessible to its inner class.", rationale: "A member inner class has access to private members of its enclosing class, and its synthetic enclosing reference identifies which instance to use.", },
    ],
    explanation: "Every non-static inner-class instance is associated with a specific enclosing instance. `first.new Adder()` and `second.new Adder()` therefore produce objects that read different `base` fields even though their inner-class type is the same.",
    verification: runs(q23, "5:12"),
  }),
  defineQuestion({
    sequence: 24,
    topic: "objectOriented",
    slug: "qualified-this-across-nested-inner-classes",
    difficulty: 5,
    tags: ["inner-classes", "qualified-this", "shadowing", "member-access"],
    prompt: "What is printed?",
    code: java(q24, [9, 10, 11]),
    options: [
      { text: "`1:1:1:1`", rationale: "Unqualified field lookup begins in the innermost class, and qualified `this` explicitly selects distinct enclosing objects rather than always selecting the outermost one.", },
      { text: "`3:3:2:1`", correct: true, rationale: "Both `value` and `this.value` select `Inner.value`; `Middle.this.value` selects two, and `Main.this.value` selects one.", },
      { text: "`3:2:2:1`", rationale: "Inside `Inner`, an unqualified `this` denotes the `Inner` object, so `this.value` is three, not the middle object's value.", },
      { text: "Compilation fails because only one level of `Outer.this` qualification is permitted.", rationale: "Any lexically enclosing class can qualify `this` from a nested inner class, including both `Middle.this` and `Main.this` here.", },
      { text: "Compilation fails because `Main.this` is unavailable inside a static `main` method.", rationale: "The qualified expression appears in the instance method `Inner.print`; the static method merely constructs the enclosing object graph.", },
    ],
    explanation: "Field names are resolved from the innermost lexical class outward. Qualified `this` bypasses shadowing by naming the desired enclosing class, so the four accesses resolve to Inner, Inner, Middle, and Main respectively.",
    verification: runs(q24, "3:3:2:1"),
  }),
  defineQuestion({
    sequence: 25,
    topic: "objectOriented",
    slug: "qualified-super-from-inner-class",
    difficulty: 5,
    tags: ["inner-classes", "qualified-super", "qualified-this", "dispatch"],
    prompt: "What is printed?",
    code: java(q25, [7, 10, 15]),
    options: [
      { text: "`BB`", rationale: "`Main.this.name()` is an ordinary virtual call on the enclosing `Main` object and therefore invokes the override returning C.", },
      { text: "`CC`", rationale: "The qualified-super invocation deliberately bypasses the override and invokes `Base.name()` for the first character.", },
      { text: "`BC`", correct: true, rationale: "`Main.super.name()` invokes the superclass implementation directly, while `Main.this.name()` invokes the overridden method on the enclosing instance.", },
      { text: "Compilation fails because `super` cannot be referenced from an inner class.", rationale: "A qualified superclass expression naming a lexically enclosing class is specifically permitted from this inner context.", },
      { text: "Compilation fails because `Main.this` and `Main.super` cannot occur in the same expression.", rationale: "They are independent qualified primary forms and can be concatenated normally.", },
    ],
    explanation: "Within `Inner`, `Main.super` denotes the superclass portion of the enclosing `Main` instance and suppresses virtual dispatch. `Main.this` denotes the enclosing object itself, so its ordinary `name()` call dispatches to the override.",
    verification: runs(q25, "BC"),
  }),
  defineQuestion({
    sequence: 26,
    topic: "objectOriented",
    slug: "record-compact-constructor-explicit-field-assignment",
    difficulty: 5,
    tags: ["records", "compact-constructors", "final-fields", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q26, [4, 6, 7, 9]),
    options: [
      { text: "It compiles and swaps the components when `low > high`.", rationale: "Reassigning compact-constructor parameters is legal, but the explicit assignment to the component field is not.", },
      { text: "Compilation fails at `low = high` because record constructor parameters are implicitly final.", rationale: "Compact-constructor parameters are not implicitly final and may be normalized before the compiler-generated field assignments.", },
      { text: "Compilation fails at `this.low = low` because a compact canonical constructor may not explicitly assign a component field.", correct: true, rationale: "The compiler inserts assignments from the possibly modified parameters to all component fields after the compact body; explicit field writes are forbidden there.", },
      { text: "Compilation fails because a record cannot declare any constructor body.", rationale: "Records may declare canonical constructors in compact or normal form, as well as noncanonical constructors that delegate appropriately.", },
      { text: "It compiles but `new Range(9, 2)` throws `IllegalAccessError` on the second assignment.", rationale: "The rule is enforced by the Java compiler, not deferred to JVM access control.", },
    ],
    explanation: "A compact record constructor is intended to validate or normalize its parameters. After its body completes, the compiler assigns those parameter values to the final component fields. Explicit assignment to `this.low` in the compact body is therefore illegal.",
    verification: compileError(q26),
  }),
  defineQuestion({
    sequence: 27,
    topic: "objectOriented",
    slug: "record-equality-with-array-component",
    difficulty: 5,
    tags: ["records", "equals", "arrays", "value-semantics"],
    prompt: "What is printed?",
    code: java(q27, [7, 8, 9, 10, 11]),
    options: [
      { text: "`true:true:true`", rationale: "A record's generated `equals` does not perform deep array comparison; array components retain ordinary reference-based `equals` behavior.", },
      { text: "`false:false:true`", rationale: "`first` and `third` contain the same array reference, so their generated component comparison succeeds.", },
      { text: "`false:true:true`", correct: true, rationale: "Distinct arrays with equal elements are not equal by `Object.equals`; sharing the same array reference is equal, while `Arrays.equals` explicitly compares elements.", },
      { text: "`false:true:false`", rationale: "`Arrays.equals` performs an element-by-element primitive array comparison and therefore finds the two `{1, 2}` arrays equal.", },
      { text: "Compilation fails because arrays are mutable and cannot be record components.", rationale: "Records may contain mutable reference components; record declarations provide shallow finality of the component reference, not deep immutability.", },
    ],
    explanation: "Generated record equality applies the component type's equality rule. For an array reference, ordinary `equals` is identity-based, so equal contents alone are insufficient. `Arrays.equals` must be called explicitly for element equality.",
    verification: runs(q27, "false:true:true"),
  }),
  defineQuestion({
    sequence: 28,
    topic: "objectOriented",
    slug: "broken-equals-hashcode-contract",
    difficulty: 5,
    tags: ["equals", "hashcode", "contracts"],
    prompt: "Which two statements are true? Choose exactly two.",
    code: java(q28, [6, 10, 16, 17, 18]),
    options: [
      { text: "The program prints `true:false`.", correct: true, rationale: "Both IDs have remainder one modulo ten, so `equals` returns true, while the two `hashCode` calls return the distinct values 1 and 11.", },
      { text: "`Key` violates the requirement that equal objects have equal hash codes.", correct: true, rationale: "For this pair, `equals` is true but the hashes differ. That contradicts the mandatory implication in the `equals`/`hashCode` contract.", },
      { text: "The program prints `false:false` because different IDs cannot be equal.", rationale: "The implementation deliberately compares only `id % 10`; it does not require the full integer IDs to match.", },
      { text: "The implementation is valid because both methods are computed from the same `id` field.", rationale: "Using the same source field is insufficient. Every pair accepted by `equals` must produce the same hash, which this pair does not.", },
      { text: "Changing `hashCode()` to return `id % 10` would introduce the contract violation.", rationale: "That change would repair this violation: equal keys would share a hash. Unequal keys are permitted to collide, so the reverse implication is not required.", },
    ],
    explanation: "`equals` groups IDs by their final decimal digit, while `hashCode` returns the full ID. Consequently, 1 and 11 are equal but have different hashes. Equal objects must have equal hashes; unequal objects need not have distinct hashes.",
    verification: runs(q28, "true:false"),
  }),
  defineQuestion({
    sequence: 29,
    topic: "objectOriented",
    slug: "comparable-inconsistent-with-record-equality",
    difficulty: 5,
    tags: ["comparable", "records", "treeset", "hashset"],
    prompt: "What is printed?",
    code: java(q29, [5, 7, 15, 16, 17, 18]),
    options: [
      { text: "`1:1`", rationale: "The generated record `equals` includes both `id` and `name`, so the two students are distinct to `HashSet` even though their comparison returns zero.", },
      { text: "`1:2`", correct: true, rationale: "`TreeSet` uses `compareTo == 0` to identify an existing element, while `HashSet` uses record equality and hashing, which include the different IDs.", },
      { text: "`2:1`", rationale: "This reverses the collection contracts: sorted sets use comparison equivalence, while hashed sets use `equals` and `hashCode`.", },
      { text: "`2:2`", rationale: "Although record equality distinguishes the students, the natural ordering compares only the identical names and collapses them in `TreeSet`.", },
      { text: "The second `TreeSet.add` throws `IllegalArgumentException` because `compareTo` is inconsistent with `equals`.", rationale: "Consistency is strongly recommended but not automatically enforced; the set simply treats comparison-zero values as duplicates.", },
    ],
    explanation: "A sorted set defines uniqueness by its comparator or natural ordering, not by `equals`. Since `compareTo` ignores `id`, the students compare as zero in `TreeSet`; generated record equality still distinguishes them in `HashSet`.",
    verification: runs(q29, "1:2"),
  }),
  defineQuestion({
    sequence: 30,
    topic: "objectOriented",
    slug: "comparator-reversed-before-then-comparing",
    difficulty: 5,
    tags: ["comparator", "method-references", "sorting", "composition"],
    prompt: "What is printed?",
    code: java(q30, [13, 14, 15, 16]),
    options: [
      { text: "`ABZ`", correct: true, rationale: "`reversed()` applies only to the score comparator built so far, sorting scores descending. `thenComparing` subsequently orders tied score-two items by name ascending.", },
      { text: "`BAZ`", rationale: "The primary score order is descending, but tied names use the ordinary ascending natural order, placing A before B.", },
      { text: "`ZAB`", rationale: "That would use ascending score order; the call to `reversed()` changes the primary score comparator to descending.", },
      { text: "`ZBA`", rationale: "That resembles reversing the fully composed comparator, but `reversed()` is invoked before `thenComparing`, so it does not reverse the later name tie-breaker.", },
      { text: "Compilation fails because `Item::score` is an unbound instance method reference.", rationale: "`comparingInt` expects a function from `Item` to `int`; the unbound accessor reference has exactly that shape.", },
    ],
    explanation: "Comparator composition is evaluated left to right. Calling `reversed()` immediately reverses only the score comparator. The later `thenComparing(Item::name)` remains ascending, producing A then B among the highest scores, followed by Z.",
    verification: runs(q30, "ABZ"),
  }),
  defineQuestion({
    sequence: 31,
    topic: "objectOriented",
    slug: "sealed-class-direct-subclass-permits-rule",
    difficulty: 5,
    tags: ["sealed-types", "permits", "inheritance", "compilation"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q31, [1, 2, 3]),
    options: [
      { text: "It compiles because `Branch` is `non-sealed`, allowing every later subclass of `Root`.", rationale: "`non-sealed` opens subclasses of `Branch`; it does not authorize unrelated classes to extend `Root` directly.", },
      { text: "Compilation fails because `Leaf` directly extends `Root` but is not named in `Root`'s permits clause.", correct: true, rationale: "Every direct subclass of a sealed class must be permitted. `Leaf` could instead extend `Branch`, whose non-sealed status allows arbitrary descendants.", },
      { text: "Compilation fails because a permitted subclass may not be `non-sealed`.", rationale: "Every permitted direct subclass must be declared `final`, `sealed`, or `non-sealed`; `Branch` satisfies that requirement.", },
      { text: "Compilation fails because a sealed class must itself be abstract.", rationale: "A sealed class may be abstract or concrete; sealing restricts direct inheritance and does not require abstractness.", },
      { text: "It compiles, but loading `Leaf` throws `IncompatibleClassChangeError`.", rationale: "The Java compiler enforces the permits relationship from the available source and diagnoses the violation immediately.", },
    ],
    explanation: "A permits clause controls only direct subclasses. `Root` permits exactly `Branch`, so `Leaf extends Root` is illegal. Since `Branch` is non-sealed, changing the declaration to `Leaf extends Branch` would be allowed.",
    verification: compileError(q31),
  }),
  defineQuestion({
    sequence: 32,
    topic: "objectOriented",
    slug: "private-interface-method-not-overridden",
    difficulty: 5,
    tags: ["interfaces", "private-methods", "override", "annotations"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q32, [2, 6, 7]),
    options: [
      { text: "It compiles because a public method may override a private method with wider access.", rationale: "Private interface methods are not inherited by implementing classes, so there is no member available to override regardless of access widening.", },
      { text: "Compilation fails because `@Override` is incorrect: `Main.reset()` is unrelated to the private interface method.", correct: true, rationale: "The private method is usable only within `Resettable`; removing `@Override` would leave a valid, independent public method in `Main`.", },
      { text: "Compilation fails because interfaces cannot declare private concrete methods.", rationale: "Modern Java interfaces may declare private instance and static methods with bodies for sharing implementation among their other methods.", },
      { text: "Compilation fails because implementing classes must implement every private interface method.", rationale: "Private interface methods are implementation details, not inherited abstract obligations.", },
      { text: "It compiles but invoking `reset()` dispatches to the interface implementation.", rationale: "The private method is neither inherited nor a virtual dispatch target from implementing-class code.", },
    ],
    explanation: "`@Override` is checked against inherited supertype methods. A private interface method is not inherited and cannot be overridden, so `Main.reset` is merely a new method and the annotation causes compilation to fail.",
    verification: compileError(q32),
  }),
  defineQuestion({
    sequence: 33,
    topic: "objectOriented",
    slug: "safevarargs-invalid-overridable-instance-method",
    difficulty: 5,
    tags: ["safevarargs", "annotations", "varargs", "heap-pollution"],
    prompt: "What is the result of compiling `Main.java`?",
    code: java(q33, [4, 5]),
    options: [
      { text: "It compiles without warnings because `@SafeVarargs` suppresses every generic-array warning.", rationale: "The annotation is not legal on an overridable instance method, and even on a valid declaration it is a programmer assertion rather than proof of safety.", },
      { text: "It compiles with a warning because `@SafeVarargs` may annotate any varargs method.", rationale: "The invalid annotation target is a compile-time error, not merely an unchecked warning.", },
      { text: "Compilation fails because `merge` is an overridable instance method.", correct: true, rationale: "`@SafeVarargs` is permitted on static, final, or private methods and constructors, where an override cannot violate the safety promise; this method is none of those.", },
      { text: "Compilation fails because a varargs element type must be reifiable.", rationale: "Non-reifiable varargs such as `List<String>...` are allowed with an unchecked warning; that is the situation `@SafeVarargs` is designed to address when its usage is legal.", },
      { text: "It compiles only if `groups` is declared `final`.", rationale: "Making the parameter reference final does not prevent an overriding method or heap pollution; the method itself must be non-overridable through an allowed modifier or context.", },
    ],
    explanation: "`@SafeVarargs` promises that the body does not perform unsafe operations on its non-reifiable varargs parameter. Java permits that promise only where the method cannot be overridden: constructors and static, final, or private methods.",
    verification: compileError(q33),
  }),
  defineQuestion({
    sequence: 34,
    topic: "objectOriented",
    slug: "override-covariant-return-narrower-throws-wider-access",
    difficulty: 5,
    tags: ["override", "covariant-return", "checked-exceptions", "access"],
    prompt: "Which three statements about `Main.read()` are true? Choose exactly three.",
    code: java(q34, [5, 10, 13, 14]),
    options: [
      { text: "Its `Integer` return type is a legal covariant refinement of `Number`.", correct: true, rationale: "For reference returns, an overriding method may return a subtype of the inherited method's return type.", },
      { text: "Its `FileNotFoundException` declaration legally narrows the inherited `IOException` declaration.", correct: true, rationale: "An override may declare a checked exception subtype of one declared by the inherited method.", },
      { text: "Its `public` access legally widens the inherited `protected` access.", correct: true, rationale: "An overriding method may increase visibility, although it may not make the method less accessible.", },
      { text: "The call through the `Parent` variable invokes `Parent.read()` because return types participate in dispatch.", rationale: "Runtime dispatch selects by receiver class and override signature; the reference type and covariant return do not force the parent body.", },
      { text: "Removing `throws FileNotFoundException` would make the override invalid.", rationale: "An override may declare fewer checked exceptions, including none, so removing that clause remains legal.", },
    ],
    explanation: "This override changes three dimensions legally: a covariant return type, a narrower checked exception, and wider access. Dynamic dispatch through the `Parent` reference invokes `Main.read`, whose returned `Integer` is printed as 2.",
    verification: runs(q34, "2"),
  }),
  defineQuestion({
    sequence: 35,
    topic: "objectOriented",
    slug: "inherited-annotation-class-versus-interface",
    difficulty: 5,
    tags: ["annotations", "inherited", "reflection", "interfaces"],
    prompt: "Which two statements are true? Choose exactly two.",
    code: java(q35, [5, 9, 10, 11, 12, 16, 17]),
    options: [
      { text: "`FromClass.class.isAnnotationPresent(Marker.class)` evaluates to `true`.", correct: true, rationale: "Runtime lookup follows the superclass chain for annotation types marked `@Inherited`, so it finds `Base`'s marker.", },
      { text: "`FromInterface.class.isAnnotationPresent(Marker.class)` evaluates to `false`.", correct: true, rationale: "`@Inherited` does not propagate annotations through implemented interfaces, even when the annotation has runtime retention.", },
      { text: "Removing `@Inherited` would leave the `FromClass` result unchanged.", rationale: "Without the meta-annotation, class-level reflective lookup would not inherit `Base`'s marker and would return false.", },
      { text: "If `Tagged` became a class and `FromInterface` changed to `extends Tagged`, the `FromInterface` result would still be false.", rationale: "With both edits, `Tagged` would be a marked superclass, so the `@Inherited` superclass lookup would make the result true.", },
      { text: "The source fails because `@Inherited` cannot be combined with runtime retention.", rationale: "The two meta-annotations are valid together and serve complementary purposes for reflective inheritance.", },
    ],
    explanation: "`@Inherited` affects reflective lookup through a class's superclass chain only. It does not cause annotations on interfaces to appear on implementing classes, so the subclass reports true and the interface implementor reports false.",
    verification: runs(q35, "true:false"),
  }),
];
