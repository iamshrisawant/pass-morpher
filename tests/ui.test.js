var failures = 0;
function check(cond, msg) {
  if (cond) { print("PASS " + msg); } else { failures++; print("FAIL " + msg); }
}

init();
check(state.presets[0].groups[0].join("") === "s$5", "legacy localStorage preset migrated to groups");
check(registry.preset.children.length === 1, "preset select filled");
check(registry["preset-rules"].children.length === 1, "group rows rendered");

registry["preset-new"].click();
check(registry.preset.children.length === 2, "new preset appears in select");
check(registry["preset-rules"].children.length === 1, "new preset has one group row");

registry["preset-add-rule"].click();
check(registry["preset-rules"].children.length === 2, "add group re-renders");

var groupInput = registry["preset-rules"].children[0].children[0];
groupInput.value = "x, X, 8";
groupInput.dispatch("input");
var active = state.presets.find(function (p) { return p.id === state.presetId; });
check(JSON.stringify(active.groups[0]) === JSON.stringify(["x", "X", "8"]), "editing a group updates state");

registry.base.value = "xylophone apples";
registry.base.dispatch("input");
check(registry.results.children.length > 0, "result rows rendered");
check(registry.warning.hidden === true, "no warning for a normal phrase");

var row = registry.results.children[0];
var top = row.children[0];
var meta = row.children[1];
var editBtn = top.children[2];
var labelBefore = meta.children[0].children[1].textContent;
check(editBtn.textContent === "Edit", "edit button rendered");
editBtn.click();
var editInput = top.children[0];
check(editInput.tagName === "input" && editBtn.textContent === "Done", "edit swaps in an input");
editInput.value = "Xy10ph0ne-App1es!";
editInput.dispatch("input");
var status = meta.children[2];
check(status.hidden === false && status.textContent === "Meets policy", "policy status updates while editing");
check(meta.children[0].children[1].textContent !== labelBefore, "strength updates while editing");
editBtn.click();
check(top.children[0].tagName === "code" && top.children[0].textContent === "Xy10ph0ne-App1es!", "edited password kept after done");
check(status.textContent === "Meets policy", "policy status persists after done");

registry.base.value = "";
registry.base.dispatch("input");
check(registry.results.children.length === 0, "empty input clears results");
check(registry.empty.hidden === false, "empty hint shown");

registry["tab-policies"].click();
check(registry["pane-policies"].hidden === false && registry["pane-presets"].hidden === true, "tab switch works");

var rulesBefore = registry["policy-rules"].children.length;
registry["policy-add-rule"].click();
check(registry["policy-rules"].children.length === rulesBefore + 1, "add policy rule re-renders");

registry["policy-name"].value = "Renamed policy";
registry["policy-name"].dispatch("input");
check(registry.policy.children[registry.policy.children.length - 1].textContent === "Renamed policy", "policy rename updates select");

check(JSON.parse(stored["pass-morpher.v1"]).presets.length === 2, "state persisted under the storage key");

registry["restore-defaults"].click();
check(state.presets.length === 5, "restore defaults adds builtin presets");
check(state.policies.length === 2, "restore defaults adds builtin policies");
check(registry.preset.value === "preset-visual", "restore defaults selects the default preset");
check(JSON.parse(stored["pass-morpher.v1"]).presets.length === 5, "restored defaults persisted");

print(failures ? ("FAILURES: " + failures) : "ALL UI TESTS PASSED");
