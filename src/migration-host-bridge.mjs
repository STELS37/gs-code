// Strangler-Fig Host Bridge Generator for Zero-Rewrite Migrated GS ELFs.
// Emits zero-dependency drop-in TypeScript/ESM and Python wrappers that invoke
// a verified standalone Linux x86-64 ELF binary over the exact binary stdin/stdout
// ABI (scalar i64 ABI, selfhost region UTF-16LE/ints ABI, and flattened nested
// record/object inputs), plus unified multi-function bundle barrel generators.

function jsIdent(name){
  const clean=String(name).replace(/[^A-Za-z0-9_$]/g,"_");
  return /^[0-9]/.test(clean)?"_"+clean:clean;
}

function pyIdent(name){
  const clean=String(name).replace(/[^A-Za-z0-9_]/g,"_");
  return /^[0-9]/.test(clean)?"_"+clean:clean;
}

function isRegionType(type){return type==="text"||type==="ints";}

function tsTypeFor(type,jsNumber=false){
  if(type==="bool")return "boolean";
  if(type==="text")return "string";
  if(type==="ints")return "readonly bigint[]";
  if(type==="record")return "Record<string, unknown>";
  return jsNumber?"number":"bigint";
}

function pyTypeFor(type){
  if(type==="bool")return "bool";
  if(type==="text")return "str";
  if(type==="ints")return "list[int]";
  if(type==="record")return "dict";
  return "int";
}

function jsAccessExpr(paramName,fieldPath){
  let expr=jsIdent(paramName);
  for(const key of fieldPath??[])expr+=`[${JSON.stringify(key)}]`;
  return expr;
}

function pyAccessExpr(paramName,fieldPath){
  let expr=pyIdent(paramName);
  for(const key of fieldPath??[])expr+=`[${JSON.stringify(key)}]`;
  return expr;
}

function jsDefaultExpr(def){
  if(def===undefined)return "";
  if(def&&typeof def==="object"&&typeof def.__bigint==="string")return ` = ${def.__bigint}n`;
  return ` = ${JSON.stringify(def)}`;
}

function pyDefaultExpr(def){
  if(def===undefined)return "";
  if(def&&typeof def==="object"&&typeof def.__bigint==="string")return ` = ${def.__bigint}`;
  if(typeof def==="boolean")return def?" = True":" = False";
  return ` = ${JSON.stringify(def)}`;
}

function parseParameterTypes(nativeSource,wrapperName){
  if(typeof nativeSource!=="string"||!wrapperName)return null;
  const escaped=wrapperName.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const m=nativeSource.match(new RegExp(`fn\\s+${escaped}\\(([^)]*)\\)\\s*->\\s*(ints|int|bool|text)\\b`));
  if(!m)return null;
  const params=m[1].trim()
    ?m[1].split(",").map(part=>{
      const [rawName,rawType]=part.split(":").map(s=>s.trim());
      return {name:rawName,type:rawType};
    })
    :[];
  return {parameters:params,resultType:m[2]};
}

