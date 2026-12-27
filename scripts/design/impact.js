#!/usr/bin/env node
/**
 * Which cards a change to a skin's shared part or stylesheet can reach. Run it from the repo root:
 *
 *   node scripts/design/impact.js orb/shared/Stepper
 *   node scripts/design/impact.js orb/shared/card.css
 *
 * A part is followed declaration by declaration through the skin's source, so a card counts when it draws the part
 * itself or draws another that does. Types, tests, stories and demos don't count. A stylesheet is global, so every card
 * that loads it, through any import, or names one of its classes counts. Where the source is unclear a card is
 * included: a local name that shadows an import counts as a use.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SKIPPED_DIRS = new Set(["demo", "dist", "node_modules", "stories"]);
const SKIPPED_FILES = /\.(test|stories)\.|\.d\.ts$|^storybook\.tsx$/;

function sourceFiles(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : sourceFiles(path, base);
    return /\.(tsx?|css)$/.test(entry.name) && !SKIPPED_FILES.test(entry.name) ? [relative(base, path).split(sep).join("/")] : [];
  }).sort();
}

/** A relative specifier's file in the skin; undefined for a package or a file outside the source read. */
function resolveImport(from, specifier, files) {
  if (!specifier.startsWith(".")) return undefined;
  const path = normalize(join(dirname(from), specifier)).split(sep).join("/");
  const stem = path.replace(/\.jsx?$/, "");
  return [path, `${stem}.tsx`, `${stem}.ts`, `${path}/index.ts`, `${path}/index.tsx`].find((file) => files.has(file));
}

const bindingNames = (name) => (ts.isIdentifier(name) ? [name.text] : name.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : bindingNames(e.name))));

/** Whether an identifier only names a member, an attribute or an import, rather than reading a value. */
function isLabel(node) {
  const { parent } = node;
  return (ts.isPropertyAccessExpression(parent) && parent.name === node)
    || (ts.isBindingElement(parent) && parent.propertyName === node)
    || (ts.isJsxAttribute(parent) && parent.name === node)
    || ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent)) && parent.name === node);
}

