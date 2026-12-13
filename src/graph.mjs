import ts from "typescript";
import path from "node:path";

const slash = p => p.split(path.sep).join("/");
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;

export function analyze(configPath) {
  const config = path.resolve(configPath);
  const root = path.dirname(config);
  const rel = p => slash(path.relative(root, p));
  const loaded = ts.readConfigFile(config, ts.sys.readFile);
  if (loaded.error) throw new Error(ts.flattenDiagnosticMessageText(loaded.error.messageText, "\n"));
  const parsed = ts.parseJsonConfigFileContent(loaded.config, ts.sys, root, undefined, config);
  if (parsed.errors.length) throw new Error(parsed.errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")).join("\n"));
  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const checker = program.getTypeChecker();
  const sources = program.getSourceFiles().filter(sf => {
    const p = rel(sf.fileName);
    return !sf.isDeclarationFile && !p.startsWith("../") && !path.isAbsolute(p) && !p.split("/").includes("node_modules");
  });
  const sourceSet = new Set(sources);
  const nodes = new Map(), edges = new Map(), boundaries = new Map(), declIds = new Map();
  const loc = n => {
    const sf = n.getSourceFile();
    const start = n.getStart(sf);
    const {line, character} = sf.getLineAndCharacterOfPosition(start);
    return {file: rel(sf.fileName), start, line: line+1, column: character+1};
  };
  const fileId = sf => "file:" + rel(sf.fileName);
  function edge(from,to,kind) {
    if (!from || !to || (from===to && kind!=="calls")) return;
    const e={from,to,kind};
    edges.set(JSON.stringify(e), e);
  }
  function boundary(owner,n,kind,detail) {
    const b={owner,kind,detail,...loc(n)};
    boundaries.set(JSON.stringify(b), b);
  }
  function declaration(n) {
    return ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) ||
      ts.isConstructorDeclaration(n) || ts.isGetAccessorDeclaration(n) ||
      ts.isSetAccessorDeclaration(n) || ts.isFunctionExpression(n) ||
      ts.isArrowFunction(n) || ts.isClassDeclaration(n) ||
      ts.isVariableDeclaration(n) || ts.isInterfaceDeclaration(n) ||
      ts.isTypeAliasDeclaration(n) || ts.isEnumDeclaration(n) || ts.isPropertyDeclaration(n);
  }
  function label(n) {
    if (n.name) return n.name.getText(n.getSourceFile());
    if (ts.isConstructorDeclaration(n)) return "constructor";
    if (n.parent && ts.isVariableDeclaration(n.parent)) return n.parent.name.getText();
    return "<anonymous>";
  }
  for (const sf of sources) {
    const id=fileId(sf);
    nodes.set(id,{id,kind:"SourceFile",name:rel(sf.fileName),file:rel(sf.fileName),start:0,line:1,column:1});
    function register(n,owner) {
      if (declaration(n)) {
        const at=loc(n);
        const id="decl:"+at.file+":"+at.start;
        declIds.set(n,id);
        nodes.set(id,{id,kind:ts.SyntaxKind[n.kind],name:label(n),...at});
        edge(owner,id,"contains");
        owner=id;
      }
      ts.forEachChild(n,child=>register(child,owner));
    }
    ts.forEachChild(sf,n=>register(n,id));
  }
  function targetOfDeclaration(d) {
    if (!d) return undefined;
    if (ts.isSourceFile(d) && sourceSet.has(d)) return fileId(d);
    if (declIds.has(d)) return declIds.get(d);
    // Binding elements and parameters may resolve to their own enclosing declaration.
    // Do not invent a dependency on the whole file for unsupported declaration kinds.
    if (ts.isBindingElement(d)) {
      for (let p=d.parent;p && !ts.isSourceFile(p);p=p.parent) if (declIds.has(p)) return declIds.get(p);
    }
    return undefined;
  }
  function resolveSymbol(s) {
    if (!s) return {ids:[],kind:"unresolved"};
    if (s.flags & ts.SymbolFlags.Alias) {
      try { s=checker.getAliasedSymbol(s); } catch { return {ids:[],kind:"unresolved"}; }
    }
    const declarations=s.declarations ?? [];
    const ids=[...new Set(declarations.map(targetOfDeclaration).filter(Boolean))];
    const kind=declarations.length && declarations.every(d=>!sourceSet.has(d.getSourceFile())) ? "external" : "unresolved";
    return {ids,kind};
  }
  function resolve(n) { return resolveSymbol(checker.getSymbolAtLocation(n)); }
  function use(owner,n,kind,detail) {
    const {ids,kind:unknown}=resolve(n);
    if (ids.length) for (const id of ids) edge(owner,id,kind);
    else boundary(owner,n,unknown,detail);
  }
  for (const sf of sources) {
    function visit(n,owner) {
      owner=declIds.get(n) ?? owner;
      if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) {
        use(owner,n.moduleSpecifier,"imports","module");
      }
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const d=checker.getResolvedSignature(n)?.declaration;
        const direct=targetOfDeclaration(d);
        const expr=n.expression;
        if (direct) edge(owner,direct,"calls");
        else use(owner,expr,"calls","call target");
        if (ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr) ||
            expr.kind===ts.SyntaxKind.ImportKeyword || !direct) {
          boundary(owner,n,"dispatch","runtime target may differ or be unknown");
        }
      }
      if (ts.isIdentifier(n) && !(n.parent && n.parent.name===n && (declaration(n.parent) || ts.isParameter(n.parent) || ts.isBindingElement(n.parent) || ts.isImportSpecifier(n.parent) || ts.isImportClause(n.parent)))) {
        const s=checker.getSymbolAtLocation(n);
        // Local parameters are not cross-declaration dependencies.
        if (!(s?.declarations?.length && s.declarations.every(ts.isParameter))) {
          const {ids,kind}=resolveSymbol(s);
          if (ids.length) for (const id of ids) edge(owner,id,"references");
          else if (s?.declarations?.length && s.declarations.some(d=>sourceSet.has(d.getSourceFile()))) {
            boundary(owner,n,kind,"unsupported project declaration");
          }
        }
      }
      ts.forEachChild(n,child=>visit(child,owner));
    }
    ts.forEachChild(sf,n=>visit(n,fileId(sf)));
  }
  const diagnostics=ts.getPreEmitDiagnostics(program).map(d=>({
    category:ts.DiagnosticCategory[d.category],code:d.code,
    ...(d.file ? {file:rel(d.file.fileName),start:d.start??0}:{}),
    message:ts.flattenDiagnosticMessageText(d.messageText,"\n")
  })).sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
  return {schema:"gs-code/graph-v0",compiler:ts.version,
    nodes:[...nodes.values()].sort((a,b)=>cmp(a.id,b.id)),
    edges:[...edges.values()].sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b))),
    boundaries:[...boundaries.values()].sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b))),
    diagnostics};
}