export function generateTypeScriptBridge(receipt,{
  elfPath,
  parameters,
  resultType,
  functionName,
  fallbackImport=null,
  fallbackExport=null
}={}){
  if(!receipt||receipt.status!=="verified"){
    throw new Error("Expected a verified compileMigratedToLinuxElf receipt");
  }
  const parsed=parameters&&resultType
    ?{parameters,resultType}
    :parseParameterTypes(receipt.nativeSource,receipt.wrapperName);
  if(!parsed)throw new Error("Could not determine parameter and result types for bridge generation");
  const fnName=jsIdent(functionName??receipt.name);
  const binPath=elfPath??`./${receipt.wrapperName}.elf`;
  const hasRecords=Boolean(receipt.inputParameters&&receipt.flatParameters);
  const receiptParams=receipt.parameters??[];
  const sigParams=hasRecords
    ?receipt.inputParameters.map(p=>({name:p.source,type:p.type,jsNumber:Boolean(p.jsNumber),defaultValue:p.defaultValue}))
    :parsed.parameters.map((p,idx)=>({...p,jsNumber:Boolean(receiptParams[idx]?.jsNumber),defaultValue:receiptParams[idx]?.defaultValue}));
  const argsNames=sigParams.map(p=>jsIdent(p.name));
  const argsList=sigParams.map(p=>`${jsIdent(p.name)}${jsDefaultExpr(p.defaultValue)}`);
  const typedArgs=sigParams.map(p=>`${jsIdent(p.name)}: ${tsTypeFor(p.type,p.jsNumber)}${jsDefaultExpr(p.defaultValue)}`).join(", ");
  const resultJsNumber=Boolean(receipt.resultJsNumber);
  const tsRet=tsTypeFor(parsed.resultType,resultJsNumber);

  const flatSlots=hasRecords
    ?receipt.flatParameters.map(fp=>({
      expr:jsAccessExpr(receipt.inputParameters[fp.sourceIndex].source,fp.path),
      type:fp.type,
      jsNumber:Boolean(fp.jsNumber)
    }))
    :sigParams.map(p=>({expr:jsIdent(p.name),type:p.type,jsNumber:Boolean(p.jsNumber)}));

  const hasRegionParam=flatSlots.some(s=>isRegionType(s.type));
  const hasFallback=Boolean(fallbackImport&&fallbackExport);
  const fallbackLine=hasFallback
    ?`import { ${jsIdent(fallbackExport)} as __gsFallback } from ${JSON.stringify(fallbackImport)};\n`
    :"";
  const onViolation=hasFallback
    ?`    if (onDomainViolation === "fallback") return __gsFallback(${argsNames.join(", ")});\n`
    :"";
  const safeIntGuards=flatSlots
    .filter(s=>s.jsNumber&&s.type==="int")
    .map(s=>`  if (typeof ${s.expr} !== "number" || !Number.isSafeInteger(${s.expr})) {\n${onViolation}    throw new GsDomainViolationError(${JSON.stringify(receipt.name)}, 3);\n  }`)
    .join("\n");

  let encodeBlock;
  if(!hasRegionParam){
    const encodeLines=flatSlots.map((s,i)=>{
      const expr=s.type==="bool"?`(${s.expr} ? 1n : 0n)`:`BigInt(${s.expr})`;
      return `  __input.writeBigInt64LE(${expr}, ${i*8});`;
    }).join("\n");
    encodeBlock=`  const __input = Buffer.alloc(${flatSlots.length*8});\n${encodeLines}`;
  }else{
    const lines=["  const __regLens = [];","  const __scalars = [];","  const __regPayloads = [];"];
    for(const s of flatSlots){
      if(s.type==="text"){
        lines.push(`  { const __b = Buffer.from(String(${s.expr}), "utf16le"); const __l = Buffer.alloc(8); __l.writeBigInt64LE(BigInt(__b.length / 2), 0); __regLens.push(__l); __regPayloads.push(__b); }`);
      }else if(s.type==="ints"){
        lines.push(`  { const __v = ${s.expr}; const __l = Buffer.alloc(8); __l.writeBigInt64LE(BigInt(__v.length), 0); const __b = Buffer.alloc(__v.length * 8); for (let __i = 0; __i < __v.length; __i++) __b.writeBigInt64LE(BigInt(__v[__i]), __i * 8); __regLens.push(__l); __regPayloads.push(__b); }`);
      }else{
        const expr=s.type==="bool"?`(${s.expr} ? 1n : 0n)`:`BigInt(${s.expr})`;
        lines.push(`  { const __b = Buffer.alloc(8); __b.writeBigInt64LE(${expr}, 0); __scalars.push(__b); }`);
      }
    }
    lines.push("  const __input = Buffer.concat([...__regLens, ...__scalars, ...__regPayloads]);");
    encodeBlock=lines.join("\n");
  }

  const isResident=Boolean(receipt.resident);
  let decodeBlock;
  if(isResident){
    let bodyDecode;
    if(parsed.resultType==="text"){
      bodyDecode=`  if (__body.length < 8) {
    throw new Error(\`Malformed resident GS ELF text body: bytes=\${__body.length}\`);
  }
  const __codeUnits = Number(__body.readBigInt64LE(0));
  if (__codeUnits < 0 || __body.length !== 8 + __codeUnits * 2) {
    throw new Error(\`Malformed resident GS ELF text frame: codeUnits=\${__codeUnits} bodyBytes=\${__body.length}\`);
  }
  return __body.subarray(8).toString("utf16le");`;
    }else if(parsed.resultType==="ints"){
      bodyDecode=`  if (__body.length % 8 !== 0) {
    throw new Error(\`Malformed resident GS ELF ints frame: bodyBytes=\${__body.length}\`);
  }
  const __out = [];
  for (let __i = 0; __i < __body.length; __i += 8) __out.push(__body.readBigInt64LE(__i));
  return __out;`;
    }else{
      const decodeExpr=parsed.resultType==="bool"
        ?"__body.readBigInt64LE(0) !== 0n"
        :resultJsNumber
          ?"Number(__body.readBigInt64LE(0))"
          :"__body.readBigInt64LE(0)";
      bodyDecode=`  if (__body.length !== 8) {
    throw new Error(\`Malformed resident GS ELF scalar frame: bodyBytes=\${__body.length}\`);
  }
  return ${decodeExpr};`;
    }
    decodeBlock=`  if (res.status !== 0 || res.stdout.length < 16) {
    throw new Error(\`Unexpected resident GS ELF exit status=\${res.status} stdoutBytes=\${res.stdout.length}\`);
  }
  const __resStatus = res.stdout.readBigUInt64LE(0);
  const __resLen = Number(res.stdout.readBigUInt64LE(8));
  if (__resStatus === 3n && __resLen === 0 && res.stdout.length === 16) {
${onViolation}    throw new GsDomainViolationError(${JSON.stringify(receipt.name)}, 3);
  }
  if (__resStatus !== 0n || __resLen < 0 || res.stdout.length !== 16 + __resLen) {
    throw new Error(\`Unexpected resident GS ELF frame: status=\${__resStatus} length=\${__resLen} stdoutBytes=\${res.stdout.length}\`);
  }
  const __body = res.stdout.subarray(16, 16 + __resLen);
${bodyDecode}`;
  }else if(parsed.resultType==="text"){
    decodeBlock=`  if (res.status !== 0 || res.stdout.length < 8) {
    throw new Error(\`Unexpected GS ELF exit status=\${res.status} stdoutBytes=\${res.stdout.length}\`);
  }
  const __codeUnits = Number(res.stdout.readBigInt64LE(0));
  if (__codeUnits < 0 || res.stdout.length !== 8 + __codeUnits * 2) {
    throw new Error(\`Malformed GS ELF text frame: codeUnits=\${__codeUnits} stdoutBytes=\${res.stdout.length}\`);
  }
  return res.stdout.subarray(8).toString("utf16le");`;
  }else if(parsed.resultType==="ints"){
    decodeBlock=`  if (res.status !== 0 || res.stdout.length < 8) {
    throw new Error(\`Unexpected GS ELF exit status=\${res.status} stdoutBytes=\${res.stdout.length}\`);
  }
  const __count = Number(res.stdout.readBigInt64LE(0));
  if (__count < 0 || res.stdout.length !== 8 + __count * 8) {
    throw new Error(\`Malformed GS ELF ints frame: count=\${__count} stdoutBytes=\${res.stdout.length}\`);
  }
  const __out = [];
  for (let __i = 0; __i < __count; __i++) __out.push(res.stdout.readBigInt64LE(8 + __i * 8));
  return __out;`;
  }else{
    const decodeExpr=parsed.resultType==="bool"
      ?"res.stdout.readBigInt64LE(0) !== 0n"
      :resultJsNumber
        ?"Number(res.stdout.readBigInt64LE(0))"
        :"res.stdout.readBigInt64LE(0)";
    decodeBlock=`  if (res.status !== 0 || res.stdout.length !== 8) {
    throw new Error(\`Unexpected GS ELF exit status=\${res.status} stdoutBytes=\${res.stdout.length}\`);
  }
  return ${decodeExpr};`;
  }

  return `// Auto-generated by GS Code Strangler-Fig Bridge Generator.
// Source: ${receipt.file}#${receipt.name} (${receipt.language})
// Semantic hash: ${receipt.semanticHash}
// Receipt hash: ${receipt.receiptHash}
// Verified ELF size: ${receipt.elf.bytes} bytes | stack: ${receipt.elf.stackBytes} bytes | Z3: ${receipt.proof.solverInitialized}
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
${fallbackLine}
const __dir = path.dirname(fileURLToPath(import.meta.url));
export const ELF_PATH = path.isAbsolute(${JSON.stringify(binPath)})
  ? ${JSON.stringify(binPath)}
  : path.join(__dir, ${JSON.stringify(binPath)});
export const GS_SEMANTIC_HASH = ${JSON.stringify(receipt.semanticHash)};
export const GS_RECEIPT_HASH = ${JSON.stringify(receipt.receiptHash)};

export class GsDomainViolationError extends Error {
  constructor(fnName, exitCode) {
    super(\`GS ELF precondition violated for \${fnName} (exit \${exitCode})\`);
    this.name = "GsDomainViolationError";
    this.exitCode = exitCode;
  }
}

export function ${fnName}(${argsList.length?`${argsList.join(", ")}`:""}${argsList.length?", ":""}{ onDomainViolation = ${hasFallback?'"fallback"':'"throw"'}, timeoutMs = 3000 } = {}) {
${safeIntGuards?safeIntGuards+"\n":""}${encodeBlock}
  const res = spawnSync(ELF_PATH, [], { input: __input, env: { PATH: "" }, timeout: timeoutMs });
  if (res.error) throw res.error;
  if (res.status === 3 && res.stdout.length === 0) {
${onViolation}    throw new GsDomainViolationError(${JSON.stringify(receipt.name)}, res.status);
  }
${decodeBlock}
}

// TypeScript signature reference: (${typedArgs}) => ${tsRet}
`;
}

