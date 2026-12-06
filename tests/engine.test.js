var failures = 0;
function assert(cond, msg) {
  if (cond) { print("PASS " + msg); } else { failures++; print("FAIL " + msg); }
}

var visual = BUILTIN_PRESETS[0];
var leet = BUILTIN_PRESETS[1];
var generic = BUILTIN_POLICIES[0];

var sub = substitute("s", visual.groups, "all", new Set());
assert(sub.text === "$", "s prefers $ (got " + sub.text + ")");
sub = substitute("s", visual.groups, "all", new Set(["$"]));
assert(sub.text === "5", "s falls back to 5 when $ is banned (got " + sub.text + ")");
sub = substitute("s", visual.groups, "all", new Set(["$", "5"]));
assert(sub.text === "S", "s falls back to S when $ and 5 are banned (got " + sub.text + ")");
sub = substitute("Iil", visual.groups, "all", new Set());
assert(sub.text === "1!1", "I maps to 1 while i maps to ! (got " + sub.text + ")");
sub = substitute("eb", visual.groups, "all", new Set());
assert(sub.text === "66", "e and b both map to 6 (got " + sub.text + ")");
sub = substitute("@01$", visual.groups, "all", new Set());
assert(sub.text === "@01$" && sub.applied.length === 0, "never substitutes downward (got " + sub.text + ")");

var out = generate("blue tiger coffee", visual, generic);
assert(out.results.length === 5, "five results for a normal phrase (got " + out.results.length + ")");
for (var i = 0; i < out.results.length; i++) {
  var r = out.results[i];
  assert(r.password.length >= 12, "min length: " + r.password);
  assert(/[A-Z]/.test(r.password), "has upper: " + r.password);
  assert(/[a-z]/.test(r.password), "has lower: " + r.password);
  assert(/[0-9]/.test(r.password), "has digit: " + r.password);
  assert(/[^A-Za-z0-9]/.test(r.password), "has symbol: " + r.password);
  assert(r.password !== "blue tiger coffee", "not pass-through: " + r.password);
}

var again = generate("blue tiger coffee", visual, generic);
assert(JSON.stringify(out) === JSON.stringify(again), "deterministic output");

var migrated = sanitizePreset({ id: "old", name: "legacy", rules: [{ from: "s", to: "$5" }] });
assert(JSON.stringify(migrated.groups) === JSON.stringify([["s", "$", "5"]]), "old rule presets migrate to groups");

var roundtrip = sanitizePreset(JSON.parse(JSON.stringify(visual)));
assert(roundtrip.groups.length === visual.groups.length && roundtrip.groups[3].join("") === "sS5$", "group presets roundtrip");

assert(sanitizePreset({ name: "bad", groups: "nope" }) === null, "malformed preset JSON rejected");
var messy = sanitizePreset({ name: "messy", groups: [null, ["a"], ["s", 5, "$"], { evil: true }] });
assert(messy.groups.length === 1 && messy.groups[0].join("") === "s5$", "invalid group entries dropped and members coerced");
var policy = sanitizePolicy({ name: "bad", rules: [{ type: "evil" }, { type: "minLength", value: "12" }, { type: "mustContain", value: "digit" }] });
assert(policy.rules.length === 2 && policy.rules[0].value === 12, "unknown policy rules dropped and values coerced");

var unnamed = sanitizePreset({ name: "  ", groups: [["a", "@"]] });
assert(unnamed && unnamed.name === "Untitled", "unnamed preset kept as Untitled");
var unnamedPolicy = sanitizePolicy({ name: "", rules: [{ type: "minLength", value: 8 }] });
assert(unnamedPolicy && unnamedPolicy.name === "Untitled", "unnamed policy kept as Untitled");

var noDollar = generate("sphinx stone", visual, { id: "p", name: "nodollar", rules: [{ type: "bannedChars", value: "$" }] });
assert(noDollar.results.length > 0 && noDollar.results.every(function (res) { return res.password.indexOf("$") === -1; }), "banned $ is avoided");

var empty = generate("   ", visual, generic);
assert(empty.results.length === 0 && empty.warning === "", "empty input is quiet");

var noMatch = generate("!!!", visual, generic);
assert(noMatch.results.length === 0 && /doesn't change any characters/.test(noMatch.warning), "preset with no matches warns");

var tiny = generate("blue tiger coffee", visual, { id: "p", name: "tiny", rules: [{ type: "maxLength", value: 5 }] });
assert(tiny.results.length === 0 && /maximum/.test(tiny.warning), "too-long base warns about maximum");

var contradictory = generate("blue tiger coffee", visual, { id: "p", name: "bad", rules: [{ type: "minLength", value: 20 }, { type: "maxLength", value: 10 }] });
assert(contradictory.results.length === 0 && /contradictory/.test(contradictory.warning), "contradictory policy warns");

var impossible = generate("blue tiger coffee", visual, { id: "p", name: "imp", rules: [{ type: "mustContain", value: "digit" }, { type: "bannedChars", value: "0123456789" }] });
assert(impossible.results.length === 0 && /fully banned/.test(impossible.warning), "impossible class warns");

var bannedSpace = generate("blue tiger coffee", visual, { id: "p", name: "nospace", rules: [{ type: "bannedChars", value: " " }] });
assert(bannedSpace.results.length > 0 && bannedSpace.results.every(function (res) { return res.password.indexOf(" ") === -1; }), "banned space is avoided");

var pass = generate("correct horse battery staple", leet, generic);
var words = pass.results.map(function (res) { return res.password; });
assert(new Set(words).size === words.length, "results are unique");

var unicode = generate("café münchen", visual, generic);
assert(unicode.results.length > 0, "unicode phrase generates");

var digitPolicy = { id: "p", name: "digit", rules: [{ type: "mustContain", value: "digit" }] };
var noZero = generate("sunny beach", visual, digitPolicy);
assert(noZero.results.length > 0 && noZero.results.every(function (res) { return res.hint.indexOf('added "0"') === -1; }), "no trailing 0 when the phrase can produce digits");
var counted = generate("a crunchy yam", visual, digitPolicy);
assert(counted.results.length > 0 && counted.results.every(function (res) { return res.hint.indexOf('added "3"') !== -1; }), "digit fallback uses the word count");

print(failures ? ("FAILURES: " + failures) : "ALL TESTS PASSED");
