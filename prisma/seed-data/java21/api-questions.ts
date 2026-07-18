import { defineQuestion } from "./builders.ts";
import type { JavaVerification, SeedQuestion } from "./types.ts";

function runs(
  source: string,
  expectedOutput: string,
  mainClass = "Main",
  fileName = `${mainClass}.java`,
): JavaVerification {
  return {
    outcome: "RUNS",
    mainClass,
    expectedOutput,
    files: { [fileName]: source },
  };
}

const suppressionOrderSource = String.raw`class Main {
  static final class Door implements AutoCloseable {
    private final String name;
    Door(String name) { this.name = name; }
    @Override public void close() throws Exception {
      System.out.println("close-" + name);
      throw new Exception("close-" + name);
    }
  }

  public static void main(String[] args) {
    try (var a = new Door("A"); var b = new Door("B")) {
      System.out.println("body");
      throw new Exception("body");
    } catch (Exception e) {
      System.out.println("primary=" + e.getMessage());
      System.out.println("suppressed=" +
          java.util.Arrays.stream(e.getSuppressed())
              .map(Throwable::getMessage)
              .collect(java.util.stream.Collectors.joining(",")));
    }
  }
}`;

const initializerFailureSource = String.raw`class Main {
  static final class Resource implements AutoCloseable {
    private final String name;
    Resource(String name, boolean fail) {
      this.name = name;
      System.out.println("new-" + name);
      if (fail) throw new IllegalStateException("new-" + name);
    }
    @Override public void close() {
      System.out.println("close-" + name);
      throw new IllegalStateException("close-" + name);
    }
  }

  public static void main(String[] args) {
    try (var first = new Resource("first", false);
         var second = new Resource("second", true)) {
      System.out.println("body");
    } catch (Exception e) {
      System.out.println("primary=" + e.getMessage());
      System.out.println("suppressed=" + e.getSuppressed()[0].getMessage());
    }
  }
}`;

const returnVsCloseSource = String.raw`class Main {
  static final class Resource implements AutoCloseable {
    @Override public void close() throws Exception {
      System.out.println("close");
      throw new Exception("closing");
    }
  }

  static int value() throws Exception {
    try (var ignored = new Resource()) {
      return 7;
    }
  }

  public static void main(String[] args) {
    try {
      System.out.println(value());
    } catch (Exception e) {
      System.out.println("caught=" + e.getMessage());
    }
  }
}`;

const finallyReplacementSource = String.raw`class Main {
  static final class Resource implements AutoCloseable {
    @Override public void close() {
      throw new IllegalStateException("close");
    }
  }

  static void test() {
    try (var ignored = new Resource()) {
      throw new IllegalArgumentException("body");
    } finally {
      throw new UnsupportedOperationException("finally");
    }
  }

  public static void main(String[] args) {
    try {
      test();
    } catch (Exception e) {
      System.out.println(e.getMessage());
      System.out.println(e.getSuppressed().length);
    }
  }
}`;

const hierarchyCallbacksSource = String.raw`import java.io.*;

class Main {
  static class Parent implements Serializable {
    private int p = 1;
    private void readObject(ObjectInputStream in)
        throws IOException, ClassNotFoundException {
      in.defaultReadObject();
      System.out.print("P" + p);
    }
  }

  static final class Child extends Parent {
    private int c = 2;
    private void readObject(ObjectInputStream in)
        throws IOException, ClassNotFoundException {
      in.defaultReadObject();
      System.out.print("C" + c);
    }
  }

  public static void main(String[] args) throws Exception {
    var bytes = new ByteArrayOutputStream();
    try (var out = new ObjectOutputStream(bytes)) {
      out.writeObject(new Child());
    }
    try (var in = new ObjectInputStream(
        new ByteArrayInputStream(bytes.toByteArray()))) {
      in.readObject();
    }
    System.out.println();
  }
}`;

const replacementCallbacksSource = String.raw`import java.io.*;

class Main {
  static final class Token implements Serializable {
    private Object writeReplace() {
      System.out.println("writeReplace");
      return new Proxy("java21");
    }
  }

  static final class Proxy implements Serializable {
    private final String value;
    Proxy(String value) { this.value = value; }
    private Object readResolve() {
      System.out.println("readResolve");
      return value.toUpperCase();
    }
  }

  public static void main(String[] args) throws Exception {
    var bytes = new ByteArrayOutputStream();
    try (var out = new ObjectOutputStream(bytes)) {
      out.writeObject(new Token());
    }
    try (var in = new ObjectInputStream(
        new ByteArrayInputStream(bytes.toByteArray()))) {
      Object result = in.readObject();
      System.out.println(result.getClass().getSimpleName() + ":" + result);
    }
  }
}`;

const recursiveComputeSource = String.raw`import java.util.concurrent.*;

class Main {
  public static void main(String[] args) {
    var map = new ConcurrentHashMap<String, Integer>();
    try {
      map.computeIfAbsent("x",
          key -> map.computeIfAbsent(key, ignored -> 1));
    } catch (RuntimeException e) {
      System.out.println(e.getClass().getSimpleName());
    }
    System.out.println(map.containsKey("x"));
  }
}`;

const computeSequenceSource = String.raw`import java.util.concurrent.*;

class Main {
  public static void main(String[] args) {
    var map = new ConcurrentHashMap<String, Integer>();
    map.put("a", 1);
    Integer removed = map.computeIfPresent("a", (key, value) -> null);
    Integer installed = map.computeIfAbsent("a", key -> 2);
    Integer merged = map.merge("a", 3, Integer::sum);
    Integer absent = map.compute("b",
        (key, value) -> value == null ? 4 : value + 1);
    System.out.println(removed + ":" + installed + ":" + merged + ":" + absent);
    System.out.println(map.get("a") + ":" + map.get("b"));
  }
}`;

const concurrentNullsSource = String.raw`import java.util.concurrent.*;

class Main {
  static void attempt(Runnable action) {
    try {
      action.run();
      System.out.println("ok");
    } catch (RuntimeException e) {
      System.out.println(e.getClass().getSimpleName());
    }
  }

  public static void main(String[] args) {
    var map = new ConcurrentHashMap<String, Integer>();
    attempt(() -> map.putIfAbsent("a", null));
    attempt(() -> map.computeIfAbsent("b", key -> null));
    attempt(() -> map.merge("c", null, Integer::sum));
    System.out.println(map.size());
  }
}`;

const conditionHoldCountSource = String.raw`import java.util.concurrent.*;
import java.util.concurrent.locks.*;

class Main {
  public static void main(String[] args) throws Exception {
    var lock = new ReentrantLock();
    var condition = lock.newCondition();
    var waiting = new CountDownLatch(1);

    Thread signaler = Thread.ofPlatform().start(() -> {
      try {
        waiting.await();
        lock.lock();
        try { condition.signal(); }
        finally { lock.unlock(); }
      } catch (InterruptedException e) {
        throw new RuntimeException(e);
      }
    });

    lock.lock();
    lock.lock();
    try {
      waiting.countDown();
      condition.await();
      System.out.println(lock.getHoldCount());
      lock.unlock();
      System.out.println(lock.isHeldByCurrentThread());
    } finally {
      lock.unlock();
    }
    signaler.join();
  }
}`;

const virtualExecutorCloseSource = String.raw`import java.util.concurrent.*;

class Main {
  public static void main(String[] args) throws Exception {
    var executor = Executors.newVirtualThreadPerTaskExecutor();
    Future<Integer> result = executor.submit(() -> {
      Thread.sleep(40);
      return 21;
    });
    executor.close();
    System.out.println(result.isDone() + ":" + result.get());
    try {
      executor.submit(() -> 22);
    } catch (RejectedExecutionException e) {
      System.out.println("rejected");
    }
  }
}`;

const invokeAllOrderingSource = String.raw`import java.util.List;
import java.util.concurrent.*;

class Main {
  public static void main(String[] args) throws Exception {
    try (var executor = Executors.newFixedThreadPool(3)) {
      var tasks = List.<Callable<String>>of(
          () -> { Thread.sleep(60); return "A"; },
          () -> { Thread.sleep(10); return "B"; },
          () -> { Thread.sleep(30); return "C"; });
      var futures = executor.invokeAll(tasks);
      for (var future : futures) System.out.print(future.get());
      System.out.println();
    }
  }
}`;

const symbolicLinkIdentitySource = String.raw`import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;

class Main {
  public static void main(String[] args) throws Exception {
    Path root = Files.createTempDirectory("exam");
    Path target = Files.writeString(root.resolve("target.txt"), "data");
    Path link = Files.createSymbolicLink(
        root.resolve("link.txt"), target.getFileName());
    try {
      System.out.println(Files.isSameFile(link, target));
      var attributes = Files.readAttributes(
          link, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS);
      System.out.println(attributes.isSymbolicLink());
      System.out.println(link.toRealPath().equals(target.toRealPath()));
      System.out.println(link.toRealPath(LinkOption.NOFOLLOW_LINKS)
          .equals(link.toAbsolutePath().normalize()));
    } finally {
      Files.deleteIfExists(link);
      Files.deleteIfExists(target);
      Files.deleteIfExists(root);
    }
  }
}`;

const walkSymbolicCycleSource = String.raw`import java.io.UncheckedIOException;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.Comparator;

class Main {
  public static void main(String[] args) throws Exception {
    Path root = Files.createTempDirectory("exam");
    Path directory = Files.createDirectory(root.resolve("d"));
    Files.writeString(directory.resolve("a.txt"), "a");
    Files.createSymbolicLink(directory.resolve("back"), root);
    try {
      try (var paths = Files.walk(root)) {
        long files = paths.filter(path -> Files.isRegularFile(
            path, LinkOption.NOFOLLOW_LINKS)).count();
        System.out.println(files);
      }
      try (var paths = Files.walk(root, FileVisitOption.FOLLOW_LINKS)) {
        paths.count();
      } catch (UncheckedIOException e) {
        System.out.println(e.getCause().getClass().getSimpleName());
      }
    } finally {
      try (var paths = Files.walk(root)) {
        for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
          Files.deleteIfExists(path);
        }
      }
    }
  }
}`;

