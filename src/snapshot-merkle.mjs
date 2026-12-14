// Semantic identity of the existing ordered canonical record blocks.
// Neither legacy snapshot hashes nor physical compression/routing metadata
// participate in this identity. The versioned domain separates it from a
// SHA-256 of the entire legacy JSON stream.
import {hashObject,snapshotCollectionPaths,snapshotRecordBlocks} from "./snapshot.mjs";

export const snapshotMerkleSchema="gs-code/snapshot-merkle-v1";
const sequenceSchema="gs-code/snapshot-sequence-v1";
const required=["inputs","nodes","edges","effects","boundaries","diagnostics"];
const hashPattern=/^[a-f0-9]{64}$/;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const at=(v,location)=>location.split(".").reduce((x,k)=>x?.[k],v);
const fail=message=>{throw new Error("GS snapshot Merkle: "+message);};

export function snapshotSemanticHeader(graph){
  const {snapshotHash,...fields}=graph;
  const header={...fields,...(object(fields.flow)?{flow:{...fields.flow}}:{}),
    ...(object(fields.interfaces)?{interfaces:{...fields.interfaces}}:{})};
  for(const name of snapshotCollectionPaths){
    const [parent,child]=name.split(".");
    if(child!==undefined){if(object(header[parent]))delete header[parent][child];}
    else delete header[parent];
  }
  return header;
}
function checkedRef(ref){
  if(!object(ref)||typeof ref.hash!=="string"||!hashPattern.test(ref.hash)||
    !Number.isSafeInteger(ref.count)||ref.count<1||ref.count>512)fail("invalid block reference");
  return {hash:ref.hash,count:ref.count};
}

// Only directory metadata is read here. The ordered block sequence commits
// to its length, boundaries and each independently verifiable byte object.
export function snapshotMerkleIdentity({header,collections}){
  if(!object(header)||header.schema!=="gs-code/graph-v1"||Object.hasOwn(header,"snapshotHash")||
    !object(collections))fail("invalid semantic directory");
  const {snapshotIdentity,...semanticHeader}=header;
  if(snapshotIdentity!==undefined&&snapshotIdentity!==snapshotMerkleSchema)fail("unknown identity scheme");
  for(const name of Object.keys(collections))if(!snapshotCollectionPaths.includes(name))fail("unknown collection "+name);
  for(const name of required)if(!Object.hasOwn(collections,name))fail("missing collection "+name);
  if(header.flow!==undefined){
    if(!object(header.flow)||header.flow.schema!=="gs-code/flow-v1")fail("invalid flow header");
    for(const name of ["flow.ports","flow.edges","flow.boundaries"])
      if(!Object.hasOwn(collections,name))fail("missing collection "+name);
  }
  if(header.interfaces!==undefined&&(!object(header.interfaces)||header.interfaces.schema!=="gs-code/interfaces-v1"||
    !Object.hasOwn(collections,"interfaces.facts")))fail("invalid interface header");
  const sequences=[];
  for(const name of snapshotCollectionPaths){
    if(at(header,name)!==undefined)fail("inline collection "+name);
    if(!Object.hasOwn(collections,name))continue;
    if(name.includes(".")&&!object(header[name.split(".")[0]]))fail("missing collection parent "+name);
    const refs=collections[name];
    if(!Array.isArray(refs))fail("invalid collection "+name);
    const blocks=refs.map(checkedRef);
    const count=blocks.reduce((n,b)=>n+b.count,0);
    if(!Number.isSafeInteger(count))fail("collection count overflow");
    const root=hashObject({schema:sequenceSchema,collection:name,count,blocks});
    sequences.push({collection:name,count,root});
  }
  const manifest={schema:snapshotMerkleSchema,headerHash:hashObject(semanticHeader),sequences};
  return {schema:snapshotMerkleSchema,root:hashObject(manifest),manifest};
}

export function snapshotMerkleDirectory(graph){
  const header=snapshotSemanticHeader(graph),collections={};
  for(const name of snapshotCollectionPaths){
    const records=at(graph,name);
    if(records===undefined)continue;
    if(!Array.isArray(records))fail("invalid collection "+name);
    collections[name]=Array.from(snapshotRecordBlocks(records),block=>({hash:hashObject(block),count:block.length}));
  }
  return {header,collections,...snapshotMerkleIdentity({header,collections})};
}

export function verifySnapshotMerkleBlock(reference,records){
  const {hash,count}=checkedRef(reference);
  if(!Array.isArray(records)||records.length!==count||hashObject(records)!==hash)fail("block fingerprint mismatch");
  return true;
}
