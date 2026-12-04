import test from "node:test";
import assert from "node:assert/strict";
const { EventTarget, Event } = globalThis;

class Element extends EventTarget {
  value = "";
  textContent = "";
  innerHTML = "";
  style = {};
  dataset = {};
  classList = { toggle() {}, add() {}, remove() {} };
  children = new Map();
  querySelectorAll() { return []; }
  querySelector(selector) {
    if (!this.children.has(selector)) this.children.set(selector, new Element());
    return this.children.get(selector);
  }
  appendChild() {}
  remove() {}
}
const elements = new Map();
globalThis.document = Object.assign(new EventTarget(), {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  },
  querySelectorAll: () => [],
  createElement: () => new Element(),
});
globalThis.CustomEvent ||= class CustomEvent extends Event {
  constructor(type, options = {}) { super(type); this.detail = options.detail; }
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.prompt = () => null;
let invoke;
globalThis.window = { __TAURI__: { core: { invoke: (...args) => invoke(...args) } } };
const { state } = await import("../src/js/state.js");
const { saveFlowSource, ensureCurrentFlowSaved, saveCurrentFlowAs, renderFlowList } = await import("../src/js/flows.js");
const { parseYaml, walkSteps } = await import("../src/js/yaml.js");
const { snapshotSource, resetHistory, undoEdit } = await import("../src/js/editor/history.js");

const el = (id) => globalThis.document.getElementById(id);
const flowSource = (id, name = id, nested = false) => `apiVersion: lumorpa.io/v1
kind: Flow
metadata:
  id: ${id}
${name === null ? "" : `  name: ${name}\n`}  description: ${id} description
  tags: [${id}]
spec:
  steps:
    - { id: log, action: control.log, with: { message: ${id} } }
${nested ? "    - id: branch\n      action: control.if\n      with: { cond: true }\n      do:\n        - { id: child, action: control.log }\n" : ""}`;
const summary = (path, source, kind = "user") => {
  const ast = parseYaml(source);
  let stepCount = 0;
  walkSteps(ast.spec.steps, () => stepCount++);
  return { path, fileName: path.split("/").pop(), ...ast.metadata, inputs: [], outputs: [], stepCount, valid: true, error: null, source: kind };
};
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

function mount(context, kind = "user") {
  context.mock.method(globalThis, "setTimeout", () => 0);
  elements.clear();
  const from = `/flows/${kind}-original.yaml`, to = `/flows/${kind}-copy.yaml`;
  const original = flowSource("original", "Original name");
  const edited = flowSource("renamed", "Renamed flow", true);
  const disk = new Map([[from, original]]);
  const calls = [];
  const flow = summary(from, original, kind);
  Object.assign(state, {
    flowPath: from, flow, examples: [flow], source: original, savedSource: original,
    ast: parseYaml(original), viewMode: "code", selectedStepPath: [0], selectedStepId: "log",
    selectedStepPaths: new Set(["0"]), graphLayouts: { [from]: { "id:log": { x: 100, y: 200 } } },
    breakpoints: new Set(["log"]), activeRun: { id: "existing-run" }, activeRunSteps: [{ id: "log" }],
    liveRunProgress: { runId: "existing-run" }, activeArtifacts: [{ id: "artifact" }],
    runInFlight: false, debugRunId: "debug-run", debugPausedAt: "log", draftController: null,
    orphanDraftPath: null, schemaCache: new Map([["control.log", {}]]),
  });
  el("flowTitle").textContent = flow.name;
  el("flowSubtitle").textContent = "original subtitle";
  el("inputsJson").value = '{"operator":"retained"}';
  renderFlowList();
  resetHistory();
  snapshotSource("rename flow");
  state.source = edited;
  state.ast = parseYaml(edited);
  const host = async (command, args) => {
    calls.push(command);
    if (command === "save_flow_source") { disk.set(args.path, args.source); return; }
    if (command === "save_flow_as") { disk.set(to, args.source); return to; }
    if (command === "duplicate_flow") { disk.set(to, disk.get(args.path)); return to; }
    if (command === "graph_layout_read") return { writable: false };
    if (command === "list_flow_library") return [...disk].map(([path, source]) => summary(path, source, path === from ? kind : "user"));
    throw new Error(`unexpected command ${command}`);
  };
  invoke = host;
  return { from, to, original, edited, flow, disk, calls, host };
}

function assertRenamed(path, name = "Renamed flow", id = "renamed") {
  assert.equal(state.flow.name ?? null, name);
  assert.equal(state.flow.id, id);
  assert.equal(el("flowTitle").textContent, name || id);
  assert.equal(el("flowConfigName").textContent, name || id);
  assert.equal(state.examples.find((flow) => flow.path === path)?.id, id);
  assert.match(el("flowList").innerHTML, new RegExp(name || id));
}

test("manual save refreshes metadata surfaces while preserving editor and execution state", async (context) => {
  const ui = mount(context);
  const retained = Object.fromEntries(["ast", "selectedStepPath", "selectedStepPaths", "graphLayouts", "activeRun", "activeRunSteps", "liveRunProgress", "activeArtifacts", "breakpoints"].map((key) => [key, state[key]]));
  await saveFlowSource();
  assertRenamed(ui.from);
  assert.equal(state.flow.description, "renamed description");
  assert.deepEqual(state.flow.tags, ["renamed"]);
  assert.equal(state.flow.stepCount, 3);
  assert.match(el("flowSubtitle").textContent, /我的流程 · user-original.yaml · 3 步/);
  assert.match(el("flowConfigMeta").textContent, /3 步/);
  for (const [key, value] of Object.entries(retained)) assert.equal(state[key], value, `${key} must be preserved`);
  assert.equal(el("inputsJson").value, '{"operator":"retained"}');
  assert.equal(state.source, ui.edited);
  assert.equal(state.savedSource, ui.edited);
  assert.equal(state.selectedStepId, "log");
  assert.equal(state.debugRunId, "debug-run");
  assert.equal(undoEdit(), true, "saving must preserve undo history");
  assert.equal(state.source, ui.original);
});

test("automatic save before execution refreshes names and removes the previous name when only id remains", async (context) => {
  const ui = mount(context);
  state.source = flowSource("id-only", null);
  await ensureCurrentFlowSaved();
  assertRenamed(ui.from, null, "id-only");
  assert.equal(state.flow.stepCount, 1);
  assert.equal(state.savedSource, state.source);
  assert.deepEqual(ui.calls, ["save_flow_source"]);
});

test("a delayed save publishes its disk snapshot without replacing newer editor content", async (context) => {
  const ui = mount(context);
  const write = deferred();
  invoke = async (command, args) => { if (command === "save_flow_source") await write.promise; return ui.host(command, args); };
  const saving = saveFlowSource();
  const newer = flowSource("latest", "Latest edit");
  state.source = newer;
  state.ast = parseYaml(newer);
  const latestAst = state.ast;
  write.resolve();
  await saving;
  assertRenamed(ui.from);
  assert.equal(state.source, newer);
  assert.equal(state.ast, latestAst);
  assert.equal(state.savedSource, ui.edited);
  assert.notEqual(state.source, state.savedSource);
  await ensureCurrentFlowSaved();
  assertRenamed(ui.from, "Latest edit", "latest");
});

test("a delayed save updates its library entry without changing a different active document", async (context) => {
  const ui = mount(context);
  const write = deferred();
  invoke = async (command, args) => { if (command === "save_flow_source") await write.promise; return ui.host(command, args); };
  const saving = saveFlowSource();
  const otherPath = "/flows/other.yaml", otherSource = flowSource("other", "Other flow");
  const otherFlow = summary(otherPath, otherSource);
  Object.assign(state, { flowPath: otherPath, flow: otherFlow, source: otherSource, savedSource: otherSource, ast: parseYaml(otherSource) });
  state.examples.push(otherFlow);
  el("flowTitle").textContent = "Other flow";
  renderFlowList();
  write.resolve();
  await saving;
  assert.equal(state.examples.find((flow) => flow.path === ui.from).name, "Renamed flow");
  assert.equal(state.flow, otherFlow);
  assert.equal(state.source, otherSource);
  assert.equal(state.savedSource, otherSource);
  assert.equal(el("flowTitle").textContent, "Other flow");
  assert.equal(el("flowConfigName").textContent, "Other flow");
});

test("overlapping saves publish metadata in disk write order and retain the newest name", async (context) => {
  const ui = mount(context);
  const write = deferred();
  let writes = 0;
  invoke = async (command, args) => {
    if (command === "save_flow_source" && ++writes === 1) await write.promise;
    return ui.host(command, args);
  };
  const first = ensureCurrentFlowSaved();
  state.source = flowSource("latest", "Latest edit");
  const latestSource = state.source;
  const second = ensureCurrentFlowSaved();
  assert.equal(writes, 1, "a queued save must wait for the previous disk write");
  write.resolve();
  await Promise.all([first, second]);
  assertRenamed(ui.from, "Latest edit", "latest");
  assert.equal(ui.disk.get(ui.from), latestSource);
  assert.equal(state.savedSource, latestSource);
});

test("save as refreshes the copied document metadata and retains the original library entry", async (context) => {
  const ui = mount(context);
  context.mock.method(globalThis, "prompt", () => "copy");
  await saveCurrentFlowAs();
  assert.equal(state.flowPath, ui.to);
  assertRenamed(ui.to);
  assert.match(el("flowSubtitle").textContent, /我的流程 · user-copy.yaml · 3 步/);
  assert.equal(state.examples.find((flow) => flow.path === ui.from).name, "Original name");
  assert.equal(ui.disk.get(ui.from), ui.original);
  assert.equal(state.source, ui.edited);
  assert.equal(el("inputsJson").value, '{"operator":"retained"}');
});

test("a delayed save as keeps subsequent edits dirty while displaying the saved copy's name", async (context) => {
  const ui = mount(context);
  context.mock.method(globalThis, "prompt", () => "copy");
  const write = deferred();
  invoke = async (command, args) => { if (command === "save_flow_as") await write.promise; return ui.host(command, args); };
  const saving = saveCurrentFlowAs();
  state.source = flowSource("latest", "Latest edit");
  state.ast = parseYaml(state.source);
  const latestSource = state.source, latestAst = state.ast;
  write.resolve();
  await saving;
  assertRenamed(ui.to);
  assert.equal(state.flowPath, ui.to);
  assert.equal(state.source, latestSource);
  assert.equal(state.ast, latestAst);
  assert.equal(state.savedSource, ui.edited.trim());
});

test("a delayed save as does not select its copy after switching to a different flow", async (context) => {
  const ui = mount(context);
  context.mock.method(globalThis, "prompt", () => "copy");
  const write = deferred();
  invoke = async (command, args) => { if (command === "save_flow_as") await write.promise; return ui.host(command, args); };
  const saving = saveCurrentFlowAs();
  const otherPath = "/flows/other.yaml", otherSource = flowSource("other", "Other flow");
  const otherFlow = summary(otherPath, otherSource);
  ui.disk.set(otherPath, otherSource);
  Object.assign(state, { flowPath: otherPath, flow: otherFlow, source: otherSource, savedSource: otherSource, ast: parseYaml(otherSource) });
  el("flowTitle").textContent = "Other flow";
  write.resolve();
  await saving;
  assert.equal(state.flowPath, otherPath);
  assert.equal(state.flow, otherFlow);
  assert.equal(state.source, otherSource);
  assert.equal(state.savedSource, otherSource);
  assert.equal(el("flowTitle").textContent, "Other flow");
  assert.equal(el("flowConfigName").textContent, "Other flow");
  assert.equal(state.examples.find((flow) => flow.path === ui.to).name, "Renamed flow");
});

test("saving a bundled example refreshes the copy title and retains the original example metadata", async (context) => {
  const ui = mount(context, "example");
  assert.equal(await ensureCurrentFlowSaved(), ui.to);
  assertRenamed(ui.to);
  assert.equal(state.flow.source, "user");
  assert.match(el("flowSubtitle").textContent, /我的流程 · example-copy.yaml · 3 步/);
  assert.equal(state.examples.find((flow) => flow.path === ui.from).name, "Original name");
  assert.equal(state.examples.find((flow) => flow.path === ui.from).source, "example");
  assert.equal(ui.disk.get(ui.from), ui.original);
});

test("failed saves leave the confirmed metadata and saved source unchanged", async (context) => {
  const ui = mount(context);
  invoke = async () => { throw new Error("disk unavailable"); };
  await assert.rejects(saveFlowSource(), /disk unavailable/);
  assert.equal(state.flow, ui.flow);
  assert.equal(state.examples[0], ui.flow);
  assert.equal(el("flowTitle").textContent, "Original name");
  assert.equal(el("flowConfigName").textContent, "Original name");
  assert.equal(state.savedSource, ui.original);
  assert.equal(state.source, ui.edited);
});