const fileVisitorSkipSource = String.raw`import java.io.IOException;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;

class Main {
  public static void main(String[] args) throws Exception {
    Path root = Files.createTempDirectory("exam");
    Path skipped = Files.createDirectory(root.resolve("skip"));
    Files.writeString(skipped.resolve("hidden.txt"), "x");
    try {
      Files.walkFileTree(root, new SimpleFileVisitor<>() {
        @Override public FileVisitResult preVisitDirectory(
            Path dir, BasicFileAttributes attrs) {
          if (dir.equals(root)) {
            System.out.print("R");
            return FileVisitResult.CONTINUE;
          }
          System.out.print("S");
          return FileVisitResult.SKIP_SUBTREE;
        }

        @Override public FileVisitResult visitFile(
            Path file, BasicFileAttributes attrs) {
          System.out.print("F");
          return FileVisitResult.CONTINUE;
        }

        @Override public FileVisitResult postVisitDirectory(
            Path dir, IOException error) {
          System.out.print("P");
          return FileVisitResult.CONTINUE;
        }
      });
      System.out.println();
    } finally {
      Files.deleteIfExists(skipped.resolve("hidden.txt"));
      Files.deleteIfExists(skipped);
      Files.deleteIfExists(root);
    }
  }
}`;

const serializationSuperclassSource = String.raw`import java.io.*;

class Main {
  static class Base {
    static boolean trace;
    int base;
    Base() {
      base = 7;
      if (trace) System.out.print("Base");
    }
  }

  static final class Child extends Base implements Serializable {
    int child;
    Child() {
      base = 3;
      child = 4;
    }
  }

  public static void main(String[] args) throws Exception {
    var bytes = new ByteArrayOutputStream();
    try (var out = new ObjectOutputStream(bytes)) {
      out.writeObject(new Child());
    }
    Base.trace = true;
    try (var in = new ObjectInputStream(
        new ByteArrayInputStream(bytes.toByteArray()))) {
      Child copy = (Child) in.readObject();
      System.out.println(":" + copy.base + ":" + copy.child);
    }
  }
}`;

const customSerializationSource = String.raw`import java.io.*;

class Main {
  static final class Box implements Serializable {
    static int shared = 1;
    transient int cached = 2;
    int value = 3;

    private void writeObject(ObjectOutputStream out) throws IOException {
      out.defaultWriteObject();
      out.writeInt(cached + 10);
    }

    private void readObject(ObjectInputStream in)
        throws IOException, ClassNotFoundException {
      in.defaultReadObject();
      cached = in.readInt();
    }
  }

  public static void main(String[] args) throws Exception {
    var bytes = new ByteArrayOutputStream();
    try (var out = new ObjectOutputStream(bytes)) {
      out.writeObject(new Box());
    }
    Box.shared = 9;
    try (var in = new ObjectInputStream(
        new ByteArrayInputStream(bytes.toByteArray()))) {
      Box copy = (Box) in.readObject();
      System.out.println(copy.shared + ":" + copy.cached + ":" + copy.value);
    }
  }
}`;

const resolverStylesSource = String.raw`import java.time.*;
import java.time.format.*;

class Main {
  static void parse(ResolverStyle style) {
    try {
      var formatter = DateTimeFormatter.ofPattern("uuuu-MM-dd")
          .withResolverStyle(style);
      System.out.println(style + ":" + LocalDate.parse("2024-02-30", formatter));
    } catch (DateTimeParseException e) {
      System.out.println(style + ":ERROR");
    }
  }

  public static void main(String[] args) {
    parse(ResolverStyle.STRICT);
    parse(ResolverStyle.SMART);
    parse(ResolverStyle.LENIENT);
  }
}`;

const yearPatternSource = String.raw`import java.time.*;
import java.time.format.*;

class Main {
  static void parse(String pattern, ResolverStyle style) {
    try {
      var formatter = DateTimeFormatter.ofPattern(pattern)
          .withResolverStyle(style);
      System.out.println(pattern + ":" + style + ":" +
          LocalDate.parse("2024-02-29", formatter));
    } catch (DateTimeParseException e) {
      System.out.println(pattern + ":" + style + ":ERROR");
    }
  }

  public static void main(String[] args) {
    parse("yyyy-MM-dd", ResolverStyle.STRICT);
    parse("uuuu-MM-dd", ResolverStyle.STRICT);
    parse("yyyy-MM-dd", ResolverStyle.SMART);
  }
}`;

const dstGapSource = String.raw`import java.time.*;

class Main {
  public static void main(String[] args) {
    ZoneId berlin = ZoneId.of("Europe/Berlin");
    var gap = LocalDateTime.of(2024, 3, 31, 2, 30).atZone(berlin);
    System.out.println(gap.toLocalDateTime() + ":" + gap.getOffset());

    var start = ZonedDateTime.of(2024, 3, 30, 12, 0, 0, 0, berlin);
    System.out.println(start.plus(Duration.ofHours(24)).toLocalTime());
    System.out.println(start.plus(Period.ofDays(1)).toLocalTime());
  }
}`;

const dstOverlapSource = String.raw`import java.time.*;

class Main {
  public static void main(String[] args) {
    ZoneId zone = ZoneId.of("America/New_York");
    var earlier = LocalDateTime.of(2024, 11, 3, 1, 30).atZone(zone);
    var later = earlier.withLaterOffsetAtOverlap();
    System.out.println(earlier.getOffset());
    System.out.println(later.getOffset());
    System.out.println(Duration.between(earlier, later).toHours());
  }
}`;

const localeCategorySource = String.raw`import java.text.NumberFormat;
import java.util.Locale;

class Main {
  public static void main(String[] args) {
    Locale.setDefault(Locale.US);
    Locale.setDefault(Locale.Category.FORMAT, Locale.GERMANY);
    Locale.setDefault(Locale.Category.DISPLAY, Locale.JAPAN);
    System.out.println(Locale.getDefault());
    System.out.println(Locale.getDefault(Locale.Category.FORMAT));
    System.out.println(Locale.getDefault(Locale.Category.DISPLAY));
    System.out.println(NumberFormat.getInstance().format(1234.5));
  }
}`;

const resourceBundleMainSource = String.raw`import java.util.Locale;
import java.util.ResourceBundle;

class Main {
  public static void main(String[] args) {
    Locale.setDefault(Locale.US);
    ResourceBundle bundle = ResourceBundle.getBundle(
        "Messages", Locale.CANADA_FRENCH);
    System.out.println(bundle.getLocale());
    System.out.println(bundle.getString("greeting"));
    System.out.println(bundle.getString("currency"));
  }
}`;

const resourceBundleRootSource = String.raw`import java.util.ListResourceBundle;

public class Messages extends ListResourceBundle {
  @Override protected Object[][] getContents() {
    return new Object[][] {
      { "greeting", "hello" },
      { "currency", "generic" }
    };
  }
}`;

const resourceBundleFrenchSource = String.raw`import java.util.ListResourceBundle;

public class Messages_fr extends ListResourceBundle {
  @Override protected Object[][] getContents() {
    return new Object[][] { { "greeting", "bonjour" } };
  }
}`;