/** One module: its imports, its exports, the files it loads and what each top-level declaration reads. */
function readModule(file, text, files) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lineOf = (node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const module = { imports: new Map(), exports: new Map(), stars: [], loads: [], uses: new Map() };
  const use = (owner, target) => module.uses.set(owner, [...(module.uses.get(owner) ?? []), target]);
  const load = (specifier, node) => {
    const to = resolveImport(file, specifier.text, files);
    if (to) module.loads.push({ to, line: lineOf(node) });
    return to;
  };
  const bodies = [];

  for (const statement of source.statements) {
    if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) continue;
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause?.isTypeOnly) continue;
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings) && !clause.name && bindings.elements.length && bindings.elements.every((e) => e.isTypeOnly)) continue;
      const to = load(statement.moduleSpecifier, statement);
      if (!to || !clause) continue;
      if (clause.name) module.imports.set(clause.name.text, { file: to, name: "default" });
      if (bindings && ts.isNamespaceImport(bindings)) module.imports.set(bindings.name.text, { file: to, name: "*" });
      else for (const e of bindings?.elements ?? []) if (!e.isTypeOnly) module.imports.set(e.name.text, { file: to, name: (e.propertyName ?? e.name).text });
    } else if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      const to = statement.moduleSpecifier && load(statement.moduleSpecifier, statement);
      if (statement.moduleSpecifier && !to) continue;
      if (!statement.exportClause) module.stars.push(to);
      else if (ts.isNamespaceExport(statement.exportClause)) {
        const name = statement.exportClause.name.text;
        module.exports.set(name, name);
        use(name, { file: to, name: "*", line: lineOf(statement) });
      } else for (const e of statement.exportClause.elements) {
        if (e.isTypeOnly) continue;
        const local = (e.propertyName ?? e.name).text;
        // A re-export is a declaration of its own that reads the original.
        const owner = to ? `export ${e.name.text}` : local;
        module.exports.set(e.name.text, owner);
        if (to) use(owner, { file: to, name: local, line: lineOf(e) });
      }
    } else {
      const flags = ts.canHaveModifiers(statement) ? (ts.getModifiers(statement) ?? []).map((m) => m.kind) : [];
      const isDefault = flags.includes(ts.SyntaxKind.DefaultKeyword) || ts.isExportAssignment(statement);
      const declare = (names, body) => {
        bodies.push({ names, body });
        for (const name of names) if (flags.includes(ts.SyntaxKind.ExportKeyword)) module.exports.set(isDefault ? "default" : name, name);
      };
      if (ts.isVariableStatement(statement)) for (const d of statement.declarationList.declarations) declare(bindingNames(d.name), d);
      else if (statement.name) declare([statement.name.text], statement);
      else if (isDefault) {
        module.exports.set("default", "default");
        bodies.push({ names: ["default"], body: statement });
      } else {
        // `Card.Sheet = …` belongs to Card; any other top-level statement to the module itself.
        let left = ts.isExpressionStatement(statement) && ts.isBinaryExpression(statement.expression) ? statement.expression.left : undefined;
        while (left && ts.isPropertyAccessExpression(left)) left = left.expression;
        bodies.push({ names: [left && ts.isIdentifier(left) ? left.text : "(module)"], body: statement });
      }
    }
  }

  const locals = new Set(bodies.flatMap(({ names }) => names));
  for (const { names, body } of bodies) {
    const seen = new Set();
    const add = (target, node) => {
      const key = `${target.file}#${target.name}`;
      if (seen.has(key)) return;
      seen.add(key);
      for (const name of names) use(name, { ...target, line: lineOf(node) });
    };
    const visit = (node) => {
      if (ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) return;
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
        const to = load(node.arguments[0], node);
        if (to) add({ file: to, name: "*" }, node);
      }
      if (ts.isIdentifier(node) && !isLabel(node)) {
        const imported = module.imports.get(node.text);
        const member = imported?.name === "*" && ts.isPropertyAccessExpression(node.parent) && node.parent.expression === node ? node.parent.name.text : undefined;
        if (imported) add(member ? { file: imported.file, name: member } : imported, node);
        else if (locals.has(node.text) && !names.includes(node.text)) add({ file, name: node.text, local: true }, node);
      }
      ts.forEachChild(node, visit);
    };
    visit(body);
  }
  // `import { X } …; export { X }` passes X on, as `export { X } from` does.
  for (const owner of module.exports.values()) {
    const imported = module.imports.get(owner);
    if (imported && !locals.has(owner)) use(owner, { ...imported, line: 1 });
  }
  return module;
}

function readSkin(dir) {
  const names = sourceFiles(dir);
  const files = new Set(names);
  const texts = new Map(names.map((file) => [file, readFileSync(join(dir, file), "utf8")]));
  const modules = new Map(names.filter((file) => !file.endsWith(".css")).map((file) => [file, readModule(file, texts.get(file), files)]));
  return { files, texts, modules };
}

/** Every declaration an imported name can mean: one, or all of a module's for `*`. */
function declarations(modules, { file, name, local }, seen = new Set()) {
  const module = modules.get(file);
  if (local) return [`${file}#${name}`];
  if (!module || seen.has(file)) return [];
  seen.add(file);
  if (name !== "*" && module.exports.has(name)) return [`${file}#${module.exports.get(name)}`];
  const own = name === "*" ? [...module.exports.values()].map((owner) => `${file}#${owner}`) : [];
  return [...own, ...module.stars.flatMap((star) => declarations(modules, { file: star, name }, seen))];
}

/** Each node that reaches a target, with its shortest way there, both ends included. */
function waysTo(targets, edges) {
  const incoming = Map.groupBy(edges, (edge) => edge.to);
  const ways = new Map(targets.map((target) => [target, [target]]));
  for (const node of ways.keys()) for (const { from } of incoming.get(node) ?? []) if (!ways.has(from)) ways.set(from, [from, ...ways.get(node)]);
  return ways;
}

const fileOf = (node) => node.split("#")[0];
const cardOf = (node) => /^cards\/([^/]+)\//.exec(node)?.[1] ?? null;
const label = (node) => (node.split("#")[1] ?? node).replace(/^export /, "");