export function impact(graph,changedFiles) {
  const files=[...new Set(changedFiles.map(f=>slash(path.normalize(f))))].sort(cmp);
  const knownFiles=new Set(graph.nodes.map(n=>n.file));
  const unknownFiles=files.filter(f=>!knownFiles.has(f));
  const reverse=new Map();
  for (const e of graph.edges) {
    if (!reverse.has(e.to)) reverse.set(e.to,[]);
    reverse.get(e.to).push(e.from);
  }
  const affected=new Set(graph.nodes.filter(n=>files.includes(n.file)).map(n=>n.id));
  const queue=[...affected];
  for (let i=0;i<queue.length;i++) for (const dep of reverse.get(queue[i])??[]) {
    if (!affected.has(dep)) { affected.add(dep); queue.push(dep); }
  }
  const reasons=[];
  if (unknownFiles.length) reasons.push("changed file absent from snapshot");
  if (graph.boundaries.length) reasons.push("unresolved or external runtime boundaries");
  if (graph.diagnostics.some(d=>d.category==="Error")) reasons.push("compiler errors");
  const candidates=graph.nodes.filter(n=>affected.has(n.id));
  return {schema:"gs-code/impact-v0",changedFiles:files,unknownFiles,
    graphAffected:candidates.map(n=>n.id).sort(cmp),
    graphAffectedFiles:[...new Set(candidates.map(n=>n.file))].sort(cmp),
    verificationScope:reasons.length?"full-project":"graph-candidates",
    verificationFiles:(reasons.length?[...knownFiles]:[...new Set(candidates.map(n=>n.file))]).sort(cmp),
    reasons,completeness:"experimental; unmodeled runtime dependencies may exist"};
}