export const apiQuestions: SeedQuestion[] = [
  defineQuestion({
    sequence: 76,
    topic: "exceptions",
    slug: "try-with-resources-primary-and-suppressed-order",
    difficulty: 5,
    tags: ["try-with-resources", "suppressed-exceptions", "resource-order"],
    prompt: "What is the exact output?",
    code: { source: suppressionOrderSource, fileName: "Main.java" },
    options: [
      {
        text: "`body`, `close-B`, `close-A`, `primary=body`, then `suppressed=close-B,close-A`",
        correct: true,
        rationale: "The body exception remains primary. Resources close in reverse declaration order, and each close failure is appended to that primary exception in the order encountered.",
      },
      {
        text: "`body`, `close-A`, `close-B`, `primary=body`, then `suppressed=close-A,close-B`",
        rationale: "This treats closing as declaration-order traversal; try-with-resources closes the most recently initialized resource first.",
      },
      {
        text: "`body`, `close-B`, `close-A`, `primary=close-A`, then `suppressed=body,close-B`",
        rationale: "Close failures do not replace an exception already thrown by the try body; they are suppressed by it.",
      },
      {
        text: "`body`, `close-B`, `primary=close-B`, then `suppressed=body`; `close-A` is never attempted",
        rationale: "Every initialized resource is given a close attempt even after another close method throws.",
      },
      {
        text: "The code fails to compile because two `close()` methods declare checked exceptions",
        rationale: "The generated close calls are covered by the surrounding `catch (Exception e)`, so their checked exceptions are handled.",
      },
    ],
    explanation: "A try-with-resources statement preserves the throwable from the body as the primary throwable. It then closes `b` and `a`; both close failures become suppressed exceptions on the body throwable.",
    verification: runs(
      suppressionOrderSource,
      "body\nclose-B\nclose-A\nprimary=body\nsuppressed=close-B,close-A\n",
    ),
  }),
  defineQuestion({
    sequence: 77,
    topic: "exceptions",
    slug: "try-with-resources-initializer-failure-cleanup",
    difficulty: 5,
    tags: ["try-with-resources", "initialization", "suppressed-exceptions"],
    prompt: "What is the exact output?",
    code: { source: initializerFailureSource, fileName: "Main.java" },
    options: [
      {
        text: "`new-first`, `new-second`, `close-first`, `primary=new-second`, `suppressed=close-first`",
        correct: true,
        rationale: "`first` was fully initialized, so it is closed when the second initializer fails. Its close failure is suppressed by the second constructor's exception.",
      },
      {
        text: "`new-first`, `new-second`, `primary=new-second`, followed by an array-index exception",
        rationale: "The already-created first resource is closed, and its failing close supplies the suppressed element at index zero.",
      },
      {
        text: "`new-first`, `new-second`, `close-second`, `close-first`, `primary=new-second`",
        rationale: "The assignment to `second` never completes, so `second` is not an initialized resource and cannot be closed.",
      },
      {
        text: "`new-first`, `new-second`, `close-first`, `primary=close-first`, `suppressed=new-second`",
        rationale: "The initializer failure is already primary; cleanup failures are suppressed by it, not the other way around.",
      },
      {
        text: "The code fails to compile because a resource constructor can throw an unchecked exception",
        rationale: "Unchecked constructor exceptions require no declaration or catch, and this code catches them as `Exception` anyway.",
      },
    ],
    explanation: "Resource initializers are evaluated left to right. If a later initializer fails, all earlier successfully initialized resources are closed in reverse order. The initializer failure is primary.",
    verification: runs(
      initializerFailureSource,
      "new-first\nnew-second\nclose-first\nprimary=new-second\nsuppressed=close-first\n",
    ),
  }),
  defineQuestion({
    sequence: 78,
    topic: "exceptions",
    slug: "try-with-resources-return-discarded-by-close",
    difficulty: 4,
    tags: ["try-with-resources", "return", "abrupt-completion"],
    prompt: "What is the exact output?",
    code: { source: returnVsCloseSource, fileName: "Main.java" },
    options: [
      {
        text: "`close` followed by `caught=closing`",
        correct: true,
        rationale: "The return expression is evaluated, but the resource must close before the method completes. The close exception replaces the pending return.",
      },
      {
        text: "`7` followed by `close`",
        rationale: "A method cannot return to its caller before the implicit resource cleanup completes.",
      },
      {
        text: "`close` followed by `7`",
        rationale: "The close failure prevents normal completion of the return; no integer is delivered to the caller.",
      },
      {
        text: "`caught=closing` only",
        rationale: "The `close()` method prints before it throws, so `close` is observable first.",
      },
      {
        text: "The code fails to compile because `return` is forbidden in try-with-resources",
        rationale: "A return is legal; resource cleanup is inserted into the abrupt-completion path.",
      },
    ],
    explanation: "Returning from the try body does not skip resource management. If closing completes abruptly, its exception becomes the method's outcome and the pending return value is discarded.",
    verification: runs(returnVsCloseSource, "close\ncaught=closing\n"),
  }),
  defineQuestion({
    sequence: 79,
    topic: "exceptions",
    slug: "finally-replaces-primary-with-suppressed-chain",
    difficulty: 5,
    tags: ["finally", "suppressed-exceptions", "abrupt-completion"],
    prompt: "What does the catch block print?",
    code: { source: finallyReplacementSource, fileName: "Main.java" },
    options: [
      {
        text: "`finally` and then `0`",
        correct: true,
        rationale: "Before `finally`, the body exception has the close exception suppressed on it. The exception thrown by `finally` then replaces that entire throwable and has no suppressed exceptions of its own.",
      },
      {
        text: "`body` and then `1`",
        rationale: "That describes the state just after implicit resource closing, but the explicit `finally` subsequently completes abruptly and replaces it.",
      },
      {
        text: "`finally` and then `1`",
        rationale: "Java does not automatically transfer the abandoned body's suppressed exceptions onto the new exception from `finally`.",
      },
      {
        text: "`close` and then `1`",
        rationale: "The close exception is suppressed by the body exception; neither survives as the top-level exception after `finally` throws.",
      },
      {
        text: "The code fails to compile because `finally` cannot throw after try-with-resources",
        rationale: "A `finally` block may complete abruptly, even though doing so can discard another exception or return value.",
      },
    ],
    explanation: "The resource close initially attaches `close` to `body`. An abruptly completing `finally` wins over the entire prior completion reason, so the caller receives a fresh `finally` exception with no automatic suppression link.",
    verification: runs(finallyReplacementSource, "finally\n0\n"),
  }),
  defineQuestion({
    sequence: 80,
    topic: "exceptions",
    slug: "serialization-readobject-hierarchy-order",
    difficulty: 5,
    tags: ["serialization", "readObject", "inheritance"],
    prompt: "What is printed while the object is deserialized?",
    code: { source: hierarchyCallbacksSource, fileName: "Main.java" },
    options: [
      {
        text: "`P1C2`",
        correct: true,
        rationale: "For serializable classes, class-specific `readObject` processing proceeds from the nearest serializable superclass toward the most-derived class.",
      },
      {
        text: "`C2P1`",
        rationale: "That assumes ordinary virtual dispatch order; serialization restores class slots in superclass-to-subclass order.",
      },
      {
        text: "`P0C0`",
        rationale: "Each callback invokes `defaultReadObject()`, which restores the fields belonging to that class before they are printed.",
      },
      {
        text: "Nothing; private methods are not serialization callbacks",
        rationale: "The required `readObject` hook is deliberately private with the exact serialization signature.",
      },
      {
        text: "Deserialization fails because `Parent` has no public no-argument constructor",
        rationale: "Constructors of serializable classes are not used this way; the accessible no-argument-constructor rule concerns the first non-serializable superclass.",
      },
    ],
    explanation: "Each serializable level may define its own private `readObject`. The stream restores and invokes the parent class's slot before the child's slot, producing `P1C2`.",
    verification: runs(hierarchyCallbacksSource, "P1C2\n"),
  }),
  defineQuestion({
    sequence: 81,
    topic: "exceptions",
    slug: "serialization-write-replace-read-resolve",
    difficulty: 5,
    tags: ["serialization", "writeReplace", "readResolve"],
    prompt: "What is the exact output?",
    code: { source: replacementCallbacksSource, fileName: "Main.java" },
    options: [
      {
        text: "`writeReplace`, `readResolve`, then `String:JAVA21`",
        correct: true,
        rationale: "The token is substituted with a serializable proxy on write. The proxy is then substituted with its resolved string on read.",
      },
      {
        text: "`writeReplace`, then `Proxy:java21`",
        rationale: "This ignores the proxy's correctly declared private `readResolve` callback.",
      },
      {
        text: "`readResolve`, then `Token:JAVA21`",
        rationale: "The serialized representation is a `Proxy`, not a `Token`, and `readResolve` returns a `String`.",
      },
      {
        text: "`writeReplace`, `readResolve`, then a `ClassCastException`",
        rationale: "The result is held as `Object`; there is no cast to `Token` or `Proxy`.",
      },
      {
        text: "Serialization fails because replacement hooks must be public",
        rationale: "Serialization replacement callbacks may be non-public; private hooks with these signatures are recognized for these final classes.",
      },
    ],
    explanation: "`writeReplace` changes what is written to the stream. On input, `readResolve` changes the object returned to the caller. These are independent substitutions on opposite sides of the stream.",
    verification: runs(
      replacementCallbacksSource,
      "writeReplace\nreadResolve\nString:JAVA21\n",
    ),
  }),
  defineQuestion({
    sequence: 82,
    topic: "concurrency",
    slug: "concurrenthashmap-recursive-compute-same-key",
    difficulty: 5,
    tags: ["ConcurrentHashMap", "computeIfAbsent", "recursive-update"],
    prompt: "What is the exact output on Java 21?",
    code: { source: recursiveComputeSource, fileName: "Main.java" },
    options: [
      {
        text: "`IllegalStateException` followed by `false`",
        correct: true,
        rationale: "A detectable recursive update of the same key is rejected rather than allowed to complete indefinitely, and no mapping is installed.",
      },
      {
        text: "`true` only",
        rationale: "The inner computation cannot successfully install the same key while the outer reservation is in progress.",
      },
      {
        text: "`StackOverflowError` followed by `false`",
        rationale: "ConcurrentHashMap detects this recursive update before ordinary unbounded recursion occurs.",
      },
      {
        text: "`ConcurrentModificationException` followed by `false`",
        rationale: "Concurrent collections do not use fail-fast iterator semantics to report this compute violation.",
      },
      {
        text: "The program hangs because the inner computation waits for the outer computation",
        rationale: "The API specifies an `IllegalStateException` when a recursive update is detectably unable to complete.",
      },
    ],
    explanation: "`computeIfAbsent` requires its mapping function not to modify the same map recursively in a way that interferes with the computation. The same-key recursion is detected and the reservation is removed.",
    verification: runs(recursiveComputeSource, "IllegalStateException\nfalse\n"),
  }),
  defineQuestion({
    sequence: 83,
    topic: "concurrency",
    slug: "concurrenthashmap-compute-removal-and-merge",
    difficulty: 4,
    tags: ["ConcurrentHashMap", "compute", "merge"],
    prompt: "What is the exact output?",
    code: { source: computeSequenceSource, fileName: "Main.java" },
    options: [
      {
        text: "`null:2:5:4` followed by `5:4`",
        correct: true,
        rationale: "Returning null from `computeIfPresent` removes `a`; `computeIfAbsent` restores it as 2; merge sums to 5; compute receives null for absent `b` and stores 4.",
      },
      {
        text: "`1:2:5:4` followed by `5:4`",
        rationale: "The return value of a computation that removes a mapping is null, not the prior value.",
      },
      {
        text: "`null:2:3:4` followed by `3:4`",
        rationale: "Because `a` exists with value 2 at merge time, the remapping function is called and produces 5.",
      },
      {
        text: "A `NullPointerException` is thrown by `computeIfPresent`",
        rationale: "ConcurrentHashMap forbids null stored values, but a null remapping result has the defined meaning of removing or not creating a mapping.",
      },
      {
        text: "A `NullPointerException` is thrown by `compute` for absent `b`",
        rationale: "The remapping function is permitted to receive null to represent an absent current value.",
      },
    ],
    explanation: "Null has special control meaning in ConcurrentHashMap's compute APIs even though null keys and stored values are forbidden. Merge invokes its function only when a non-null old value exists.",
    verification: runs(computeSequenceSource, "null:2:5:4\n5:4\n"),
  }),
  defineQuestion({
    sequence: 84,
    topic: "concurrency",
    slug: "concurrenthashmap-null-input-versus-null-result",
    difficulty: 5,
    tags: ["ConcurrentHashMap", "null", "computeIfAbsent", "merge"],
    prompt: "What is the exact output?",
    code: { source: concurrentNullsSource, fileName: "Main.java" },
    options: [
      {
        text: "`NullPointerException`, `ok`, `NullPointerException`, then `0`",
        correct: true,
        rationale: "Null supplied as a map value or as merge's value argument is forbidden. A null mapping-function result simply means no mapping is recorded.",
      },
      {
        text: "Three `NullPointerException` lines, then `0`",
        rationale: "The mapping function of `computeIfAbsent` may return null; that is not an attempt to store a null value.",
      },
      {
        text: "`NullPointerException`, `ok`, `ok`, then `0`",
        rationale: "The value argument passed to `merge` must itself be non-null, regardless of whether the key is absent.",
      },
      {
        text: "Three `ok` lines, then `3`",
        rationale: "ConcurrentHashMap never permits null as a key or stored value, and null computation results do not create mappings.",
      },
      {
        text: "The result is nondeterministic because this is a concurrent collection",
        rationale: "No other thread accesses the map, and each API's null contract is deterministic.",
      },
    ],
    explanation: "Distinguish a null API argument from a null remapping result. The former is rejected where the contract requires a non-null value; the latter is an instruction to leave the key absent.",
    verification: runs(
      concurrentNullsSource,
      "NullPointerException\nok\nNullPointerException\n0\n",
    ),
  }),
  defineQuestion({
    sequence: 85,
    topic: "concurrency",
    slug: "condition-await-restores-reentrant-hold-count",
    difficulty: 5,
    tags: ["ReentrantLock", "Condition", "hold-count"],
    prompt: "After the signaler wakes the main thread, what is printed?",
    code: { source: conditionHoldCountSource, fileName: "Main.java" },
    options: [
      {
        text: "`2` followed by `true`",
        correct: true,
        rationale: "`await()` atomically releases all holds and, before returning, reacquires the lock with the original hold count of two. One unlock leaves one hold.",
      },
      {
        text: "`1` followed by `false`",
        rationale: "A condition wait restores the reentrant acquisition state, not merely one acquisition.",
      },
      {
        text: "`2` followed by `false`",
        rationale: "With hold count two, a single unlock decrements the count to one, so the current thread still owns the lock.",
      },
      {
        text: "The main thread deadlocks because it held the lock twice",
        rationale: "Condition await is specifically defined to release the lock completely while waiting and restore the saved state on reacquisition.",
      },
      {
        text: "An `IllegalMonitorStateException` is thrown by `await()`",
        rationale: "The main thread owns the lock when it invokes the associated condition.",
      },
    ],
    explanation: "A ReentrantLock condition must preserve reentrancy. Await saves the hold count, fully releases the lock so a signaler can acquire it, then reacquires with the saved count before returning.",
    verification: runs(conditionHoldCountSource, "2\ntrue\n"),
  }),
  defineQuestion({
    sequence: 86,
    topic: "concurrency",
    slug: "readwritelock-upgrade-versus-downgrade",
    difficulty: 5,
    tags: ["ReadWriteLock", "lock-upgrade", "lock-downgrade"],
    prompt: "Which two statements about a `ReentrantReadWriteLock` are correct? **Choose two.**",
    options: [
      {
        text: "A thread holding the write lock may acquire the read lock before releasing the write lock, thereby downgrading safely.",
        correct: true,
        rationale: "The write-lock owner may acquire the read lock reentrantly; releasing write afterward retains read protection during the transition.",
      },
      {
        text: "A thread holding a read lock and then requesting the write lock can wait forever, even when it is the only reader.",
        correct: true,
        rationale: "ReentrantReadWriteLock does not support read-to-write upgrading; the thread's own read hold prevents the write lock from becoming available.",
      },
      {
        text: "Constructing the lock as fair makes read-to-write upgrading atomic.",
        rationale: "Fairness changes queue admission policy; it does not add an upgrade operation.",
      },
      {
        text: "The write lock is not reentrant because allowing reentrancy would starve readers.",
        rationale: "Both read and write sides have documented reentrant behavior, subject to their different ownership rules.",
      },
      {
        text: "A read-lock holder may call the read lock's `newCondition()` and await a writer.",
        rationale: "Only the write lock supports conditions; the read lock's `newCondition()` throws `UnsupportedOperationException`.",
      },
    ],
    explanation: "Downgrading is supported by acquiring read while still holding write, then releasing write. There is no atomic upgrade path; release read first and compete for write, or redesign the critical section.",
    referenceLinks: [
      {
        label: "ReentrantReadWriteLock — lock downgrading",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/locks/ReentrantReadWriteLock.html",
      },
    ],
  }),
  defineQuestion({
    sequence: 87,
    topic: "concurrency",
    slug: "java21-virtual-thread-pinning",
    difficulty: 5,
    tags: ["virtual-threads", "pinning", "synchronized", "ReentrantLock"],
    prompt: "On a Java 21 JVM, which two operations can pin a virtual thread to its carrier while the operation blocks? **Choose two.**",
    options: [
      {
        text: "Calling a blocking operation while executing inside a `synchronized` method or block.",
        correct: true,
        rationale: "In Java 21, a virtual thread cannot unmount while it holds an intrinsic monitor, so blocking there pins its carrier.",
      },
      {
        text: "Blocking while executing a native method or foreign-function call that the runtime cannot unmount.",
        correct: true,
        rationale: "Native/foreign frames are another documented Java 21 pinning scenario.",
      },
      {
        text: "Waiting for a `ReentrantLock` by calling `lock()`.",
        rationale: "JDK lock implementations cooperate with virtual-thread parking; waiting for a ReentrantLock ordinarily unmounts rather than pins.",
      },
      {
        text: "Calling `Thread.sleep` when no monitor or native frame is held.",
        rationale: "A standalone virtual-thread sleep parks and unmounts; it is not inherently a pinning operation.",
      },
      {
        text: "Waiting for an item from a `BlockingQueue`.",
        rationale: "The concurrent queue implementations use virtual-thread-friendly parking rather than requiring a carrier to remain occupied.",
      },
      {
        text: "Calling `Future.get()` on an incomplete future.",
        rationale: "Ordinary future waiting parks the virtual thread; pinning depends on surrounding monitor/native state, not on `get()` by itself.",
      },
    ],
    explanation: "Java 21 virtual threads normally unmount on JDK-managed blocking. The key pinning exceptions are blocking while holding an intrinsic monitor and blocking in certain native/foreign frames. Pinning harms scalability but does not change correctness.",
    referenceLinks: [
      {
        label: "Oracle Java 21 guide — Virtual Threads",
        url: "https://docs.oracle.com/en/java/javase/21/core/virtual-threads.html",
      },
    ],
  }),
  defineQuestion({
    sequence: 88,
    topic: "concurrency",
    slug: "virtual-thread-executor-close-lifecycle",
    difficulty: 4,
    tags: ["virtual-threads", "ExecutorService", "close", "lifecycle"],
    prompt: "What is the exact output?",
    code: { source: virtualExecutorCloseSource, fileName: "Main.java" },
    options: [
      {
        text: "`true:21` followed by `rejected`",
        correct: true,
        rationale: "`ExecutorService.close()` initiates orderly shutdown and waits for termination, so the submitted task is complete; later submissions are rejected.",
      },
      {
        text: "`false:21` followed by `rejected`",
        rationale: "After `close()` returns, termination has completed, so this future cannot still report not done.",
      },
      {
        text: "`true:21`; the second task is silently accepted",
        rationale: "A closed executor does not accept new work; `submit` signals this with `RejectedExecutionException`.",
      },
      {
        text: "`CancellationException` is thrown because closing cancels outstanding tasks",
        rationale: "Close performs orderly shutdown, allowing already-submitted tasks to complete rather than cancelling them automatically.",
      },
      {
        text: "The code does not compile because `ExecutorService` is not `AutoCloseable`",
        rationale: "In Java 21, ExecutorService extends AutoCloseable and provides a default close implementation.",
      },
    ],
    explanation: "Closing an ExecutorService is stronger than merely forgetting its lifecycle: it performs orderly shutdown and waits for submitted tasks. The executor remains permanently shut down afterward.",
    verification: runs(virtualExecutorCloseSource, "true:21\nrejected\n"),
  }),
  defineQuestion({
    sequence: 89,
    topic: "concurrency",
    slug: "executor-invokeall-result-order",
    difficulty: 4,
    tags: ["ExecutorService", "invokeAll", "Future", "ordering"],
    prompt: "Assuming no task is interrupted, what is printed?",
    code: { source: invokeAllOrderingSource, fileName: "Main.java" },
    options: [
      {
        text: "`ABC`",
        correct: true,
        rationale: "`invokeAll` returns futures in the same sequential order as the supplied task list, independent of completion order.",
      },
      {
        text: "`BCA`",
        rationale: "That is the likely completion order, but the loop traverses the ordered list of futures returned by `invokeAll`.",
      },
      {
        text: "Any permutation of `ABC`",
        rationale: "Task scheduling is concurrent, but result-list position is specified by the input collection's iterator order.",
      },
      {
        text: "Nothing, because exiting the try-with-resources block cancels all futures",
        rationale: "The futures are read before the block exits, and executor close is orderly rather than blanket cancellation.",
      },
      {
        text: "The program fails to compile because lambdas with checked exceptions cannot be `Callable`s",
        rationale: "`Callable.call()` declares `Exception`, so `Thread.sleep` is legal in these inferred Callable lambdas.",
      },
    ],
    explanation: "`invokeAll` waits for all tasks and preserves task iteration order in its returned Future list. Completion timing does not reorder that list.",
    verification: runs(invokeAllOrderingSource, "ABC\n"),
  }),
  defineQuestion({
    sequence: 90,
    topic: "io",
    slug: "nio-symbolic-link-real-path-and-identity",
    difficulty: 5,
    tags: ["NIO", "symbolic-links", "toRealPath", "NOFOLLOW_LINKS"],
    prompt: "Assume the default file system supports symbolic links. What is the exact output?",
    code: { source: symbolicLinkIdentitySource, fileName: "Main.java" },
    options: [
      {
        text: "Four lines, each containing `true`",
        correct: true,
        rationale: "Identity and ordinary real-path resolution follow the link, while no-follow attributes and no-follow real-path resolution operate on the directory entry for the link itself.",
      },
      {
        text: "`false`, `true`, `true`, `true`",
        rationale: "`Files.isSameFile` follows symbolic links when the paths exist, so the link and its target identify the same file.",
      },
      {
        text: "`true`, `false`, `true`, `false`",
        rationale: "Supplying `NOFOLLOW_LINKS` exposes the link's own attributes and leaves the final symbolic link unresolved in `toRealPath`.",
      },
      {
        text: "`true`, `true`, `false`, `true`",
        rationale: "Without `NOFOLLOW_LINKS`, `toRealPath()` resolves the symbolic link and therefore equals the target's real path.",
      },
      {
        text: "`toRealPath(NOFOLLOW_LINKS)` throws because a symbolic link is not a real file",
        rationale: "The no-follow option resolves the containing path components but intentionally preserves the final link entry; the entry still exists.",
      },
    ],
    explanation: "NIO methods do not all treat links identically. `isSameFile` and plain `toRealPath` follow the final link, whereas no-follow attribute reads and no-follow real-path resolution describe the link entry itself.",
    verification: runs(symbolicLinkIdentitySource, "true\ntrue\ntrue\ntrue\n"),
  }),
  defineQuestion({
    sequence: 91,
    topic: "io",
    slug: "files-walk-follow-links-cycle-exception",
    difficulty: 5,
    tags: ["Files.walk", "FOLLOW_LINKS", "FileSystemLoopException", "lazy-stream"],
    prompt: "Assume symbolic links are supported. What is the exact output?",
    code: { source: walkSymbolicCycleSource, fileName: "Main.java" },
    options: [
      {
        text: "`1` followed by `FileSystemLoopException`",
        correct: true,
        rationale: "The default walk does not follow `back`, so only `a.txt` is a regular no-follow file. The follow-links traversal detects the ancestor cycle during lazy iteration.",
      },
      {
        text: "`2` followed by `FileSystemLoopException`",
        rationale: "With `NOFOLLOW_LINKS`, the symbolic-link directory entry is not considered a regular file, so it is not included in the first count.",
      },
      {
        text: "`1` followed by `UncheckedIOException`",
        rationale: "The stream wraps the traversal failure in `UncheckedIOException`, but the code explicitly prints the simple class name of its cause.",
      },
      {
        text: "`1`; the second walk repeats until a `StackOverflowError` occurs",
        rationale: "FOLLOW_LINKS traversal tracks ancestor identities and reports a file-system loop instead of recursing without detection.",
      },
      {
        text: "`Files.walk` throws `FileSystemLoopException` before either stream is created",
        rationale: "Directory traversal is lazy; the cycle is encountered by the terminal `count()` operation on the second stream.",
      },
    ],
    explanation: "`Files.walk` is lazy and does not follow links unless requested. With FOLLOW_LINKS, an ancestor cycle becomes a `FileSystemLoopException`; traversal-time IO failures surface through `UncheckedIOException` from the stream.",
    verification: runs(walkSymbolicCycleSource, "1\nFileSystemLoopException\n"),
  }),
  defineQuestion({
    sequence: 92,
    topic: "io",
    slug: "walkfiletree-skip-subtree-callback-order",
    difficulty: 5,
    tags: ["walkFileTree", "FileVisitor", "SKIP_SUBTREE", "callback-order"],
    prompt: "What is printed by the visitor?",
    code: { source: fileVisitorSkipSource, fileName: "Main.java" },
    options: [
      {
        text: "`RSP`",
        correct: true,
        rationale: "The root is entered, the child directory is encountered and skipped, and only the root receives `postVisitDirectory`; no file in the skipped subtree is visited.",
      },
      {
        text: "`RSFP`",
        rationale: "Returning `SKIP_SUBTREE` from the child's pre-visit callback prevents traversal of `hidden.txt`.",
      },
      {
        text: "`RSPP`",
        rationale: "A directory skipped from `preVisitDirectory` does not later receive its own `postVisitDirectory` callback.",
      },
      {
        text: "`RP`",
        rationale: "The child directory itself is still passed to `preVisitDirectory`; only its entries are omitted.",
      },
      {
        text: "The traversal terminates at `S`, so the root never receives a post-visit callback",
        rationale: "`SKIP_SUBTREE` skips only that directory's descendants; `TERMINATE` would stop the entire walk.",
      },
    ],
    explanation: "`SKIP_SUBTREE` has narrowly scoped control-flow semantics. The skipped directory is observed in pre-visit, its entries and post-visit callback are omitted, and traversal resumes so the root can complete normally.",
    verification: runs(fileVisitorSkipSource, "RSP\n"),
  }),
  defineQuestion({
    sequence: 93,
    topic: "io",
    slug: "files-move-moves-link-not-target",
    difficulty: 4,
    tags: ["Files.move", "symbolic-links", "REPLACE_EXISTING"],
    prompt: "Assume symbolic links are supported. After the following central operation, which result occurs?",
    code: {
      source: String.raw`Path root = Files.createTempDirectory("exam");
Path target = Files.writeString(root.resolve("target.txt"), "data");
Path link = Files.createSymbolicLink(root.resolve("link.txt"), target.getFileName());
Path destination = Files.writeString(root.resolve("destination.txt"), "old");

Files.move(link, destination, StandardCopyOption.REPLACE_EXISTING);

System.out.println(Files.isSymbolicLink(destination));
System.out.println(Files.exists(target));
System.out.println(Files.readString(destination));`,
      fileName: "Main.java (method body)",
    },
    options: [
      {
        text: "It prints `true`, `true`, and `data`.",
        correct: true,
        rationale: "Moving a symbolic link moves the link entry itself. It replaces the destination entry, leaves the original target in place, and reading the moved link follows it to `data`.",
      },
      {
        text: "It prints `false`, `false`, and `data`.",
        rationale: "This assumes the move dereferences the source and relocates the target; Files.move operates on the symbolic-link entry rather than its referent.",
      },
      {
        text: "It prints `false`, `true`, and `data`.",
        rationale: "The new destination is still a symbolic link, not a regular copy of the target's bytes.",
      },
      {
        text: "It prints `true`, `true`, and `old`.",
        rationale: "REPLACE_EXISTING removes the old destination entry; subsequent reading follows the moved link to the target.",
      },
      {
        text: "The move throws `FileAlreadyExistsException` because links cannot replace regular files.",
        rationale: "REPLACE_EXISTING permits replacing the existing destination entry; its previous file type does not protect it from replacement.",
      },
    ],
    explanation: "NIO move semantics operate on the directory entry named by the source. A symbolic link is moved as a symbolic link, while REPLACE_EXISTING removes the destination entry and does not move or delete the link target.",
    verification: {
      outcome: "RUNS",
      mainClass: "Main",
      expectedOutput: "true\ntrue\ndata\n",
      files: {
        "Main.java": String.raw`import java.nio.file.*;
import java.util.Comparator;

class Main {
  public static void main(String[] args) throws Exception {
    Path root = Files.createTempDirectory("exam");
    try {
      Path target = Files.writeString(root.resolve("target.txt"), "data");
      Path link = Files.createSymbolicLink(
          root.resolve("link.txt"), target.getFileName());
      Path destination = Files.writeString(
          root.resolve("destination.txt"), "old");
      Files.move(link, destination, StandardCopyOption.REPLACE_EXISTING);
      System.out.println(Files.isSymbolicLink(destination));
      System.out.println(Files.exists(target));
      System.out.println(Files.readString(destination));
    } finally {
      try (var paths = Files.walk(root)) {
        for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
          Files.deleteIfExists(path);
        }
      }
    }
  }
}`,
      },
    },
  }),
  defineQuestion({
    sequence: 94,
    topic: "io",
    slug: "serialization-nonserializable-superclass-constructor",
    difficulty: 5,
    tags: ["serialization", "inheritance", "constructors"],
    prompt: "What is printed during deserialization?",
    code: { source: serializationSuperclassSource, fileName: "Main.java" },
    options: [
      {
        text: "`Base:7:4`",
        correct: true,
        rationale: "The first non-serializable superclass constructor runs and establishes `base` as 7. The serializable child's constructor does not run, but its serialized `child` field is restored as 4.",
      },
      {
        text: "`Base:3:4`",
        rationale: "The non-serializable base field is not part of the serialized class state; it is initialized by Base's no-argument constructor to 7.",
      },
      {
        text: "`:3:4`",
        rationale: "Deserializing a serializable subclass invokes the accessible no-argument constructor of its first non-serializable superclass.",
      },
      {
        text: "`Base:7:0`",
        rationale: "The child's serializable field is restored from the stream even though the child's constructor and field initializer do not execute.",
      },
      {
        text: "Deserialization throws `InvalidClassException` because `Base` is not serializable.",
        rationale: "A non-serializable superclass is permitted when it provides an accessible no-argument constructor for deserialization.",
      },
    ],
    explanation: "Serialization restores fields only for serializable class levels. It initializes the non-serializable portion by invoking the first non-serializable superclass's accessible no-argument constructor, without invoking Child's constructor.",
    verification: runs(serializationSuperclassSource, "Base:7:4\n"),
  }),
  defineQuestion({
    sequence: 95,
    topic: "io",
    slug: "custom-serialization-transient-and-static-state",
    difficulty: 5,
    tags: ["serialization", "transient", "static", "readObject", "writeObject"],
    prompt: "What is the exact output?",
    code: { source: customSerializationSource, fileName: "Main.java" },
    options: [
      {
        text: "`9:12:3`",
        correct: true,
        rationale: "Static state is not serialized and remains 9. The custom hooks explicitly write and restore the transient value as 12, while default serialization restores `value` as 3.",
      },
      {
        text: "`1:0:3`",
        rationale: "This ignores both the current JVM's changed static value and the custom serialization of the transient field.",
      },
      {
        text: "`9:0:3`",
        rationale: "A transient field is omitted by default, but these correctly declared private callbacks explicitly write and read it.",
      },
      {
        text: "`1:12:3`",
        rationale: "Static fields belong to the class and are not restored from an individual serialized object.",
      },
      {
        text: "Deserialization fails because `defaultReadObject()` cannot be combined with custom data.",
        rationale: "The standard protocol supports default class data followed by optional custom data read back in the same order.",
      },
    ],
    explanation: "Custom callbacks can supplement default serialization with transient state, provided read order matches write order. Static fields are never per-object stream state, so the live class value remains unchanged by deserialization.",
    verification: runs(customSerializationSource, "9:12:3\n"),
  }),
  defineQuestion({
    sequence: 96,
    topic: "jdbc",
    slug: "jdbc-preparedstatement-batch-parameter-snapshots",
    difficulty: 5,
    tags: ["JDBC", "PreparedStatement", "batch", "parameters"],
    prompt: "Assume `connection` is valid, the table is empty, and the driver supports update batching. Which two statements are correct? **Choose two.**",
    code: {
      source: String.raw`try (PreparedStatement ps = connection.prepareStatement(
    "insert into scores(id, score) values (?, ?)")) {
  ps.setInt(1, 10);
  ps.setInt(2, 70);
  ps.addBatch();

  ps.setInt(1, 20);
  ps.setInt(2, 80);
  ps.addBatch();
  ps.clearParameters();

  int[] counts = ps.executeBatch();
}`,
      fileName: "Exam.java (fragment)",
    },
    options: [
      {
        text: "The two batched parameter sets represent `(10,70)` and `(20,80)`; changing parameters after the first `addBatch()` does not rewrite that first entry.",
        correct: true,
        rationale: "Each parameterized `addBatch` adds the current parameter set to the command batch, so later setter calls prepare a different entry rather than mutating the queued one.",
      },
      {
        text: "`clearParameters()` clears the statement's current parameter values but does not clear the two commands already added to its batch.",
        correct: true,
        rationale: "Parameter state and the accumulated batch are separate. `clearBatch()` is the operation that empties queued batch commands.",
      },
      {
        text: "Both batch entries use `(20,80)` because parameter values are read only when `executeBatch()` is called.",
        rationale: "That would make multiple parameter sets impossible; `addBatch()` captures each current set for later execution.",
      },
      {
        text: "`executeBatch()` must throw because `clearParameters()` leaves the statement with two unset placeholders.",
        rationale: "Execution consumes the already-added parameter sets; it does not require a third current set after parameters are cleared.",
      },
      {
        text: "Every element of `counts` is guaranteed to equal `1` for successful execution.",
        rationale: "A JDBC driver may report `Statement.SUCCESS_NO_INFO` when a command succeeds but its precise update count is unavailable.",
      },
    ],
    explanation: "PreparedStatement batching snapshots successive parameter sets through `addBatch`. Clearing current parameters is not equivalent to clearing the batch, and successful batch results may use JDBC's special count constants.",
    referenceLinks: [
      {
        label: "PreparedStatement Java SE 21 API",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.sql/java/sql/PreparedStatement.html",
      },
    ],
  }),
  defineQuestion({
    sequence: 97,
    topic: "jdbc",
    slug: "jdbc-resultset-wasnull-last-getter",
    difficulty: 5,
    tags: ["JDBC", "ResultSet", "wasNull", "SQL-NULL"],
    prompt: "The current row contains SQL `NULL` in column `a` and numeric `0` in column `b`. What is printed?",
    code: {
      source: String.raw`int a = resultSet.getInt("a");
int b = resultSet.getInt("b");
boolean nullFlag = resultSet.wasNull();
System.out.println(a + ":" + b + ":" + nullFlag);`,
      fileName: "Exam.java (fragment)",
    },
    options: [
      {
        text: "`0:0:false`",
        correct: true,
        rationale: "`getInt` maps SQL NULL to primitive zero. `wasNull()` describes the most recent getter, which was column `b`; that column contained a real zero rather than SQL NULL.",
      },
      {
        text: "`null:0:true`",
        rationale: "Primitive `int` cannot contain null, and `getInt` returns zero for SQL NULL instead of a boxed null.",
      },
      {
        text: "`0:0:true`",
        rationale: "The second `getInt` becomes the getter observed by `wasNull`, replacing the null status from reading column `a`.",
      },
      {
        text: "The first `getInt` throws `SQLException` because `a` is SQL NULL.",
        rationale: "Numeric primitive getters return the primitive default for SQL NULL; callers use `wasNull` immediately afterward to distinguish it.",
      },
      {
        text: "The result is driver-dependent because JDBC does not specify `getInt` for SQL NULL.",
        rationale: "The JDBC ResultSet contract specifies zero for SQL NULL and provides `wasNull` for disambiguation.",
      },
    ],
    explanation: "Primitive ResultSet getters cannot return Java null, so SQL NULL becomes a default primitive value. The subtle rule is temporal: `wasNull()` reports only the column read by the immediately preceding getter call.",
    referenceLinks: [
      {
        label: "ResultSet Java SE 21 API",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.sql/java/sql/ResultSet.html",
      },
    ],
  }),
  defineQuestion({
    sequence: 98,
    topic: "jdbc",
    slug: "jdbc-savepoint-rollback-and-autocommit-transition",
    difficulty: 5,
    tags: ["JDBC", "transactions", "savepoint", "auto-commit"],
    prompt: "Assume every update succeeds. Which two statements are correct? **Choose two.**",
    code: {
      source: String.raw`connection.setAutoCommit(false);
insert(connection, "A");
Savepoint checkpoint = connection.setSavepoint();
insert(connection, "B");
connection.rollback(checkpoint);
insert(connection, "C");
connection.commit();

insert(connection, "D");
connection.setAutoCommit(true);`,
      fileName: "Exam.java (fragment)",
    },
    options: [
      {
        text: "The explicit `commit()` commits `A` and `C`, while `B` is excluded by the rollback to the savepoint.",
        correct: true,
        rationale: "Rolling back to a savepoint preserves work before the savepoint and ends work after it, after which new work may be added to the same transaction and committed.",
      },
      {
        text: "Changing auto-commit from false to true commits the pending insertion of `D` before subsequent statements use auto-commit behavior.",
        correct: true,
        rationale: "The JDBC contract commits the current transaction when auto-commit mode is enabled during an active manual transaction.",
      },
      {
        text: "Rolling back to `checkpoint` also rolls back `A` because all savepoint rollbacks affect the complete transaction.",
        rationale: "A savepoint rollback preserves changes made before the savepoint; a parameterless rollback would roll back the complete transaction.",
      },
      {
        text: "The explicit `commit()` commits `A`, `B`, and `C` because a savepoint only labels a location and cannot undo work.",
        rationale: "`rollback(Savepoint)` actively undoes changes made after that savepoint, subject to database transaction semantics.",
      },
      {
        text: "The insertion of `D` is committed immediately because a prior call to `commit()` permanently restores auto-commit.",
        rationale: "Calling `commit()` ends one transaction but does not change the connection's auto-commit flag; it remains false until explicitly changed.",
      },
    ],
    explanation: "A savepoint partitions one manual transaction without changing auto-commit mode. Commit ends the current transaction but leaves manual mode active; switching back to auto-commit commits any pending transaction such as `D`.",
    referenceLinks: [
      {
        label: "Connection Java SE 21 API",
        url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.sql/java/sql/Connection.html",
      },
    ],
  }),
  defineQuestion({
    sequence: 99,
    topic: "modules",
    slug: "module-requires-transitive-readability",
    difficulty: 5,
    tags: ["modules", "requires-transitive", "readability", "exports"],
    prompt: "All packages contain public types. Which two statements are correct? **Choose two.**",
    code: [
      {
        source: String.raw`module exam.api {
  exports p.api;
}`,
        fileName: "exam.api/module-info.java",
      },
      {
        source: String.raw`module exam.client {
  requires transitive exam.api;
  exports p.client;
}`,
        fileName: "exam.client/module-info.java",
      },
      {
        source: String.raw`module exam.app {
  requires exam.client;
}`,
        fileName: "exam.app/module-info.java",
      },
      {
        source: String.raw`package p.app;
import p.api.Model;
import p.client.Client;

class Main {
  Client client;
  Model model;
}`,
        fileName: "exam.app/p/app/Main.java",
      },
    ],
    options: [
      {
        text: "`exam.app` reads both `exam.client` and `exam.api`, so both field declarations can compile.",
        correct: true,
        rationale: "The direct requires edge makes client readable, and client's transitive requires edge is propagated to modules that read client.",
      },
      {
        text: "Changing `requires transitive exam.api` to `requires exam.api` prevents `exam.app` from reading `exam.api` unless app adds its own requires directive.",
        correct: true,
        rationale: "A plain requires edge is not propagated to downstream readers, even though client itself can continue using API types.",
      },
      {
        text: "Because `p.api` is exported, every module reads `exam.api` even without a readability edge.",
        rationale: "Export controls which readable modules may access a package; it does not create module readability by itself.",
      },
      {
        text: "`requires transitive` re-exports every package in `exam.api`, including packages that `exam.api` does not export.",
        rationale: "Transitivity propagates readability only; each source module still independently controls package exports.",
      },
      {
        text: "`exam.app` must declare `requires transitive exam.client` because its Main class mentions a client type.",
        rationale: "A plain `requires exam.client` is sufficient for app's own compilation; transitive is relevant only if app wants to propagate readability to its readers.",
      },
    ],
    explanation: "Module readability and package export are separate gates. `requires transitive` propagates a readability edge to readers of the requiring module, but it neither exports hidden packages nor makes the downstream requires directive transitive automatically.",
    verification: {
      outcome: "COMPILES",
      javacArgs: ["--module-source-path", "src"],
      files: {
        "src/exam.api/module-info.java": "module exam.api { exports p.api; }",
        "src/exam.api/p/api/Model.java": "package p.api; public class Model {}",
        "src/exam.client/module-info.java": "module exam.client { requires transitive exam.api; exports p.client; }",
        "src/exam.client/p/client/Client.java": "package p.client; public class Client {}",
        "src/exam.app/module-info.java": "module exam.app { requires exam.client; }",
        "src/exam.app/p/app/Main.java": "package p.app; import p.api.Model; import p.client.Client; class Main { Client client; Model model; }",
      },
    },
  }),
  defineQuestion({
    sequence: 100,
    topic: "modules",
    slug: "qualified-opens-without-export",
    difficulty: 5,
    tags: ["modules", "opens", "qualified-opens", "reflection"],
    prompt: "Which two statements follow from these descriptors? **Choose two.**",
    code: [
      {
        source: String.raw`module exam.library {
  exports p.api;
  opens p.internal to exam.framework;
}`,
        fileName: "exam.library/module-info.java",
      },
      {
        source: String.raw`module exam.framework {
  requires exam.library;
}`,
        fileName: "exam.framework/module-info.java",
      },
    ],
    options: [
      {
        text: "Code in `exam.framework` can perform deep reflection on members of classes in `p.internal`, including private members, subject to ordinary reflection API checks.",
        correct: true,
        rationale: "The qualified opens directive grants runtime reflective access specifically to exam.framework without exporting the package generally.",
      },
      {
        text: "Code in an unrelated module cannot import a public type from `p.internal` merely because that package is open to `exam.framework`.",
        correct: true,
        rationale: "Opening is a runtime reflection relationship and does not make the package an exported compile-time API to any module.",
      },
      {
        text: "`exam.framework` may directly import `p.internal.Secret` because qualified opens implies a qualified export.",
        rationale: "An opens directive does not grant source-level or ordinary access to public types; an exports directive would be needed.",
      },
      {
        text: "Every module may use deep reflection on `p.internal`, but only `exam.framework` may compile imports from it.",
        rationale: "The statement reverses both relationships: openness is qualified to framework, and no module receives an export of p.internal.",
      },
      {
        text: "`p.api` is automatically open for deep reflection because it is exported.",
        rationale: "Export permits ordinary access to public members; it does not authorize suppressing access checks for private members.",
      },
    ],
    explanation: "Exports support ordinary linkage to public API types, while opens supports deep reflection. A qualified opens directive grants only the named target module reflective access and still leaves the package unavailable for imports.",
    verification: {
      outcome: "COMPILES",
      javacArgs: ["--module-source-path", "src"],
      files: {
        "src/exam.library/module-info.java": "module exam.library { exports p.api; opens p.internal to exam.framework; }",
        "src/exam.library/p/api/Library.java": "package p.api; public class Library {}",
        "src/exam.library/p/internal/Secret.java": "package p.internal; public class Secret { private int value = 21; }",
        "src/exam.framework/module-info.java": "module exam.framework { requires exam.library; }",
        "src/exam.framework/p/framework/Reflector.java": "package p.framework; public class Reflector { Object read() throws Exception { Class<?> c = Class.forName(\"p.internal.Secret\"); var ctor = c.getDeclaredConstructor(); ctor.setAccessible(true); Object o = ctor.newInstance(); var f = c.getDeclaredField(\"value\"); f.setAccessible(true); return f.get(o); } }",
      },
    },
  }),
  defineQuestion({
    sequence: 101,
    topic: "modules",
    slug: "exported-package-private-field-reflection-denied",
    difficulty: 5,
    tags: ["modules", "reflection", "trySetAccessible", "exports-vs-opens"],
    prompt: "`exam.vault` is a named module and the caller is in a different named module that requires it. Which two statements are correct? **Choose two.**",
    code: [
      {
        source: String.raw`module exam.vault {
  exports vault.api;
}`,
        fileName: "exam.vault/module-info.java",
      },
      {
        source: String.raw`package vault.api;

public class Secret {
  public int visible = 21;
  private int hidden = 42;
}`,
        fileName: "exam.vault/vault/api/Secret.java",
      },
      {
        source: String.raw`Secret value = new Secret();
Field visible = Secret.class.getDeclaredField("visible");
Field hidden = Secret.class.getDeclaredField("hidden");

System.out.println(visible.getInt(value));
System.out.println(hidden.trySetAccessible());`,
        fileName: "exam.reader/Reader.java (fragment)",
      },
    ],
    options: [
      {
        text: "Reading `visible` succeeds and prints `21` because the public class, public field, and containing package are accessible through the export.",
        correct: true,
        rationale: "Reflection may perform access equivalent to ordinary language access for a public member in an exported package.",
      },
      {
        text: "`hidden.trySetAccessible()` returns `false` because `vault.api` is exported but not open to the caller's module.",
        correct: true,
        rationale: "Suppressing private access checks across named-module boundaries requires an applicable opens relationship, not merely an export.",
      },
      {
        text: "`hidden.trySetAccessible()` throws `InaccessibleObjectException` rather than returning a boolean.",
        rationale: "Unlike `setAccessible(true)`, `trySetAccessible()` reports inability by returning false instead of throwing solely for that denial.",
      },
      {
        text: "The call reading `visible` fails because all reflective access across modules requires opens.",
        rationale: "Opens is needed for deep reflection; ordinary access to exported public members remains valid.",
      },
      {
        text: "Declaring the `hidden` field final would make `trySetAccessible()` return true.",
        rationale: "Finality can restrict modification after access is obtained, but it does not create the missing module openness relationship.",
      },
    ],
    explanation: "Reflection respects both Java access control and module boundaries. Export is enough for public ordinary access, but deep access to a private member requires the package to be open to the caller; trySetAccessible reports denial as false.",
  }),
  defineQuestion({
    sequence: 102,
    topic: "modules",
    slug: "automatic-and-unnamed-module-readability",
    difficulty: 5,
    tags: ["automatic-modules", "unnamed-module", "module-path", "class-path"],
    prompt: "`legacy-util.jar` has no `module-info.class` and is placed on the module path. `helpers.jar` is placed on the class path. Which three statements are correct? **Choose three.**",
    code: {
      source: String.raw`java --module-path mods/legacy-util.jar:mods \
     --class-path lib/helpers.jar \
     --module exam.app/p.app.Main`,
      fileName: "launch command",
    },
    options: [
      {
        text: "`legacy-util.jar` is treated as an automatic module and exports all of its packages.",
        correct: true,
        rationale: "A non-modular JAR discovered on the module path becomes an automatic module whose packages are all exported.",
      },
      {
        text: "The automatic module reads every other resolved named module and also reads classes in unnamed modules such as the class-path content.",
        correct: true,
        rationale: "Automatic modules receive broad readability so legacy dependencies can continue referring to module-path and class-path code.",
      },
      {
        text: "An explicit named module such as `exam.app` does not automatically read the unnamed module containing `helpers.jar`.",
        correct: true,
        rationale: "Named modules have descriptor-driven readability; class-path placement does not create an implicit requires edge from an explicit named module.",
      },
      {
        text: "The automatic module name must be `legacy.util`; a manifest entry can never override the filename-derived name.",
        rationale: "An `Automatic-Module-Name` manifest attribute, when present and valid, takes precedence over deriving a name from the JAR filename.",
      },
      {
        text: "Because `helpers.jar` is unnamed, it exports no packages and cannot be used by any other code.",
        rationale: "Unnamed modules expose their packages; the important limitation is whether the consuming named module reads that unnamed module.",
      },
      {
        text: "Moving `legacy-util.jar` to the class path preserves it as an automatic module with the same name.",
        rationale: "On the class path, non-modular content belongs to an unnamed module rather than an automatic named module.",
      },
    ],
    explanation: "Placement determines legacy JAR treatment. The module path creates an automatic named module with broad exports and readability, while the class path contributes to an unnamed module that explicit named modules do not read by default.",
  }),
  defineQuestion({
    sequence: 103,
    topic: "modules",
    slug: "serviceloader-modular-provider-encapsulation",
    difficulty: 5,
    tags: ["ServiceLoader", "uses", "provides", "service-binding"],
    prompt: "The provider implementation has a public no-argument constructor. Which three statements are correct? **Choose three.**",
    code: [
      {
        source: String.raw`module exam.service.api {
  exports service.api;
}`,
        fileName: "exam.service.api/module-info.java",
      },
      {
        source: String.raw`module exam.service.provider {
  requires exam.service.api;
  provides service.api.Tool with provider.internal.ToolImpl;
}`,
        fileName: "exam.service.provider/module-info.java",
      },
      {
        source: String.raw`module exam.service.consumer {
  requires exam.service.api;
  uses service.api.Tool;
}`,
        fileName: "exam.service.consumer/module-info.java",
      },
      {
        source: String.raw`ServiceLoader<Tool> tools = ServiceLoader.load(Tool.class);
tools.forEach(tool -> System.out.println(tool.name()));`,
        fileName: "exam.service.consumer/Runner.java (fragment)",
      },
    ],
    options: [
      {
        text: "The consumer module must declare `uses service.api.Tool` to load that service through `ServiceLoader` from named-module code.",
        correct: true,
        rationale: "A named module's descriptor declares the service types it consumes; ServiceLoader enforces that caller relationship.",
      },
      {
        text: "`provider.internal` does not need to be exported to the consumer for ServiceLoader to instantiate the declared provider.",
        correct: true,
        rationale: "The provides directive establishes the service relationship without exposing the implementation package as an ordinary API.",
      },
      {
        text: "The consumer need not declare `requires exam.service.provider`; service binding can resolve providers without a direct implementation dependency.",
        correct: true,
        rationale: "Consumers depend on the service API, while the module system's service-binding phase locates matching resolved provider modules.",
      },
      {
        text: "The API module, rather than the consumer module, must declare `uses service.api.Tool` because it defines the interface.",
        rationale: "A uses directive belongs in each named module that invokes ServiceLoader for that service, not automatically in the defining API module.",
      },
      {
        text: "The provider module must export `provider.internal` or ServiceLoader throws `IllegalAccessException`.",
        rationale: "A modular provides declaration deliberately permits provider encapsulation; ordinary package export is not required for provider construction.",
      },
      {
        text: "ServiceLoader guarantees providers are iterated alphabetically by provider module name.",
        rationale: "Applications must not depend on a global alphabetical provider order; the service-loading contract does not provide that guarantee.",
      },
    ],
    explanation: "JPMS service loading decouples consumers from implementations. Consumers declare uses, providers declare provides, and implementation packages remain encapsulated. Resolution can bind providers without a consumer-to-provider requires edge.",
    verification: {
      outcome: "COMPILES",
      javacArgs: ["--module-source-path", "src"],
      files: {
        "src/exam.service.api/module-info.java": "module exam.service.api { exports service.api; }",
        "src/exam.service.api/service/api/Tool.java": "package service.api; public interface Tool { String name(); }",
        "src/exam.service.provider/module-info.java": "module exam.service.provider { requires exam.service.api; provides service.api.Tool with provider.internal.ToolImpl; }",
        "src/exam.service.provider/provider/internal/ToolImpl.java": "package provider.internal; public class ToolImpl implements service.api.Tool { public ToolImpl() {} public String name() { return \"impl\"; } }",
        "src/exam.service.consumer/module-info.java": "module exam.service.consumer { requires exam.service.api; uses service.api.Tool; }",
        "src/exam.service.consumer/consumer/Runner.java": "package consumer; import java.util.ServiceLoader; import service.api.Tool; class Runner { void run() { ServiceLoader.load(Tool.class).forEach(t -> System.out.println(t.name())); } }",
      },
    },
  }),
  defineQuestion({
    sequence: 104,
    topic: "localization",
    slug: "datetimeformatter-resolver-style-invalid-date",
    difficulty: 5,
    tags: ["DateTimeFormatter", "ResolverStyle", "parsing", "invalid-date"],
    prompt: "What is the exact output?",
    code: { source: resolverStylesSource, fileName: "Main.java" },
    options: [
      {
        text: "`STRICT:ERROR`, `SMART:2024-02-29`, and `LENIENT:2024-03-01`",
        correct: true,
        rationale: "Strict rejects February 30, smart clamps it to the last valid day of the leap-year month, and lenient carries the one-day overflow into March.",
      },
      {
        text: "All three styles reject the input because February never has 30 days.",
        rationale: "ResolverStyle changes how parsed field values are combined; SMART and LENIENT deliberately resolve some out-of-range date combinations.",
      },
      {
        text: "`STRICT:ERROR`, `SMART:2024-03-01`, and `LENIENT:2024-02-29`",
        rationale: "This reverses smart clamping and lenient arithmetic overflow behavior.",
      },
      {
        text: "`STRICT:2024-02-29`, `SMART:2024-02-29`, and `LENIENT:2024-03-01`",
        rationale: "Strict resolution does not adjust an invalid day-of-month; it fails instead.",
      },
      {
        text: "Compilation fails because resolver style can be set only on a localized formatter.",
        rationale: "Any DateTimeFormatter can be copied with a resolver style, including one created from an explicit pattern.",
      },
    ],
    explanation: "Parsing produces temporal fields and resolution turns those fields into a date. STRICT validates exactly, SMART applies domain-specific adjustments such as month-end clamping, and LENIENT performs overflow arithmetic.",
    verification: runs(
      resolverStylesSource,
      "STRICT:ERROR\nSMART:2024-02-29\nLENIENT:2024-03-01\n",
    ),
  }),
  defineQuestion({
    sequence: 105,
    topic: "localization",
    slug: "datetimeformatter-year-of-era-versus-proleptic-year",
    difficulty: 5,
    tags: ["DateTimeFormatter", "year-of-era", "proleptic-year", "strict-parsing"],
    prompt: "What is the exact output?",
    code: { source: yearPatternSource, fileName: "Main.java" },
    options: [
      {
        text: "`yyyy-MM-dd:STRICT:ERROR`, `uuuu-MM-dd:STRICT:2024-02-29`, then `yyyy-MM-dd:SMART:2024-02-29`",
        correct: true,
        rationale: "`yyyy` supplies year-of-era without an era under strict resolution, while `uuuu` supplies a complete proleptic year. Smart resolution defaults the missing era.",
      },
      {
        text: "All three lines end with `2024-02-29` because `yyyy` and `uuuu` are synonyms for positive years.",
        rationale: "They often format the same positive-year text, but they populate different temporal fields and differ during strict resolution.",
      },
      {
        text: "The first two lines succeed, while the SMART parse fails because smart mode rejects leap days.",
        rationale: "Leap day 2024 is valid, and SMART is not stricter than STRICT; the issue in the first parse is unresolved year-of-era.",
      },
      {
        text: "The `uuuu` parse fails because proleptic years may be used only for BCE dates.",
        rationale: "Proleptic year is the normal complete year field for both CE and BCE dates and is appropriate for strict ISO-style parsing.",
      },
      {
        text: "All parses compile but throw `UnsupportedTemporalTypeException` before printing.",
        rationale: "The failures from parsing or resolving invalid field combinations are DateTimeParseException, which the helper catches.",
      },
    ],
    explanation: "Pattern letters that render identical text can have different parse semantics. `y` is year-of-era and may need an era to resolve strictly; `u` is the signed proleptic year and directly supplies LocalDate's year.",
    verification: runs(
      yearPatternSource,
      "yyyy-MM-dd:STRICT:ERROR\nuuuu-MM-dd:STRICT:2024-02-29\nyyyy-MM-dd:SMART:2024-02-29\n",
    ),
  }),
  defineQuestion({
    sequence: 106,
    topic: "localization",
    slug: "dst-gap-duration-versus-period",
    difficulty: 5,
    tags: ["ZonedDateTime", "DST", "gap", "Duration", "Period"],
    prompt: "Using the standard Java 21 time-zone rules for Europe/Berlin, what is printed?",
    code: { source: dstGapSource, fileName: "Main.java" },
    options: [
      {
        text: "`2024-03-31T03:30:+02:00`, then `13:00`, then `12:00`",
        correct: true,
        rationale: "The nonexistent 02:30 is shifted through the one-hour gap. A 24-hour Duration follows the instant timeline, while a one-day Period preserves local time across the offset change.",
      },
      {
        text: "The first construction throws because 02:30 is not a valid local time in the zone.",
        rationale: "`LocalDateTime.atZone` resolves a gap by shifting the local date-time forward by the gap length rather than throwing.",
      },
      {
        text: "`2024-03-31T01:30:+01:00`, then `12:00`, then `13:00`",
        rationale: "Gap resolution moves forward, not backward, and Duration versus Period behavior is reversed in this choice.",
      },
      {
        text: "`2024-03-31T03:30:+02:00`, then `12:00`, then `12:00`",
        rationale: "Exactly 24 elapsed hours crosses the offset increase and therefore lands one hour later on the local clock.",
      },
      {
        text: "`2024-03-31T03:30:+01:00`, then `13:00`, then `12:00`",
        rationale: "After the spring transition, the valid offset at 03:30 in Berlin is +02:00.",
      },
    ],
    explanation: "ZonedDateTime resolves nonexistent local times using the zone transition. Timeline-based Duration adds elapsed seconds, while date-based Period operates on the local calendar and re-resolves the resulting local time.",
    verification: runs(
      dstGapSource,
      "2024-03-31T03:30:+02:00\n13:00\n12:00\n",
    ),
  }),
  defineQuestion({
    sequence: 107,
    topic: "localization",
    slug: "dst-overlap-earlier-and-later-offset",
    difficulty: 5,
    tags: ["ZonedDateTime", "DST", "overlap", "offset"],
    prompt: "Using the standard Java 21 time-zone rules for America/New_York, what is the exact output?",
    code: { source: dstOverlapSource, fileName: "Main.java" },
    options: [
      {
        text: "`-04:00`, `-05:00`, then `1`",
        correct: true,
        rationale: "The default overlap resolution selects the earlier offset, daylight time. Choosing the later offset represents the second 01:30, whose instant is one hour later.",
      },
      {
        text: "`-05:00`, `-04:00`, then `-1`",
        rationale: "`atZone` selects the earlier offset during an overlap, not the later standard-time offset.",
      },
      {
        text: "`-04:00`, `-05:00`, then `0`",
        rationale: "The local date-times are equal, but their offsets map them to instants separated by one elapsed hour.",
      },
      {
        text: "The `atZone` call throws because an overlap is ambiguous.",
        rationale: "The API resolves ambiguity with a documented default and offers explicit earlier/later offset adjustment methods.",
      },
      {
        text: "Both offsets are `-05:00` because `withLaterOffsetAtOverlap()` mutates the original object.",
        rationale: "ZonedDateTime is immutable, and the original `earlier` value retains its -04:00 offset.",
      },
    ],
    explanation: "A fall-back overlap maps one local time to two instants. ZonedDateTime chooses the earlier offset by default; withLaterOffsetAtOverlap creates a second immutable value representing the later occurrence.",
    verification: runs(dstOverlapSource, "-04:00\n-05:00\n1\n"),
  }),
  defineQuestion({
    sequence: 108,
    topic: "localization",
    slug: "locale-category-defaults-and-number-format",
    difficulty: 5,
    tags: ["Locale", "Locale.Category", "NumberFormat", "defaults"],
    prompt: "What is the exact output?",
    code: { source: localeCategorySource, fileName: "Main.java" },
    options: [
      {
        text: "`en_US`, `de_DE`, `ja_JP`, then `1.234,5`",
        correct: true,
        rationale: "Category-specific changes do not replace the base default returned by no-argument getDefault. NumberFormat uses the FORMAT category, which was set to Germany.",
      },
      {
        text: "`ja_JP`, `de_DE`, `ja_JP`, then `1.234,5`",
        rationale: "Changing the DISPLAY category does not overwrite the base default locale established as US.",
      },
      {
        text: "`en_US`, `de_DE`, `ja_JP`, then `1,234.5`",
        rationale: "The no-argument NumberFormat factory uses the FORMAT category rather than the base or DISPLAY locale.",
      },
      {
        text: "`de_DE`, `de_DE`, `ja_JP`, then `1.234,5`",
        rationale: "A category-specific setter changes only that category's default, not the locale returned by the no-argument getter.",
      },
      {
        text: "The second category setter resets FORMAT to Japan, so both category getters print `ja_JP`.",
        rationale: "FORMAT and DISPLAY are independent categories and retain their separately assigned locale values.",
      },
    ],
    explanation: "Locale maintains a base default plus independent FORMAT and DISPLAY defaults. Formatting factories consult FORMAT, user-facing locale-name services consult DISPLAY, and category setters do not rewrite the base default.",
    verification: runs(
      localeCategorySource,
      "en_US\nde_DE\nja_JP\n1.234,5\n",
    ),
  }),
  defineQuestion({
    sequence: 109,
    topic: "localization",
    slug: "resourcebundle-candidate-fallback-and-parent-inheritance",
    difficulty: 5,
    tags: ["ResourceBundle", "fallback", "inheritance", "Locale"],
    prompt: "`Messages_fr_CA` does not exist. Given these bundle classes and a US default locale, what is the exact output?",
    code: [
      { source: resourceBundleMainSource, fileName: "Main.java" },
      { source: resourceBundleRootSource, fileName: "Messages.java" },
      { source: resourceBundleFrenchSource, fileName: "Messages_fr.java" },
    ],
    options: [
      {
        text: "`fr`, `bonjour`, then `generic`",
        correct: true,
        rationale: "The requested candidate chain finds the French bundle. Its greeting overrides the root, while its missing currency key is inherited from the root parent.",
      },
      {
        text: "An exception is thrown because an exact `fr_CA` bundle is required.",
        rationale: "ResourceBundle searches progressively less specific candidates, so the existing `fr` bundle satisfies the request.",
      },
      {
        text: "`en_US`, `hello`, then `generic`",
        rationale: "Default-locale fallback is not used after the requested locale's candidate chain successfully finds the French bundle.",
      },
      {
        text: "`fr`, `bonjour`, followed by `MissingResourceException` for `currency`",
        rationale: "A bundle delegates missing keys to its parent, and the root bundle supplies `currency`.",
      },
      {
        text: "An exception is thrown because class-based bundles cannot inherit from a root bundle.",
        rationale: "ResourceBundle constructs a parent chain for matching class-based bundles just as it does for property-based candidates.",
      },
    ],
    explanation: "Bundle lookup first evaluates the requested locale's candidate chain. Finding `Messages_fr` prevents a detour through the US default candidates, and missing keys then delegate through the established parent chain to `Messages`.",
    verification: {
      outcome: "RUNS",
      mainClass: "Main",
      expectedOutput: "fr\nbonjour\ngeneric\n",
      files: {
        "Main.java": resourceBundleMainSource,
        "Messages.java": resourceBundleRootSource,
        "Messages_fr.java": resourceBundleFrenchSource,
      },
    },
  }),
];