export function generatePythonBridge(receipt,{
  elfPath,
  parameters,
  resultType,
  functionName,
  fallbackModule=null,
  fallbackAttr=null
}={}){
  if(!receipt||receipt.status!=="verified"){
    throw new Error("Expected a verified compileMigratedToLinuxElf receipt");
  }
  const parsed=parameters&&resultType
    ?{parameters,resultType}
    :parseParameterTypes(receipt.nativeSource,receipt.wrapperName);
  if(!parsed)throw new Error("Could not determine parameter and result types for bridge generation");
  const fnName=pyIdent(functionName??receipt.name);
  const binPath=elfPath??`./${receipt.wrapperName}.elf`;
  const hasRecords=Boolean(receipt.inputParameters&&receipt.flatParameters);
  const receiptParams=receipt.parameters??[];
  const sigParams=hasRecords
    ?receipt.inputParameters.map(p=>({name:p.source,type:p.type,defaultValue:p.defaultValue}))
    :parsed.parameters.map((p,idx)=>({...p,defaultValue:receiptParams[idx]?.defaultValue}));
  const argsDef=sigParams.map(p=>`${pyIdent(p.name)}: ${pyTypeFor(p.type)}${pyDefaultExpr(p.defaultValue)}`).join(", ");
  const argsCall=sigParams.map(p=>pyIdent(p.name)).join(", ");
  const pyRet=pyTypeFor(parsed.resultType);

  const flatSlots=hasRecords
    ?receipt.flatParameters.map((fp,idx)=>({
      expr:pyAccessExpr(receipt.inputParameters[fp.sourceIndex].source,fp.path),
      type:fp.type,
      tmp:`f${idx}`
    }))
    :parsed.parameters.map((p,idx)=>({expr:pyIdent(p.name),type:p.type,tmp:`p${idx}`}));

  const hasRegionParam=flatSlots.some(s=>isRegionType(s.type));
  const hasFallback=Boolean(fallbackModule&&fallbackAttr);
  const fallbackImport=hasFallback
    ?`from ${fallbackModule} import ${pyIdent(fallbackAttr)} as _gs_fallback\n`
    :"";
  const onViolation=hasFallback
    ?`        if on_domain_violation == "fallback":\n            return _gs_fallback(${argsCall})\n`
    :"";
  const defaultMode=hasFallback?"fallback":"raise";

  let encodeBlock;
  if(!hasRegionParam){
    const fmt="<"+"q".repeat(flatSlots.length);
    const packArgs=flatSlots.map(s=>s.type==="bool"?`(1 if ${s.expr} else 0)`:`int(${s.expr})`).join(", ");
    encodeBlock=`    payload = struct.pack(${JSON.stringify(fmt)}, ${packArgs}${flatSlots.length===1?",":""})`;
  }else{
    const lines=["    _reg_lens = []","    _scalars = []","    _reg_payloads = []"];
    for(const s of flatSlots){
      if(s.type==="text"){
        lines.push(`    _raw_${s.tmp} = str(${s.expr}).encode("utf-16-le")`);
        lines.push(`    _reg_lens.append(struct.pack("<q", len(_raw_${s.tmp}) // 2))`);
        lines.push(`    _reg_payloads.append(_raw_${s.tmp})`);
      }else if(s.type==="ints"){
        lines.push(`    _seq_${s.tmp} = [int(x) for x in ${s.expr}]`);
        lines.push(`    _reg_lens.append(struct.pack("<q", len(_seq_${s.tmp})))`);
        lines.push(`    _reg_payloads.append(struct.pack(f"<{len(_seq_${s.tmp})}q", *_seq_${s.tmp}) if _seq_${s.tmp} else b"")`);
      }else{
        const expr=s.type==="bool"?`(1 if ${s.expr} else 0)`:`int(${s.expr})`;
        lines.push(`    _scalars.append(struct.pack("<q", ${expr}))`);
      }
    }
    lines.push('    payload = b"".join(_reg_lens + _scalars + _reg_payloads)');
    encodeBlock=lines.join("\n");
  }

  const isResident=Boolean(receipt.resident);
  let decodeBlock;
  if(isResident){
    let bodyDecode;
    if(parsed.resultType==="text"){
      bodyDecode=`    if len(_body) < 8:
        raise RuntimeError(f"Malformed resident GS ELF text body: bytes={len(_body)}")
    _code_units = struct.unpack("<q", _body[:8])[0]
    if _code_units < 0 or len(_body) != 8 + _code_units * 2:
        raise RuntimeError(f"Malformed resident GS ELF text frame: codeUnits={_code_units} bodyBytes={len(_body)}")
    return _body[8:].decode("utf-16-le")`;
    }else if(parsed.resultType==="ints"){
      bodyDecode=`    if len(_body) % 8 != 0:
        raise RuntimeError(f"Malformed resident GS ELF ints frame: bodyBytes={len(_body)}")
    _count = len(_body) // 8
    return list(struct.unpack(f"<{_count}q", _body)) if _count > 0 else []`;
    }else{
      const decodeExpr=parsed.resultType==="bool"
        ?"struct.unpack('<q', _body)[0] != 0"
        :"struct.unpack('<q', _body)[0]";
      bodyDecode=`    if len(_body) != 8:
        raise RuntimeError(f"Malformed resident GS ELF scalar frame: bodyBytes={len(_body)}")
    return ${decodeExpr}`;
    }
    decodeBlock=`    if proc.returncode != 0 or len(proc.stdout) < 16:
        raise RuntimeError(f"Unexpected resident GS ELF exit status={proc.returncode} stdoutBytes={len(proc.stdout)}")
    _res_status, _res_len = struct.unpack("<QQ", proc.stdout[:16])
    if _res_status == 3 and _res_len == 0 and len(proc.stdout) == 16:
${onViolation}        raise GsDomainViolationError(${JSON.stringify(receipt.name)}, 3)
    if _res_status != 0 or len(proc.stdout) != 16 + _res_len:
        raise RuntimeError(f"Unexpected resident GS ELF frame: status={_res_status} length={_res_len} stdoutBytes={len(proc.stdout)}")
    _body = proc.stdout[16:16 + _res_len]
${bodyDecode}`;
  }else if(parsed.resultType==="text"){
    decodeBlock=`    if proc.returncode != 0 or len(proc.stdout) < 8:
        raise RuntimeError(f"Unexpected GS ELF exit status={proc.returncode} stdoutBytes={len(proc.stdout)}")
    _code_units = struct.unpack("<q", proc.stdout[:8])[0]
    if _code_units < 0 or len(proc.stdout) != 8 + _code_units * 2:
        raise RuntimeError(f"Malformed GS ELF text frame: codeUnits={_code_units} stdoutBytes={len(proc.stdout)}")
    return proc.stdout[8:].decode("utf-16-le")`;
  }else if(parsed.resultType==="ints"){
    decodeBlock=`    if proc.returncode != 0 or len(proc.stdout) < 8:
        raise RuntimeError(f"Unexpected GS ELF exit status={proc.returncode} stdoutBytes={len(proc.stdout)}")
    _count = struct.unpack("<q", proc.stdout[:8])[0]
    if _count < 0 or len(proc.stdout) != 8 + _count * 8:
        raise RuntimeError(f"Malformed GS ELF ints frame: count={_count} stdoutBytes={len(proc.stdout)}")
    return list(struct.unpack(f"<{_count}q", proc.stdout[8:])) if _count > 0 else []`;
  }else{
    const decodeExpr=parsed.resultType==="bool"
      ?"struct.unpack('<q', proc.stdout)[0] != 0"
      :"struct.unpack('<q', proc.stdout)[0]";
    decodeBlock=`    if proc.returncode != 0 or len(proc.stdout) != 8:
        raise RuntimeError(f"Unexpected GS ELF exit status={proc.returncode} stdoutBytes={len(proc.stdout)}")
    return ${decodeExpr}`;
  }

  return `# Auto-generated by GS Code Strangler-Fig Bridge Generator.
# Source: ${receipt.file}#${receipt.name} (${receipt.language})
# Semantic hash: ${receipt.semanticHash}
# Receipt hash: ${receipt.receiptHash}
# Verified ELF size: ${receipt.elf.bytes} bytes | stack: ${receipt.elf.stackBytes} bytes | Z3: ${receipt.proof.solverInitialized}
import os
import struct
import subprocess
${fallbackImport}
_DIR = os.path.dirname(os.path.abspath(__file__))
ELF_PATH = ${JSON.stringify(binPath)} if os.path.isabs(${JSON.stringify(binPath)}) else os.path.join(_DIR, ${JSON.stringify(binPath)})
GS_SEMANTIC_HASH = ${JSON.stringify(receipt.semanticHash)}
GS_RECEIPT_HASH = ${JSON.stringify(receipt.receiptHash)}


class GsDomainViolationError(ValueError):
    def __init__(self, fn_name: str, exit_code: int) -> None:
        super().__init__(f"GS ELF precondition violated for {fn_name} (exit {exit_code})")
        self.exit_code = exit_code


def ${fnName}(${argsDef}${argsDef?", ":""}*, on_domain_violation: str = ${JSON.stringify(defaultMode)}, timeout_s: float = 3.0) -> ${pyRet}:
${encodeBlock}
    proc = subprocess.run(
        [ELF_PATH],
        input=payload,
        capture_output=True,
        env={"PATH": ""},
        timeout=timeout_s,
        check=False,
    )
    if proc.returncode == 3 and len(proc.stdout) == 0:
${onViolation}        raise GsDomainViolationError(${JSON.stringify(receipt.name)}, proc.returncode)
${decodeBlock}
`;
}