/** The places a card, or the page around the cards, crosses into something that reaches the target. */
function crossings(kind, targets, edges) {
  const ways = waysTo(targets, edges);
  const found = new Map();
  for (const { from, to, line } of edges) {
    const consumer = cardOf(from);
    const outside = consumer ? cardOf(to) !== consumer : !from.startsWith("shared/") && to.startsWith("shared/");
    const key = `${fileOf(from)} ${to}`;
    if (ways.has(to) && outside && !found.has(key)) found.set(key, { consumer, kind, file: fileOf(from), line, via: ways.get(to).map(label) });
  }
  return [...found.values()];
}

/** Every file outside shared/ that names one of the stylesheet's classes. */
function classUses(css, { files, texts }) {
  const classes = new Set([...texts.get(css).replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((match) => match[1]));
  return [...files].filter((file) => !file.startsWith("shared/")).flatMap((file) => {
    const lines = texts.get(file).split("\n").map((text) => text.split(/[^\w-]+/).filter((word) => classes.has(word)));
    const line = lines.findIndex((words) => words.length) + 1;
    return line ? [{ consumer: cardOf(file), kind: "class", file, line, via: [...new Set(lines.flat())].map((name) => `.${name}`) }] : [];
  });
}

export function impact(target, root = process.cwd()) {
  const [, skin, part] = /^([a-z][a-z0-9-]*)\/shared\/([A-Za-z_$][\w$-]*(?:\.css)?)$/.exec(target ?? "") ?? [];
  if (!skin) throw new Error(`"${target}" is not a shared part: use <skin>/shared/<Part> or <skin>/shared/<file>.css, for example orb/shared/Stepper.`);
  const prefix = `src/skins/${skin}`;
  const dir = join(root, prefix);
  if (!existsSync(join(dir, "shared"))) throw new Error(`No ${prefix}/shared in ${root}: check the skin's name and run from the repo root.`);

  const read = readSkin(dir);
  const { files, texts, modules } = read;
  let evidence;
  if (part.endsWith(".css")) {
    const css = `shared/${part}`;
    if (!files.has(css)) throw new Error(`${skin} has no shared stylesheet ${part}. It has: ${[...files].filter((file) => /^shared\/.*\.css$/.test(file)).map((file) => file.slice(7)).join(", ")}.`);
    const edges = [...modules].flatMap(([from, module]) => module.loads.map((edge) => ({ from, ...edge })));
    for (const from of files) {
      if (!from.endsWith(".css")) continue;
      for (const match of texts.get(from).matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g)) {
        const specifier = match[1].startsWith(".") ? match[1] : `./${match[1]}`;
        const to = resolveImport(from, specifier, files);
        if (to) edges.push({ from, to, line: texts.get(from).slice(0, match.index).split("\n").length });
      }
    }
    evidence = [...crossings("loads", [css], edges), ...classUses(css, read)];
  } else {
    const shared = [...modules].filter(([file]) => file.startsWith("shared/"));
    const targets = [...new Set(shared.flatMap(([file]) => declarations(modules, { file, name: part })))];
    if (!targets.length) throw new Error(`${skin} exports no shared part ${part}. It exports: ${[...new Set(shared.flatMap(([, module]) => [...module.exports.keys()]))].sort().join(", ")}.`);
    const edges = [...modules].flatMap(([file, module]) => [...module.uses].flatMap(([owner, uses]) => uses.flatMap(({ line, ...use }) =>
      declarations(modules, use).map((to) => ({ from: `${file}#${owner}`, to, line })))));
    evidence = crossings("uses", targets, edges);
  }
  // The skin's entry exports everything, so it says nothing about where a part is drawn.
  evidence = evidence.filter(({ file }) => file !== "index.ts")
    .map((entry) => ({ ...entry, file: `${prefix}/${entry.file}` }))
    .sort((a, b) => (a.consumer ?? "~").localeCompare(b.consumer ?? "~") || a.file.localeCompare(b.file) || a.line - b.line);
  return { skin, part, consumers: [...new Set(evidence.flatMap(({ consumer }) => consumer ?? []))].sort(), evidence };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(impact(process.argv[2]), null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
