var stored = {};
stored["passforge.v1"] = JSON.stringify({
  presets: [{ id: "legacy", name: "legacy preset", rules: [{ from: "s", to: "$5" }] }],
  policies: [{ id: "legacy-pol", name: "legacy policy", rules: [] }],
  presetId: "legacy",
  policyId: "legacy-pol"
});

var localStorage = {
  getItem: function (k) { return stored[k] || null; },
  setItem: function (k, v) { stored[k] = String(v); }
};
var setTimeout = function (fn) { fn(); return 0; };
var clearTimeout = function () {};

function FakeEl(tag) {
  this.tagName = tag;
  this.children = [];
  this.listeners = {};
  this.value = "";
  this.textContent = "";
  this.hidden = false;
  this.disabled = false;
  this.style = {};
  this.attributes = {};
  this.className = "";
  this.files = [];
  this.parentNode = null;
  this.classList = { toggle: function () {} };
}
FakeEl.prototype.addEventListener = function (type, fn) {
  (this.listeners[type] = this.listeners[type] || []).push(fn);
};
FakeEl.prototype.append = function () {
  for (var i = 0; i < arguments.length; i++) {
    arguments[i].parentNode = this;
    this.children.push(arguments[i]);
  }
};
FakeEl.prototype.appendChild = function (child) { child.parentNode = this; this.children.push(child); return child; };
FakeEl.prototype.replaceWith = function (el) {
  var parent = this.parentNode;
  if (!parent) return;
  var index = parent.children.indexOf(this);
  if (index !== -1) parent.children[index] = el;
  el.parentNode = parent;
};
FakeEl.prototype.setAttribute = function (k, v) { this.attributes[k] = v; };
FakeEl.prototype.click = function () { this.dispatch("click"); };
FakeEl.prototype.focus = function () {};
FakeEl.prototype.select = function () {};
FakeEl.prototype.remove = function () {};
FakeEl.prototype.dispatch = function (type) {
  var ev = {};
  (this.listeners[type] || []).forEach(function (fn) { fn(ev); });
};
Object.defineProperty(FakeEl.prototype, "innerHTML", {
  get: function () { return this._innerHTML || ""; },
  set: function (v) { this._innerHTML = v; if (v === "") this.children = []; }
});

var registry = {};
var document = {
  getElementById: function (id) {
    if (!registry[id]) registry[id] = new FakeEl("div");
    return registry[id];
  },
  createElement: function (tag) { return new FakeEl(tag); },
  body: new FakeEl("body"),
  execCommand: function () { return true; }
};
var navigator = {
  clipboard: { writeText: function () { return { then: function (x) { x(); } }; } }
};