function assignUniqueExportNames(verified,identFn){
  const counts=new Map();
  for(const e of verified){
    const base=identFn(e.name);
    counts.set(base,(counts.get(base)??0)+1);
  }
  const used=new Set();
  return verified.map(e=>{
    const base=identFn(e.name);
    if((counts.get(base)??0)<=1&&!used.has(base)){
      used.add(base);
      return {...e,exportName:base};
    }
    const stem=String(e.file??"mod").replace(/\.[^.]+$/,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
    let candidate=identFn(`${stem}__${e.name}`);
    let n=2;
    while(used.has(candidate))candidate=identFn(`${stem}__${e.name}_${n++}`);
    used.add(candidate);
    return {...e,exportName:candidate};
  });
}

export function generateBundleIndexJs(entries){
  const verified=assignUniqueExportNames(entries.filter(e=>e.status==="verified-elf"&&e.tsBridgeFile),jsIdent);
  const exportsLines=verified.map(e=>{
    const fn=jsIdent(e.name);
    const mod="./"+e.tsBridgeFile.replace(/^bridges\//,"");
    return e.exportName===fn
      ?`export { ${fn} } from ${JSON.stringify(mod)};`
      :`export { ${fn} as ${e.exportName} } from ${JSON.stringify(mod)};`;
  });
  const manifest=verified.map(e=>({
    file:e.file,name:e.name,exportName:e.exportName,language:e.language,wrapperName:e.wrapperName,
    elfBytes:e.elfBytes,semanticHash:e.semanticHash,abiKind:e.abiKind??"scalar-i64-v1"
  }));
  return `// Auto-generated GS Code Strangler-Fig Service Bundle (ESM).
${exportsLines.join("\n")}

export const GS_MIGRATION_MANIFEST = ${JSON.stringify(manifest,null,2)};
`;
}

export function generateBundleIndexPy(entries){
  const verified=assignUniqueExportNames(entries.filter(e=>e.status==="verified-elf"&&e.pyBridgeFile),pyIdent);
  const imports=verified.map(e=>{
    const fn=pyIdent(e.name);
    const mod=e.pyBridgeFile.replace(/^bridges\//,"").replace(/\.py$/,"");
    return e.exportName===fn
      ?`from ${mod} import ${fn}`
      :`from ${mod} import ${fn} as ${e.exportName}`;
  });
  const allList=verified.map(e=>JSON.stringify(e.exportName)).join(", ");
  const manifest=verified.map(e=>({
    file:e.file,name:e.name,exportName:e.exportName,language:e.language,wrapperName:e.wrapperName,
    elfBytes:e.elfBytes,semanticHash:e.semanticHash,abiKind:e.abiKind??"scalar-i64-v1"
  }));
  return `# Auto-generated GS Code Strangler-Fig Service Bundle (Python 3).
${imports.join("\n")}

GS_MIGRATION_MANIFEST = ${JSON.stringify(manifest,null,2)}
__all__ = [${allList}${allList?", ":""}"GS_MIGRATION_MANIFEST"]
`;
}

export function generateResidentTypeScriptBridge(receipt,{
  elfPath,
  parameters,
  resultType,
  functionName
}={}){
  if(!receipt||receipt.status!=="verified"||!receipt.resident){
    throw new Error("Expected a verified resident compileMigratedToLinuxElf receipt");
  }
  const parsed=parameters&&resultType
    ?{parameters,resultType}
    :parseParameterTypes(receipt.nativeSource,receipt.wrapperName);
  if(!parsed)throw new Error("Could not determine parameter and result types for resident bridge generation");
  const fnName=jsIdent(functionName??receipt.name);
  const openName="open"+fnName.split("_").map(s=>s?s[0].toUpperCase()+s.slice(1):"").join("")+"Resident";
  const binPath=elfPath??`./${receipt.wrapperName}.elf`;
  const hasRecords=Boolean(receipt.inputParameters&&receipt.flatParameters);
  const receiptParams=receipt.parameters??[];
  const sigParams=hasRecords
    ?receipt.inputParameters.map(p=>({name:p.source,type:p.type,jsNumber:Boolean(p.jsNumber)}))
    :parsed.parameters.map((p,idx)=>({...p,jsNumber:Boolean(receiptParams[idx]?.jsNumber)}));
  const argsList=sigParams.map(p=>jsIdent(p.name));
  const typedArgs=sigParams.map(p=>`${jsIdent(p.name)}: ${tsTypeFor(p.type,p.jsNumber)}`).join(", ");
  const resultJsNumber=Boolean(receipt.resultJsNumber);
  const tsRet=tsTypeFor(parsed.resultType,resultJsNumber);
  const flatSlots=hasRecords
    ?receipt.flatParameters.map(fp=>({
      expr:jsAccessExpr(receipt.inputParameters[fp.sourceIndex].source,fp.path),
      type:fp.type,
      jsNumber:Boolean(fp.jsNumber)
    }))
    :sigParams.map(p=>({expr:jsIdent(p.name),type:p.type,jsNumber:Boolean(p.jsNumber)}));

  const safeIntGuards=flatSlots
    .filter(s=>s.jsNumber&&s.type==="int")
    .map(s=>`    if (typeof ${s.expr} !== "number" || !Number.isSafeInteger(${s.expr})) return Promise.reject(new GsDomainViolationError(${JSON.stringify(receipt.name)}, 3));`)
    .join("\n");

  const encodeLines=["    const __regLens = [];","    const __scalars = [];","    const __regPayloads = [];"];
  for(const s of flatSlots){
    if(s.type==="text"){
      encodeLines.push(`    { const __b = Buffer.from(String(${s.expr}), "utf16le"); const __l = Buffer.alloc(8); __l.writeBigInt64LE(BigInt(__b.length / 2), 0); __regLens.push(__l); __regPayloads.push(__b); }`);
    }else if(s.type==="ints"){
      encodeLines.push(`    { const __v = ${s.expr}; const __l = Buffer.alloc(8); __l.writeBigInt64LE(BigInt(__v.length), 0); const __b = Buffer.alloc(__v.length * 8); for (let __i = 0; __i < __v.length; __i++) __b.writeBigInt64LE(BigInt(__v[__i]), __i * 8); __regLens.push(__l); __regPayloads.push(__b); }`);
    }else{
      const expr=s.type==="bool"?`(${s.expr} ? 1n : 0n)`:`BigInt(${s.expr})`;
      encodeLines.push(`    { const __b = Buffer.alloc(8); __b.writeBigInt64LE(${expr}, 0); __scalars.push(__b); }`);
    }
  }
  encodeLines.push("    const __payload = Buffer.concat([...__regLens, ...__scalars, ...__regPayloads]);");

  const decodeExpr=parsed.resultType==="bool"
    ?"body.readBigInt64LE(0) !== 0n"
    :parsed.resultType==="ints"
      ?"(() => { const out = []; for (let i = 0; i < body.length; i += 8) out.push(body.readBigInt64LE(i)); return out; })()"
      :resultJsNumber
        ?"Number(body.readBigInt64LE(0))"
        :"body.readBigInt64LE(0)";

  return `// Auto-generated GS Code Resident Strangler-Fig Bridge (Zero-Spawn Persistent Pipe).
// Source: ${receipt.file} :: ${receipt.name}
// ABI: ${receipt.abiKind} (capacityBytes=${receipt.resident.capacityBytes})
// Semantic hash: ${receipt.semanticHash}
// Receipt hash:  ${receipt.receiptHash}
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dir = path.dirname(fileURLToPath(import.meta.url));
export const ELF_PATH = path.isAbsolute(${JSON.stringify(binPath)}) ? ${JSON.stringify(binPath)} : path.resolve(__dir, ${JSON.stringify(binPath)});
export const GS_SEMANTIC_HASH = ${JSON.stringify(receipt.semanticHash)};
export const GS_RECEIPT_HASH = ${JSON.stringify(receipt.receiptHash)};

export class GsDomainViolationError extends Error {
  constructor(fnName, exitCode) {
    super(\`GS ELF precondition violated for \${fnName} (exit \${exitCode})\`);
    this.name = "GsDomainViolationError";
    this.exitCode = exitCode;
  }
}

export function ${openName}({ elfPath = ELF_PATH } = {}) {
  const child = spawn(elfPath, [], { stdio: ["pipe", "pipe", "ignore"], env: { PATH: "" } });
  const stream = child.stdout[Symbol.asyncIterator]();
  let pending = Buffer.alloc(0);
  let tail = Promise.resolve();
  let closed = false;
  const exited = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (status, signal) => resolve({ status, signal }));
  });

  async function readExact(n) {
    const out = Buffer.alloc(n);
    let at = 0;
    while (at < n) {
      if (!pending.length) {
        const next = await stream.next();
        if (next.done) throw new Error("Resident GS ELF stdout closed unexpectedly");
        pending = Buffer.from(next.value.buffer, next.value.byteOffset, next.value.byteLength);
      }
      const take = Math.min(pending.length, n - at);
      pending.copy(out, at, 0, take);
      pending = pending.subarray(take);
      at += take;
    }
    return out;
  }

  async function exchange(payload) {
    await new Promise((resolve, reject) => child.stdin.write(payload, err => err ? reject(err) : resolve()));
    const header = await readExact(16);
    const status = header.readBigUInt64LE(0);
    const length = Number(header.readBigUInt64LE(8));
    if (status === 3n && length === 0) {
      throw new GsDomainViolationError(${JSON.stringify(receipt.name)}, 3);
    }
    if (status !== 0n) {
      throw new Error(\`Unexpected resident GS ELF status=\${status} length=\${length}\`);
    }
    const body = length > 0 ? await readExact(length) : Buffer.alloc(0);
    return ${decodeExpr};
  }

  /** (${typedArgs}) => Promise<${tsRet}> */
  function call(${argsList.join(", ")}) {
    if (closed) return Promise.reject(new Error("Resident GS ELF handle is closed"));
${safeIntGuards?safeIntGuards+"\n":""}${encodeLines.join("\n")}
    const __prom = tail.then(() => exchange(__payload));
    tail = __prom.then(() => {}, () => {});
    return __prom;
  }

  async function close() {
    if (closed) return exited;
    closed = true;
    await tail;
    child.stdin.end();
    const res = await exited;
    if (res.status !== 0 || res.signal !== null) {
      throw new Error(\`Resident GS ELF exited abnormally: status=\${res.status} signal=\${res.signal}\`);
    }
    return res;
  }

  return Object.freeze({ pid: child.pid, call, close });
}
`;
}

export function generateResidentPythonBridge(receipt,{
  elfPath,
  parameters,
  resultType,
  functionName
}={}){
  if(!receipt||receipt.status!=="verified"||!receipt.resident){
    throw new Error("Expected a verified resident compileMigratedToLinuxElf receipt");
  }
  const parsed=parameters&&resultType
    ?{parameters,resultType}
    :parseParameterTypes(receipt.nativeSource,receipt.wrapperName);
  if(!parsed)throw new Error("Could not determine parameter and result types for resident bridge generation");
  const fnName=pyIdent(functionName??receipt.name);
  const className=fnName.split("_").map(s=>s?s[0].toUpperCase()+s.slice(1):"").join("")+"Resident";
  const binPath=elfPath??`./${receipt.wrapperName}.elf`;
  const hasRecords=Boolean(receipt.inputParameters&&receipt.flatParameters);
  const sigParams=hasRecords
    ?receipt.inputParameters.map(p=>({name:p.source,type:p.type}))
    :parsed.parameters;
  const argsDef=sigParams.map(p=>`${pyIdent(p.name)}: ${pyTypeFor(p.type)}`).join(", ");
  const pyRet=pyTypeFor(parsed.resultType);
  const flatSlots=hasRecords
    ?receipt.flatParameters.map(fp=>({
      expr:pyAccessExpr(receipt.inputParameters[fp.sourceIndex].source,fp.path),
      type:fp.type
    }))
    :parsed.parameters.map(p=>({expr:pyIdent(p.name),type:p.type}));

  const encLines=["        _reg_lens = []","        _scalars = []","        _reg_payloads = []"];
  for(const s of flatSlots){
    if(s.type==="text"){
      encLines.push(`        _b = str(${s.expr}).encode("utf-16-le")`);
      encLines.push("        _reg_lens.append(struct.pack('<q', len(_b) // 2))");
      encLines.push("        _reg_payloads.append(_b)");
    }else if(s.type==="ints"){
      encLines.push(`        _v = list(${s.expr})`);
      encLines.push("        _reg_lens.append(struct.pack('<q', len(_v)))");
      encLines.push("        _reg_payloads.append(struct.pack(f'<{len(_v)}q', *[int(x) for x in _v]) if _v else b'')");
    }else{
      const expr=s.type==="bool"?`(1 if ${s.expr} else 0)`:`int(${s.expr})`;
      encLines.push(`        _scalars.append(struct.pack('<q', ${expr}))`);
    }
  }
  encLines.push("        payload = b''.join(_reg_lens + _scalars + _reg_payloads)");

  const decodeLines=parsed.resultType==="bool"
    ?"        return struct.unpack('<q', body)[0] != 0"
    :parsed.resultType==="ints"
      ?"        return list(struct.unpack(f'<{len(body)//8}q', body)) if body else []"
      :"        return struct.unpack('<q', body)[0]";

  return `# Auto-generated GS Code Resident Strangler-Fig Bridge (Zero-Spawn Persistent Pipe).
# Source: ${receipt.file} :: ${receipt.name}
# ABI: ${receipt.abiKind} (capacityBytes=${receipt.resident.capacityBytes})
# Semantic hash: ${receipt.semanticHash}
# Receipt hash:  ${receipt.receiptHash}
import os
import struct
import subprocess

_DIR = os.path.dirname(os.path.abspath(__file__))
ELF_PATH = ${JSON.stringify(binPath)} if os.path.isabs(${JSON.stringify(binPath)}) else os.path.join(_DIR, ${JSON.stringify(binPath)})
GS_SEMANTIC_HASH = ${JSON.stringify(receipt.semanticHash)}
GS_RECEIPT_HASH = ${JSON.stringify(receipt.receiptHash)}


class GsDomainViolationError(ValueError):
    def __init__(self, fn_name: str, exit_code: int) -> None:
        super().__init__(f"GS ELF precondition violated for {fn_name} (exit {exit_code})")
        self.exit_code = exit_code


class ${className}:
    def __init__(self, elf_path: str = ELF_PATH) -> None:
        self._proc = subprocess.Popen(
            [elf_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env={"PATH": ""},
            bufsize=0,
        )

    def __enter__(self) -> "${className}":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()

    def _read_exact(self, n: int) -> bytes:
        assert self._proc.stdout is not None
        chunks = []
        rem = n
        while rem > 0:
            chunk = self._proc.stdout.read(rem)
            if not chunk:
                raise RuntimeError("Resident GS ELF stdout closed unexpectedly")
            chunks.append(chunk)
            rem -= len(chunk)
        return b"".join(chunks)

    def call(self, ${argsDef}) -> ${pyRet}:
        assert self._proc.stdin is not None
${encLines.join("\n")}
        self._proc.stdin.write(payload)
        self._proc.stdin.flush()
        header = self._read_exact(16)
        status, length = struct.unpack("<QQ", header)
        if status == 3 and length == 0:
            raise GsDomainViolationError(${JSON.stringify(receipt.name)}, 3)
        if status != 0:
            raise RuntimeError(f"Unexpected resident GS ELF status={status} length={length}")
        body = self._read_exact(length) if length > 0 else b""
${decodeLines}

    def close(self) -> None:
        if self._proc.stdin and not self._proc.stdin.closed:
            self._proc.stdin.close()
        rc = self._proc.wait(timeout=3.0)
        if rc != 0:
            raise RuntimeError(f"Resident GS ELF exited abnormally: rc={rc}")
`;
}

export function generateResidentBundleIndexJs(entries){
  const verified=assignUniqueExportNames(entries.filter(e=>e.status==="verified-elf"&&e.tsBridgeFile),jsIdent);
  const imports=[];
  const methodLines=[];
  for(const e of verified){
    const fn=jsIdent(e.name);
    const ex=e.exportName;
    if(e.resident&&e.tsResidentBridgeFile){
      const openName=`open${fn.replace(/(^|_)([a-zA-Z0-9])/g,(_,__,c)=>c.toUpperCase())}Resident`;
      const openAlias=`_open_${ex}`;
      const mod="./"+e.tsResidentBridgeFile.replace(/^bridges\//,"");
      imports.push(`import { ${openName} as ${openAlias} } from ${JSON.stringify(mod)};`);
      methodLines.push(`    async ${ex}(...args) {\n      if (!handles.has(${JSON.stringify(ex)})) handles.set(${JSON.stringify(ex)}, ${openAlias}());\n      try {\n        return await handles.get(${JSON.stringify(ex)}).call(...args);\n      } catch (err) {\n        if (err && err.name === "GsDomainViolationError") throw new GsDomainViolationError(err.message, err.exitCode ?? 3);\n        throw err;\n      }\n    }`);
    }else{
      const mod="./"+e.tsBridgeFile.replace(/^bridges\//,"");
      imports.push(`import { ${fn} as _oneshot_${ex} } from ${JSON.stringify(mod)};`);
      methodLines.push(`    async ${ex}(...args) {\n      try {\n        return _oneshot_${ex}(...args);\n      } catch (err) {\n        if (err && err.name === "GsDomainViolationError") throw new GsDomainViolationError(err.message, err.exitCode ?? 3);\n        throw err;\n      }\n    }`);
    }
  }
  const manifest=verified.map(e=>({
    file:e.file,name:e.name,exportName:e.exportName,language:e.language,wrapperName:e.wrapperName,
    elfBytes:e.elfBytes,semanticHash:e.semanticHash,abiKind:e.abiKind??"scalar-i64-v1",
    resident:Boolean(e.resident)
  }));
  return `// Auto-generated GS Code Unified Resident Service Bundle (ESM).
// Lazily spawns zero-spawn resident ELF pipes for resident-compiled functions
// and seamlessly delegates scalar/one-shot functions through their verified ELFs.
${imports.join("\n")}

export const GS_RESIDENT_MANIFEST = ${JSON.stringify(manifest,null,2)};

export class GsDomainViolationError extends Error {
  constructor(message, exitCode = 3) {
    super(message);
    this.name = "GsDomainViolationError";
    this.exitCode = exitCode;
  }
}

export function openMigratedService() {
  const handles = new Map();
  return {
${methodLines.join(",\n")}${methodLines.length?",\n":""}    activeResidents() {
      return [...handles.keys()];
    },
    async close() {
      const errs = [];
      for (const h of handles.values()) {
        try { await h.close(); } catch (err) { errs.push(err); }
      }
      handles.clear();
      if (errs.length) throw errs[0];
    }
  };
}
`;
}

export function generateResidentBundleIndexPy(entries){
  const verified=assignUniqueExportNames(entries.filter(e=>e.status==="verified-elf"&&e.pyBridgeFile),pyIdent);
  const imports=[];
  const methods=[];
  for(const e of verified){
    const fn=pyIdent(e.name);
    const ex=e.exportName;
    if(e.resident&&e.pyResidentBridgeFile){
      const clsName=`${fn.replace(/(^|_)([a-zA-Z0-9])/g,(_,__,c)=>c.toUpperCase())}Resident`;
      const clsAlias=`_Res_${ex}`;
      const mod=e.pyResidentBridgeFile.replace(/^bridges\//,"").replace(/\.py$/,"");
      imports.push(`from ${mod} import ${clsName} as ${clsAlias}`);
      methods.push(`    def ${ex}(self, *args):\n        h = self._handles.get(${JSON.stringify(ex)})\n        if h is None:\n            h = ${clsAlias}()\n            self._handles[${JSON.stringify(ex)}] = h\n        try:\n            return h.call(*args)\n        except Exception as err:\n            if type(err).__name__ == "GsDomainViolationError":\n                raise GsDomainViolationError(str(err), getattr(err, "exit_code", 3)) from err\n            raise`);
    }else{
      const mod=e.pyBridgeFile.replace(/^bridges\//,"").replace(/\.py$/,"");
      imports.push(`from ${mod} import ${fn} as _oneshot_${ex}`);
      methods.push(`    def ${ex}(self, *args, **kwargs):\n        try:\n            return _oneshot_${ex}(*args, **kwargs)\n        except Exception as err:\n            if type(err).__name__ == "GsDomainViolationError":\n                raise GsDomainViolationError(str(err), getattr(err, "exit_code", 3)) from err\n            raise`);
    }
  }
  const manifest=verified.map(e=>({
    file:e.file,name:e.name,exportName:e.exportName,language:e.language,wrapperName:e.wrapperName,
    elfBytes:e.elfBytes,semanticHash:e.semanticHash,abiKind:e.abiKind??"scalar-i64-v1",
    resident:Boolean(e.resident)
  }));
  const pyManifestJson=JSON.stringify(manifest);
  return `# Auto-generated GS Code Unified Resident Service Bundle (Python 3).
# Use as a context manager: with MigratedService() as svc: ...
import json
${imports.join("\n")}

class GsDomainViolationError(ValueError):
    def __init__(self, message, exit_code=3):
        super().__init__(message)
        self.exit_code = exit_code

GS_RESIDENT_MANIFEST = json.loads(${JSON.stringify(pyManifestJson)})


class MigratedService:
    def __init__(self) -> None:
        self._handles = {}

    def __enter__(self) -> "MigratedService":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()

    def active_residents(self) -> list[str]:
        return list(self._handles.keys())

${methods.join("\n\n")}

    def close(self) -> None:
        first_err = None
        for h in list(self._handles.values()):
            try:
                h.close()
            except Exception as err:
                if first_err is None:
                    first_err = err
        self._handles.clear()
        if first_err is not None:
            raise first_err


__all__ = ["MigratedService", "GS_RESIDENT_MANIFEST", "GsDomainViolationError"]
`;
}
