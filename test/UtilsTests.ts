import { assert } from "chai";
import { FakeLogger } from "./helpers/fakes";
import { LoggerWrapper, toMessage } from "#lib/ConfigCatLogger";
import { FetchError } from "#lib/ConfigFetcher";
import { errorToString, formatStringList, getWeakRefStub, LazyString, numberToCanonicalString, parseFloatStrict, parseIntStrict, utf8Encode } from "#lib/Utils";

describe("Utils", () => {
  it("WeakRef fallback should work", () => {
    const weakRefStub = getWeakRefStub() as WeakRefConstructor;

    const obj: {} | null = {};
    const objWeakRef = new weakRefStub(obj);

    assert.strictEqual(objWeakRef.deref(), obj);
  });

  for (const [input, expectedOutput] of <[string, number[]][]>[
    ["", []],
    [" ", [0x20]],
    ["<a ~ \x85 \u076b \u0812 \ufffe \u{1f4a9}>", [0x3C, 0x61, 0x20, 0x7E, 0x20, 0xC2, 0x85, 0x20, 0xDD, 0xAB, 0x20, 0xE0, 0xA0, 0x92, 0x20, 0xEF, 0xBF, 0xBE, 0x20, 0xF0, 0x9F, 0x92, 0xA9, 0x3E]],
  ]) {
    it(`utf8encode - input: ${input}`, () => {
      const actualOutput = utf8Encode(input);
      // eslint-disable-next-line @typescript-eslint/no-misused-spread
      assert.deepEqual([...actualOutput].map(ch => ch.charCodeAt(0)), expectedOutput);
    });
  }

  for (const [input, expectedOutput] of <[number, string][]>[
    /* eslint-disable no-loss-of-precision */
    // Zero values
    [0.0, "0"], // verifies that positive zero is handled consistently
    [-0.0, "0"], // verifies the sign handling of negative zero (formatted to "-0" by .NET"s built-in conversion)
    // Regular decimals
    [1.0, "1"],
    [-1.0, "-1"],
    [0.1, "0.1"], // verifies the typical non-binary-exact decimal
    [-0.1, "-0.1"],
    [0.1 + 0.2, "0.30000000000000004"],
    [1.5, "1.5"], // verifies simple decimal with a fractional part
    [3.141592653589793, "3.141592653589793"], // verifies a high-precision constant
    [0.3000000000000009, "0.3000000000000009"],
    [0.87090686143883822, "0.8709068614388382"],
    [0.87090686143883822, "0.8709068614388382"],
    // Integers / large numbers
    [1e15, "1000000000000000"], // verifies the boundary near the fixed-point / scientific notation switch
    [1.0e+100, "1e+100"],
    // Small numbers
    [2.2250738585072014e-308, "2.2250738585072014e-308"], // smallest positive normal double
    [Number.MIN_VALUE, "5e-324"], // smallest positive subnormal double
    [-1.4681480238887838e-6, "-0.0000014681480238887838"], // produces the longest string possible
    // Scientific-notation boundaries
    [0.999999999999999e-6, "9.99999999999999e-7"],
    [-0.999999999999999e-6, "-9.99999999999999e-7"],
    [0.9999999999999999e-6, "0.000001"],
    [-0.9999999999999999e-6, "-0.000001"],
    [0.9999999999999999e21, "999999999999999900000"],
    [-0.9999999999999999e21, "-999999999999999900000"],
    [1e21, "1e+21"],
    [-1e21, "-1e+21"],
    [123456789012345680000.0, "123456789012345680000"],
    [1e-7, "1e-7"],
    [-1.5e-7, "-1.5e-7"],
    [-0.000001, "-0.000001"],
    [1.2345e25, "1.2345e+25"],
    [100.0, "100"],
    [0.99999999999999999e21, "1e+21"],
    [-0.99999999999999999e21, "-1e+21"],
    // Rounding edge cases
    [1.000000000000000056e-01, "0.1"],
    [-1.000000000000000056e-01, "-0.1"],
    [1.199999999999999956e+00, "1.2"],
    [-1.199999999999999956e+00, "-1.2"],
    [1.229999999999999982e+00, "1.23"],
    [-1.229999999999999982e+00, "-1.23"],
    [1.233999999999999986e+00, "1.234"],
    [-1.233999999999999986e+00, "-1.234"],
    [1.234499999999999931e+00, "1.2345"],
    [-1.234499999999999931e+00, "-1.2345"],
    [1.002000000000000028e+02, "100.2"],
    [-1.002000000000000028e+02, "-100.2"],
    [1.030000000000000000e+05, "103000"],
    [-1.030000000000000000e+05, "-103000"],
    [1.003001000000000005e+02, "100.3001"],
    [-1.003001000000000005e+02, "-100.3001"],
    // Extremes
    [Number.MAX_VALUE, "1.7976931348623157e+308"], // maximum finite value
    [-Number.MAX_VALUE, "-1.7976931348623157e+308"], // negative maximum finite value
    // Round-trip sensitive values
    [0.6822871999174, "0.6822871999174"], // classic .NET Framework "R" bug value
    [2.9802322387695312e-8, "2.9802322387695312e-8"], // 2^-25, .NET 9, early .NET 10 regression value
    // Special values
    [NaN, "NaN"],
    [Number.POSITIVE_INFINITY, "Infinity"],
    [Number.NEGATIVE_INFINITY, "-Infinity"],
    /* eslint-enable no-loss-of-precision */
  ]) {
    it(`numberToCanonicalString - input: ${input}`, () => {
      const actualOutput = numberToCanonicalString(input);
      assert.isString(actualOutput);
      assert.strictEqual(actualOutput, expectedOutput);
    });
  }

  for (const [input, expectedOutput] of <[string, number][]>[
    ["", NaN],
    [" ", NaN],
    ["NaN", NaN],
    ["Infinity", Infinity],
    ["+Infinity", Infinity],
    ["-Infinity", -Infinity],
    ["1", 1],
    ["1 ", 1],
    [" 1", 1],
    [" 1 ", 1],
    ["0x1", NaN],
    [" 0x1", NaN],
    ["+0x1", NaN],
    ["-0x1", NaN],
    ["1f", NaN],
    ["1e", NaN],
    ["0+", NaN],
    ["0-", NaN],
    ["2023.11.13", NaN],
    ["0", 0],
    ["-0", 0],
    ["+0", 0],
    ["0e+1", 0],
    ["0E+1", 0],
    ["1234567890", 1234567890],
    ["1234567890.0", 1234567890],
    ["1234567890e0", 1234567890],
    [".1234567890", 0.1234567890],
    ["+.1234567890", 0.1234567890],
    ["-.1234567890", -0.1234567890],
    ["+0.123e-3", 0.000123],
    ["+0.123E-3", 0.000123],
    ["-0.123e+3", -123],
    ["-0.123E+3", -123],
  ]) {
    it(`parseFloatStrict - input: ${input}`, () => {
      const actualOutput = parseFloatStrict(input);
      assert.isNumber(actualOutput);
      if (isNaN(expectedOutput)) {
        assert.isNaN(actualOutput);
      } else {
        assert.strictEqual(actualOutput, expectedOutput);
      }
    });
  }

  for (const [input, expectedOutput] of <[string, number][]>[
    ["", NaN],
    [" ", NaN],
    ["NaN", NaN],
    ["Infinity", NaN],
    ["+Infinity", NaN],
    ["-Infinity", -NaN],
    ["1", 1],
    ["1 ", 1],
    [" 1", 1],
    [" 1 ", 1],
    ["0x1", NaN],
    [" 0x1", NaN],
    ["+0x1", NaN],
    ["-0x1", NaN],
    ["1f", NaN],
    ["1e", NaN],
    ["0+", NaN],
    ["0-", NaN],
    ["2023.11.13", NaN],
    ["0", 0],
    ["-0", 0],
    ["+0", 0],
    ["0e+1", NaN],
    ["0E+1", NaN],
    ["1234567890", 1234567890],
    ["1234567890.0", NaN],
    ["1234567890e0", NaN],
    [".1234567890", NaN],
    ["+.1234567890", NaN],
    ["-.1234567890", NaN],
    ["+0.123e-3", NaN],
    ["+0.123E-3", NaN],
    ["-0.123e+3", NaN],
    ["-0.123E+3", NaN],
    ["9007199254740991", Number.MAX_SAFE_INTEGER],
    ["9007199254740992", NaN],
    ["-9007199254740991", Number.MIN_SAFE_INTEGER],
    ["-9007199254740992", NaN],
  ]) {
    it(`parseIntStrict - input: ${input}`, () => {
      const actualOutput = parseIntStrict(input);
      assert.isNumber(actualOutput);
      if (isNaN(expectedOutput)) {
        assert.isNaN(actualOutput);
      } else {
        assert.strictEqual(actualOutput, expectedOutput);
      }
    });
  }

  for (const [items, maxLength, addOmittedItemsText, separator, expectedOutput] of <[string[], number, boolean, string | undefined, string][]>[
    [[], 0, false, void 0, ""],
    [[], 1, true, void 0, ""],
    [["a"], 0, false, void 0, "'a'"],
    [["a"], 1, true, void 0, "'a'"],
    [["a"], 1, true, " -> ", "'a'"],
    [["a", "b", "c"], 0, false, void 0, "'a', 'b', 'c'"],
    [["a", "b", "c"], 3, false, void 0, "'a', 'b', 'c'"],
    [["a", "b", "c"], 2, false, void 0, "'a', 'b'"],
    [["a", "b", "c"], 2, true, void 0, "'a', 'b', ...1 item(s) omitted"],
    [["a", "b", "c"], 0, true, " -> ", "'a' -> 'b' -> 'c'"],
  ]) {
    it(`formatStringList - items: ${items} | maxLength: ${maxLength} | addOmittedItemsText: ${addOmittedItemsText}`, () => {
      const actualOutput = formatStringList(items, maxLength, addOmittedItemsText ? count => `, ...${count} item(s) omitted` : void 0, separator);
      assert.strictEqual(actualOutput, expectedOutput);
    });
  }

  it("errorToString - basic error without stack trace", () => {
    const message = "Something went wrong.";
    try {
      throw new FetchError("failure", message);
    } catch (err) {
      const expected = `${FetchError.name}: Request failed due to a network or protocol error. ${message}`;
      const actual = errorToString(err);
      assert.equal(actual, expected);
    }
  });

  it("errorToString - basic error with stack trace", () => {
    const message = "Something went wrong.";
    try {
      throw new FetchError("failure", message);
    } catch (err) {
      const expectedMessage = `${FetchError.name}: Request failed due to a network or protocol error. ${message}`;
      const actualLines = errorToString(err, true).split("\n");
      assert.equal(actualLines[0], expectedMessage);
      const stackTrace = actualLines.slice(1);
      assert.isNotEmpty(stackTrace);
      assert.isTrue(stackTrace.every(line => line.startsWith("    at ")));
    }
  });

  it("errorToString - aggregate error without stack trace", function() {
    if (typeof AggregateError === "undefined") {
      this.skip();
    }

    const message1 = "Something went wrong.";
    const message2 = "Aggregated error.";
    const message3 = "Another error.";

    let error1: Error, error2: Error, innerAggregateError: Error, fetchError: Error;
    try { throw Error(); } catch (err) { error1 = err as Error; }
    try { throw message3; } catch (err) { error2 = err as Error; }
    try { throw AggregateError([error1, error2], message2); } catch (err) { innerAggregateError = err as Error; }
    try { throw new FetchError("failure", message1); } catch (err) { fetchError = err as Error; }

    try {
      throw AggregateError([innerAggregateError, fetchError]);
    } catch (err) {
      const expected = AggregateError.name + "\n"
        + `--> ${AggregateError.name}: ${message2}\n`
        + `    --> ${Error.name}\n`
        + `    --> ${message3}\n`
        + `--> ${FetchError.name}: Request failed due to a network or protocol error. ${message1}`;

      const actual = errorToString(err);
      assert.equal(actual, expected);
    }
  });

  it("errorToString - aggregate error with stack trace", function() {
    if (typeof AggregateError === "undefined") {
      this.skip();
    }

    const message1 = "Something went wrong.";
    const message2 = "Aggregated error.";
    const message3 = "Another error.";

    let error1: Error, error2: Error, innerAggregateError: Error, fetchError: Error;
    try { throw Error(); } catch (err) { error1 = err as Error; }
    try { throw message3; } catch (err) { error2 = err as Error; }
    try { throw AggregateError([error1, error2], message2); } catch (err) { innerAggregateError = err as Error; }
    try { throw new FetchError("failure", message1); } catch (err) { fetchError = err as Error; }

    try {
      throw AggregateError([innerAggregateError, fetchError]);
    } catch (err) {
      const expectedMessages = [
        AggregateError.name,
        `--> ${AggregateError.name}: ${message2}`,
        `    --> ${Error.name}`,
        `    --> ${message3}`,
        `--> ${FetchError.name}: Request failed due to a network or protocol error. ${message1}`,
      ];
      const actualLines = errorToString(err, true).split("\n");
      assert.equal(actualLines[0], expectedMessages[0]);

      let expectedMessageIndex = 1;
      let requireStackTraceLine = true;
      for (const actualLine of actualLines.slice(1)) {
        if (!requireStackTraceLine && actualLine === expectedMessages[expectedMessageIndex]) {
          expectedMessageIndex++;
          requireStackTraceLine = expectedMessageIndex !== 4;
        } else {
          const indent =
            expectedMessageIndex === 1 ? ""
            : expectedMessageIndex === 2 || expectedMessageIndex === 5 ? "    "
            : "        ";
          assert.isTrue(actualLine.startsWith(indent + "    at "), "Line: " + actualLine);
          requireStackTraceLine = false;
        }
      }
      assert.strictEqual(expectedMessageIndex, expectedMessages.length);
    }
  });

  it("LazyString", () => {
    const loggerWrapper = new LoggerWrapper(new FakeLogger());
    const availableKeys = new LazyString(void 0, () => formatStringList(["flag1", "flag2"]));
    const message = toMessage(loggerWrapper.settingEvaluationFailedDueToMissingKey("flag", "defaultValue", false, availableKeys));

    assert.isFunction(availableKeys["factoryOrValue"]);
    assert.instanceOf(message, LazyString);
    assert.isFunction(message["factoryOrValue"]);
    assert.isDefined(message["state"]);

    const expectedMessage = "Failed to evaluate setting 'flag' (the key was not found in config JSON). "
      + "Returning the `defaultValue` parameter that you specified in your application: 'false'. "
      + "Available keys: ['flag1', 'flag2'].";
    const actualMessage = message.toString();
    assert.strictEqual(actualMessage, expectedMessage);

    assert.isString(availableKeys["factoryOrValue"]);
    assert.instanceOf(message, LazyString);
    assert.isString(message["factoryOrValue"]);
    assert.isUndefined(message["state"]);

    assert.strictEqual(message.toString(), expectedMessage);
  });
});
