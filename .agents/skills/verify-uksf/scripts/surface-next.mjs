import { join } from "node:path";

export const NEXT_TABLE = [
  "const StatesHarness = import.meta.env.DEV ? lazy(() => import('../boards/states-harness')) : null;",
  `export function appRoutes(): RouteObject[] {
    const guarded: RouteObject[] = [
        ...sectionRoutes.map(([path, Page]) => ({ path, element: <Page /> })),
        ...pages.filter(([path]) => !sectionRoutes.some(([working]) => working === path)).map(([path, section]) => ({ path, element: placeholder(section) })),
        ...redirects.map(([path, target]) => ({ path, element: to(target) })),
        { path: '*', element: to('/home') }
    ];
    return [
        { element: <Shell />, errorElement: <RouteFailed />, children: [...(StatesHarness ? [{ path: '/__states', element: lazyElement(<StatesHarness />) }] : []), { element: <Guard />, children: guarded }] }
    ];
}`
];
export const NEXT_SECTIONS = [
  "export type SectionRoutes = [path: string, page: ComponentType][];",
  "const modules = import.meta.glob<{ routes: SectionRoutes }>('./pages/*/routes.tsx', { eager: true });",
  "export const sectionRoutes: SectionRoutes = Object.values(modules).flatMap(module => module.routes);"
];

const MAX_CALLS = 10000;

function canonical(ts, file, text, kind) {
  const printer = ts.createPrinter({ removeComments: true });
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  return source.statements.filter((statement) => !ts.isImportDeclaration(statement)).map((statement) => printer.printNode(ts.EmitHint.Unspecified, statement, source));
}

function staticConsts(ts, file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const refuse = (node, what) => {
    throw new Error(`${file}: unsupported syntax: ${what}: ${node.getText().slice(0, 80)}`);
  };
  let calls = 0;
  const unwrap = (node) => (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isTypeAssertionExpression(node) ? unwrap(node.expression) : node);

  function bind(name, arg, scope, node) {
    if (ts.isIdentifier(name)) return scope.set(name.text, arg);
    if (!ts.isArrayBindingPattern(name) || !Array.isArray(arg)) refuse(node, "parameter");
    name.elements.forEach((element, at) => {
      if (!ts.isBindingElement(element) || element.dotDotDotToken || element.initializer || !ts.isIdentifier(element.name)) refuse(node, "parameter");
      scope.set(element.name.text, arg[at]);
    });
  }

  function apply(fn, args, node) {
    if (!fn || !fn.arrow) refuse(node, "call of a value that is not an arrow function");
    if (++calls > MAX_CALLS) refuse(node, `more than ${MAX_CALLS} calls`);
    if (fn.arrow.parameters.length !== args.length) refuse(node, "argument count");
    const scope = new Map(fn.scope);
    fn.arrow.parameters.forEach((parameter, at) => {
      if (parameter.dotDotDotToken || parameter.initializer) refuse(parameter, "parameter");
      bind(parameter.name, args[at], scope, parameter);
    });
    return value(fn.arrow.body, scope);
  }

  function value(raw, scope) {
    const node = unwrap(raw);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isTemplateExpression(node)) {
      return node.templateSpans.reduce((text, span) => {
        const part = value(span.expression, scope);
        if (typeof part !== "string") refuse(span.expression, "template value that is not a string");
        return text + part + span.literal.text;
      }, node.head.text);
    }
    if (ts.isIdentifier(node)) {
      if (!scope.has(node.text)) refuse(node, "unknown identifier");
      return scope.get(node.text);
    }
    if (ts.isArrayLiteralExpression(node)) {
      return node.elements.flatMap((element) => {
        if (!ts.isSpreadElement(element)) return [value(element, scope)];
        const spread = value(element.expression, scope);
        if (!Array.isArray(spread)) refuse(element, "spread of a value that is not an array");
        return spread;
      });
    }
    if (ts.isArrowFunction(node)) {
      if (ts.isBlock(node.body)) refuse(node, "arrow function with a block body");
      return { arrow: node, scope };
    }
    if (ts.isCallExpression(node) && !node.questionDotToken) {
      const callee = node.expression;
      if (ts.isPropertyAccessExpression(callee) && callee.name.text === "map" && node.arguments.length === 1) {
        const list = value(callee.expression, scope);
        if (!Array.isArray(list)) refuse(node, ".map on a value that is not an array");
        const fn = value(node.arguments[0], scope);
        return list.map((item) => apply(fn, [item], node));
      }
      if (ts.isIdentifier(callee)) return apply(value(callee, scope), node.arguments.map((arg) => value(arg, scope)), node);
    }
    refuse(node, ts.SyntaxKind[node.kind]);
  }

  const scope = new Map();
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (!clause || clause.isTypeOnly) continue;
      const names = [];
      if (clause.name) names.push(clause.name.text);
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) names.push(bindings.name.text);
      else if (bindings) names.push(...bindings.elements.filter((element) => !element.isTypeOnly).map((element) => element.name.text));
      for (const name of names) scope.set(name, { imported: name });
      continue;
    }
    if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement) || (ts.isFunctionDeclaration(statement) && statement.body)) continue;
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) refuse(statement, "top-level statement");
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) refuse(declaration, "declaration");
      scope.set(declaration.name.text, value(declaration.initializer, scope));
    }
  }
  return scope;
}

export function nextRoutes(ts, appDir, read, sectionFiles) {
  const fail = (file, message) => {
    throw new Error(`${file}: ${message}`);
  };
  const table = join(appDir, "route-table.tsx");
  const tableStatements = canonical(ts, table, read(table), ts.ScriptKind.TSX);
  const [harness, appRoutes] = NEXT_TABLE.map((text) => canonical(ts, table, text, ts.ScriptKind.TSX)[0]);
  const isAppRoutes = (statement) => statement.startsWith("export function appRoutes(");
  if (tableStatements.filter(isAppRoutes).length !== 1 || !tableStatements.includes(appRoutes) || !tableStatements.includes(harness)) fail(table, "appRoutes is not the known route table: [...sectionRoutes, ...pages not in sectionRoutes, ...redirects, '*'] and a DEV-only /__states");
  const sections = join(appDir, "section-routes.ts");
  if (canonical(ts, sections, read(sections), ts.ScriptKind.TS).join("\n") !== canonical(ts, sections, NEXT_SECTIONS.join("\n"), ts.ScriptKind.TS).join("\n")) fail(sections, "sectionRoutes is not the eager glob of ./pages/*/routes.tsx");

  const paths = (file, scope, name) => {
    const list = scope.get(name);
    if (!Array.isArray(list) || list.some((entry) => !Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || !entry[0].startsWith("/"))) fail(file, `${name} is not a list of [path, value] pairs`);
    return list.map(([path]) => path);
  };
  const routePaths = join(appDir, "route-paths.ts");
  const routeScope = staticConsts(ts, routePaths, read(routePaths));
  const out = new Set(["next:/**"]);
  for (const path of [...paths(routePaths, routeScope, "pages"), ...paths(routePaths, routeScope, "redirects")]) out.add(`next:${path}`);
  for (const file of sectionFiles) for (const path of paths(file, staticConsts(ts, file, read(file)), "routes")) out.add(`next:${path}`);
  return out;
}
