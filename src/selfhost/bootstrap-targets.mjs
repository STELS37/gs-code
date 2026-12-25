// The compiler and self-description consume the same source/target registry.
// Presentation targets remain separate from the proof toolchain's source list.
import {selfhostModules,mlkemProtocolModule,mldsaProtocolModule,storageOwnershipModule,readSelfhostSource,nativeSourceCompilerModule,nativeSourceCommandModule,nativeRecordBootstrapModules} from "./modules.mjs";
import {createHash} from "node:crypto";
import {wireBootstrapTargets} from "../stdlib/wire-targets.mjs";
import {compressionBootstrapTargets} from "../stdlib/compression-targets.mjs";
import {pngDecodeBootstrapTargets} from "../stdlib/png-decode-targets.mjs";
import {rasterImageBootstrapTargets} from "../stdlib/raster-image-targets.mjs";
import {compileNativeLinuxFrontend} from "../native-machine-linux-frontend.mjs";
import {emitNativeModule} from "../native-codegen.mjs";
import {emitNativePythonScalarModule} from "../native-python-codegen.mjs";

import {emitNativePhysicalBufferModule} from "../native-physical-buffer.mjs";

import {compileNativeRecordBuffer} from "../native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../native-machine-linux.mjs";
import {runNativeProgram} from "../native-language.mjs";
import {nativeFunctions as storageLayout} from "../../scripts/legacy-archive/generated/native-storage.mjs";

// The two files are one bootstrap projection: executable bytes and the
// independently checked receipt consumed by the lightweight launcher.
const mappedIndexEntry="index_lookup_ordinal_compact",
  mappedIndexOptions=Object.freeze({kind:"u32",entryDomains:{stride:[9,41],count:[0,65536]},
    resident:{capacityBytes:(3+65536*10)*4},fileRegion:{dynamic:true},
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}});
const mappedIndexImage=Object.freeze({source:"selfhost/index-search.gs",linuxEntry:mappedIndexEntry,
  linuxOptions:mappedIndexOptions});
const utf8SourceImage=Object.freeze({source:"selfhost/utf8.gs",linuxEntry:"utf8_source_frame",
  linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,
    entryDomains:{n:[0,4294967295],ordinal:[0,4294967295]},
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}})});
const scalarLinkImage=Object.freeze({source:"selfhost/elf-scalar-link.gs",dependencies:["selfhost/elf.gs","selfhost/elf-scalar-check.gs"],linuxEntry:"elink_scalar",
  linuxOptions:Object.freeze({kind:"u32",zeroOwned:true,
    entryDomains:{n:[0,6],c:[1,2147483647],g:[0,2147483647]},
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}})});
const unifiedCompiler=Object.freeze({...nativeSourceCompilerModule,frontendMode:"compiler-unified"});
const commandCompiler=Object.freeze({...nativeSourceCommandModule,frontendMode:"compiler-command",frontendIsolation:false});
export const bootstrapTargets=Object.freeze([
  ...rasterImageBootstrapTargets,...pngDecodeBootstrapTargets,...compressionBootstrapTargets,
  ...wireBootstrapTargets,
  {...scalarLinkImage,output:"generated/native-elf-scalar-link-linux.elf",target:"linux-image",binary:true},
  {...scalarLinkImage,output:"../scripts/legacy-archive/generated/native-elf-scalar-link-linux.mjs",target:"linux-receipt"},
  {source:"selfhost/utf8.gs",output:"../scripts/legacy-archive/generated/native-utf8.mjs",target:"record-buffer",
    recordEntries:["utf8_decode","utf8_encode","utf8_source_frame"],recordKind:"u32",
    recordDomains:{n:[0,4294967295],ordinal:[0,4294967295]}},
  {...utf8SourceImage,output:"generated/native-utf8-source-linux.elf",target:"linux-image",binary:true},
  {...utf8SourceImage,output:"../scripts/legacy-archive/generated/native-utf8-source-linux.mjs",target:"linux-receipt"},
  ...selfhostModules.map(m=>({...m,target:"javascript"})),
  ...nativeRecordBootstrapModules.flatMap(m=>{
    const stem=m.source.replace("selfhost/","generated/native-").replace(/\.gs$/,"");
    return m.tableEntry?[{...m,output:stem+".s32",target:"word-table",binary:true}]:[
      {...m,output:stem+"-linux.elf",target:"linux-image",binary:true},
      {...m,output:stem+"-linux.mjs",target:"linux-receipt"}
    ];
  }),
  {...unifiedCompiler,output:"generated/native-source-compiler-linux.elf",target:"frontend-image",binary:true},
  {...unifiedCompiler,output:"generated/native-source-compiler-linux.json",target:"frontend-receipt"},
  {...commandCompiler,output:"generated/gs-native-linux.elf",target:"frontend-image",binary:true},
  {...commandCompiler,output:"generated/gs-native-linux.json",target:"frontend-receipt"},
  {source:"selfhost/storage-tree.gs",output:"../scripts/legacy-archive/generated/native-storage-tree.mjs",target:"record-buffer"},
  {...storageOwnershipModule,output:"../scripts/legacy-archive/generated/native-storage-ownership.mjs",target:"record-buffer",
    recordEntries:["owner_retain","owner_begin","owner_drain","owner_drop"],recordKind:"u32",recordMinimumRecords:8,
    recordWordABI:true,recordDomains:{p:[8,1073741820],n:[0,65536]}},
  {source:"selfhost/row-page.gs",output:"../scripts/legacy-archive/generated/native-row-page.mjs",target:"record-buffer",
    recordEntries:["row_page_slots","row_page_word_bits","row_slot_claim","row_slot_write","row_page_reserve","row_page_release","row_page_prefix","row_page_claim_batch","row_page_bits_apply","row_page_transition","row_page_bits_project","row_page_prefix_owned","row_page_prefix_counted","row_page_transition_resident","row_span_init","row_span_take","row_span_release","storage_segment_choose","row_root_register","row_root_ready","row_root_publish","row_catalog_patch","row_radix_header","row_radix_child","row_radix_bound","row_radix_traverse","row_page_column_at","row_page_columns_patch","row_variable_build","row_variable_slot","row_span_directory_insert","row_span_directory_remove","row_span_directory_lookup"],
    recordKind:"u32",recordMinimumRecords:4,recordWordABI:true,recordDomains:{word:[0,4294967295],slot:[0,127],n:[0,128],count:[0,1073741823],need:[1,4294967295],batchCount:[0,214748364],pageCount:[0,32],tag:[1,8],low:[0,4294967295],high:[0,4294967295],fingerprint:[0,4294967295],segment:[1,4294967295],nodeOffset:[32,4294967288],depth:[0,32],column:[0,357913939],firstColumn:[0,357913939],columnCount:[0,357913939],directoryBase:[8,1073741823],directoryCapacity:[1,1073741823],base:[8,1073741823],capacity:[1,1073741823],start:[0,4294967295],stride:[8,4294967295],slots:[1,128],header:[32,4294967288],bytes:[1,4294967295],offset:[32,4294967295]}},
  {source:"selfhost/primary-order.gs",output:"../scripts/legacy-archive/generated/native-primary-order.mjs",target:"record-buffer",
    recordEntries:["primary_order_pack","primary_order_unpack"],recordKind:"u32",recordMinimumRecords:769,
    recordDomains:{base:[1,4294967295],head:[0,4294967295],n:[0,128]}},
  {source:"selfhost/source-dictionary.gs",output:"../scripts/legacy-archive/generated/native-source-dictionary.mjs",target:"record-buffer",
    recordEntries:["source_dictionary_resolve"],recordKind:"u32",recordMinimumRecords:4,
    recordDomains:{a:[0,536870910],e:[0,536870910],n:[0,536870910]}},
  {source:"selfhost/primary-sort.gs",output:"../scripts/legacy-archive/generated/native-primary-sort.mjs",target:"record-buffer",
    recordEntries:["primary_sort"],recordKind:"u32",recordMinimumRecords:529,recordDomains:{n:[0,128],passes:[0,8]}},
  {source:"selfhost/primary-directory.gs",output:"../scripts/legacy-archive/generated/native-primary-directory.mjs",target:"record-buffer",
    recordEntries:["primary_key_page_width","primary_key_page_promote","primary_key_page_demote","primary_key_page_slot","primary_key_page_get","primary_key_page_apply","primary_key_hash","primary_key_hash_finish","primary_key_fingerprint"],
    recordKind:"u32",recordMinimumRecords:384,recordWordABI:true,recordDomains:{key:[-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER],n:[0,128],count:[0,384],seed:[0,4294967295],state:[0,4294967295]}},
  {source:"selfhost/primary-directory.gs",output:"../scripts/legacy-archive/generated/native-primary-directory-resident.mjs",target:"record-buffer",
    recordEntries:["primary_key_page_resident"],recordKind:"u32",recordMinimumRecords:2,
    recordWordABI:true,recordDomains:{n:[0,128]}},
  ...["s32","safe64"].map(kind=>({source:"selfhost/ordered-page.gs",
    output:kind==="safe64"?"../scripts/legacy-archive/generated/native-ordered-page.mjs":"../scripts/legacy-archive/generated/native-ordered-page-s32.mjs",target:"record-buffer",
    recordEntries:["ordered_page_bound"],recordKind:kind,
    recordDomains:{needle:[-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER],start:[0,1],stride:[1,2],n:[0,128]}})),
  {source:"selfhost/index-search.gs",output:"../scripts/legacy-archive/generated/native-index-search.mjs",target:"record-buffer",
    recordEntries:["index_lookup_batch"],recordKind:"u32",recordWordABI:true,
    recordDomains:{stride:[9,41],count:[0,256]}},
  {...mappedIndexImage,output:"generated/native-index-search-linux.elf",target:"linux-image",binary:true},
  {...mappedIndexImage,output:"../scripts/legacy-archive/generated/native-index-search-linux.mjs",target:"linux-receipt"},
  {source:"selfhost/search.gs",output:"../scripts/legacy-archive/generated/native-search-kernel.mjs",target:"record-buffer",
    recordEntries:["search_header","search_stem","search_stem_text"],recordKind:"u32"},
  {source:"selfhost/binary.gs",output:"../scripts/legacy-archive/generated/native-binary-geometry.mjs",target:"record-buffer",
    recordEntries:["binary_block_bytes","binary_tag_bytes","binary_header_bytes","binary_floor_blocks","binary_blocks","binary_physical_bytes","binary_record_offset","binary_record_length"],
    recordKind:"u8",recordDomains:{n:[0,Number.MAX_SAFE_INTEGER],index:[0,137438953471]}},
  {source:"selfhost/sha256.gs",output:"../scripts/legacy-archive/generated/native-sha256.mjs",target:"record-buffer",
    recordEntries:["sha256_compress","sha256_hmac_seed","sha256_batch"],recordKind:"u32",recordMinimumRecords:96,
    recordDomains:{mask:[0,4294967295],n:[0,Math.floor((65536-96*4)/64)]},recordInitial:"sha256_workspace"},
  {source:"selfhost/mlkem-polynomial.gs",output:"../scripts/legacy-archive/generated/native-mlkem-polynomial.mjs",target:"record-buffer",
    recordEntries:["mlkem_forward","mlkem_inverse","mlkem_multiply_ntts","mlkem_multiply","mlkem_reduce_product",
      "mlkem_poly_add","mlkem_poly_sub","mlkem_compress_poly","mlkem_decompress_poly","mlkem_noise","mlkem_dot"],
    recordKind:"u16",recordMinimumRecords:768,recordDomains:{n:[0,11075584],bits:[1,11],eta:[2,3],count:[1,4]},
    recordInitial:"mlkem_workspace"},
  {source:"selfhost/mldsa-polynomial.gs",output:"../scripts/legacy-archive/generated/native-mldsa-polynomial.mjs",target:"record-buffer",
    recordEntries:["mldsa_forward","mldsa_inverse","mldsa_multiply_ntts","mldsa_multiply","mldsa_mul",
      "mldsa_poly_add","mldsa_poly_sub","mldsa_power_high_poly","mldsa_power_low_poly",
      "mldsa_high_poly","mldsa_low_poly","mldsa_hint_poly","mldsa_use_hint_poly","mldsa_scale_public","mldsa_norm","mldsa_dot"],
    recordKind:"u32",recordMinimumRecords:768,recordDomains:{a:[0,8380416],b:[0,8380416],gamma:[95232,261888],bound:[1,524288],count:[1,7]},
    recordInitial:"mldsa_workspace"},
  {source:"selfhost/word-polynomial.gs",output:"../scripts/legacy-archive/generated/native-word-polynomial.mjs",target:"record-buffer",
    recordEntries:["wp_dimension","wp_workspace_words","wp_status_word","wp_canonical","wp_compose","wp_power","wp_value","wp_transform","wp_apply"],
    recordKind:"u32",recordMinimumRecords:172,recordInitial:"wp_workspace",
    recordDomains:{n:[0,4294967295],x:[0,4294967295]}},
  {source:"selfhost/keccak.gs",output:"../scripts/legacy-archive/generated/native-keccak.mjs",target:"record-buffer",
    recordEntries:["keccak_permute","keccak_absorb","keccak_absorb_batch"],recordKind:"u32",recordMinimumRecords:200,
    recordDomains:{n:[0,42],rate:[18,42],blocks:[0,Math.floor((16384-158)/18)]},recordInitial:"keccak_workspace"},
  {...mlkemProtocolModule,output:"../scripts/legacy-archive/generated/native-mlkem-protocol.mjs",target:"record-buffer",
    recordEntries:["kem_protocol","kem_arena_words","kem_input_base","kem_extra_base","kem_status_word","kem_start_word","kem_length_word"],
    recordKind:"u32",recordMinimumRecords:968,recordInitial:"kem_workspace",
    recordDomains:{mode:[0,2],k:[2,4],budget:[1,4294967295]}},
  {...mldsaProtocolModule,output:"../scripts/legacy-archive/generated/native-mldsa-protocol.mjs",target:"record-buffer",
    recordEntries:["dsa_protocol","dsa_min_words","dsa_input_base","dsa_signature_base","dsa_random_base","dsa_message_base","dsa_status_word","dsa_start_word","dsa_length_word"],
    recordKind:"u32",recordMinimumRecords:968,recordInitial:"dsa_workspace",
    recordDomains:{mode:[0,2],set:[44,87],budget:[1,4294967295],messageBytes:[0,4294837567]}},
  {source:"selfhost/aes-gcm.gs",output:"../scripts/legacy-archive/generated/native-aes-gcm.mjs",target:"record-buffer",
    recordEntries:["gcm_header_words","gcm_record_bytes","aes256_expand","aes256_block","aes256_gcm_seal","aes256_gcm_open"],recordKind:"u32",recordMinimumRecords:104,
    recordDomains:{ab:[0,4096],db:[0,4096],an:[0,65536],dn:[0,65536]}},
  {"source":"selfhost/layout.gs","output":"../scripts/legacy-archive/generated/native-layout.mjs","target":"javascript"},
  {"source":"selfhost/layout.gs","output":"generated/native_layout.py","target":"python"},
  {"source":"selfhost/vector.gs","output":"../scripts/legacy-archive/generated/native-vector.mjs","target":"javascript"},
  {"source":"selfhost/vector.gs","output":"generated/native_vector.py","target":"python"},
  {"source":"selfhost/motion.gs","output":"../scripts/legacy-archive/generated/native-motion.mjs","target":"javascript"},
  {"source":"selfhost/motion.gs","output":"generated/native_motion.py","target":"python"},
  {"source":"selfhost/affine.gs","output":"../scripts/legacy-archive/generated/native-affine.mjs","target":"javascript"},
  {"source":"selfhost/affine.gs","output":"generated/native_affine.py","target":"python"},
  {"source":"selfhost/raster.gs","output":"../scripts/legacy-archive/generated/native-raster.mjs","target":"javascript"},
  {source:"selfhost/raster-pixels.gs",output:"../scripts/legacy-archive/generated/native-raster-pixels.mjs",target:"record-buffer",
    recordEntries:["rp_fill","rp_tables","rp_gradient","rp_threshold","rp_resolve","rp_program","rp_tile","rp_phase_row","rp_ramp"],recordKind:"u32",recordWordABI:true,
    recordDomains:{start:[0,16384],count:[0,4096],value:[0,4294967295],opacity:[0,255],stride:[1,5],w:[1,32],h:[1,32],
      n:[0,65536],phaseCount:[0,64],projection:[-9007199254740991,9007199254740991],
      delta:[-760000000,760000000],d:[0,35184372088831],from:[0,4294967295],to:[0,4294967295]}},
  {source:"selfhost/raster-pixels.gs",linuxEntry:"rp_tile",linuxOptions:{kind:"u32",entryDomains:{n:[0,65536],w:[1,32],h:[1,32]}},
    output:"generated/native-raster-pixels-linux.elf",target:"linux-image",binary:true},
  {source:"selfhost/raster-pixels.gs",linuxEntry:"rp_tile",linuxOptions:{kind:"u32",entryDomains:{n:[0,65536],w:[1,32],h:[1,32]}},
    output:"../scripts/legacy-archive/generated/native-raster-pixels-linux.mjs",target:"linux-receipt"},

  {source:"selfhost/raster-geometry.gs",output:"../scripts/legacy-archive/generated/native-raster-geometry.mjs",target:"record-buffer",
    recordEntries:["rg_mask_band"],recordKind:"u16",recordMinimumRecords:0,recordWordABI:true,
    recordDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],left:[-8388608,8388607],right:[-8388608,8388607],
      top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
  {source:"selfhost/raster-geometry.gs",linuxEntry:"rg_mask_band",
    linuxOptions:{kind:"u16",minimumRecords:0,entryDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],
      left:[-8388608,8388607],right:[-8388608,8388607],top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
    output:"generated/native-raster-geometry-linux.elf",target:"linux-image",binary:true},
  {source:"selfhost/raster-geometry.gs",linuxEntry:"rg_mask_band",
    linuxOptions:{kind:"u16",minimumRecords:0,entryDomains:{n:[0,512],sy:[0,65535],startX:[0,64512],rows:[0,64],segments:[1,16],
      left:[-8388608,8388607],right:[-8388608,8388607],top:[-8388608,8388607],bottom:[-8388608,8388607],enabled:[0,1],nonzero:[0,1]}},
    output:"../scripts/legacy-archive/generated/native-raster-geometry-linux.mjs",target:"linux-receipt"},
  {"source":"selfhost/material.gs","output":"../scripts/legacy-archive/generated/native-material.mjs","target":"javascript"},
  {"source":"selfhost/curve.gs","output":"../scripts/legacy-archive/generated/native-curve.mjs","target":"javascript"},
  {"source":"selfhost/path.gs","output":"../scripts/legacy-archive/generated/native-path.mjs","target":"javascript"},
 ].map(Object.freeze));

// Physical programs have effect/address certificates rather than scalar
// function contracts; both families participate in the same fixed point.
export const physicalBootstrapTargets=Object.freeze([
  Object.freeze({source:"selfhost/storage-rotate.gs",output:"../scripts/legacy-archive/generated/native-storage-rotate.mjs",target:"physical-buffer"})
]);
// One physical storage projection is shared by bootstrap and measured
// alternative machine targets, including the unchanged mathematical IR.
export function compileStorageTreeVariant(program,width,options={}){
  if(width!==4&&width!==8)throw Error("Unknown storage record width");
  const reserved=Number(runNativeProgram(program,"avl_reserved",{}));
  const [a,b,c,d,h,total]=storageLayout.storage_record_layout(1n,BigInt(width)).map(Number);
  const kind=width===4?"u32":"exact64";
  const fields=[a,b,c].map(base=>({base,stride:width,offset:0,kind}))
    .concat([0,4].map(offset=>({base:d,stride:8,offset,kind:"u32"})),[{base:h,stride:1,offset:0,kind:"u8"}]);
  const entries=["avl_find","avl_insert","avl_remove","avl_resize","avl_rekey","avl_take","avl_region"];
  // These are physical entry boxes, derived from the region's address
  // span and the source-owned ancestor path, not new GS restrictions.
  const handle=[0,Math.floor(4294967296/total)-1],limit=[0,reserved-1],
    coordinate=[0,width===4?4294967295:Number.MAX_SAFE_INTEGER];
  const domains={root:handle,id:handle,limit,need:coordinate,offset:coordinate,length:coordinate,
    start:handle,count:handle};
  const entryDomains=Object.fromEntries(entries.map(name=>[name,Object.fromEntries(
    program.functions.find(f=>f.name===name).parameters.filter(p=>p.type==="int").map(p=>[p.name,domains[p.name]]))]));
  const code=compileNativeRecordBuffer(program,{fields,entries,minimumRecords:reserved,entryDomains,wordABI:true,...options});
  if(code.recordBytes!==total)throw Error("Storage record layout disagrees with physical projection");
  return code;
}
function emitStorageTree(program){
  const reserved=Number(runNativeProgram(program,"avl_reserved",{})),variants={};
  for(const width of [4,8]){
    const code=compileStorageTreeVariant(program,width);
    variants[width]={recordBytes:code.recordBytes,wordSignatures:code.wordSignatures,optimization:code.optimization,hex:Buffer.from(code.bytes).toString("hex")};
  }
  // Generate the private host adapter from the physical signatures. A
  // future change in representation needs no handwritten ABI migration.
  const cases=Object.entries(variants).map(([width,variant])=>{
    const methods=Object.entries(variant.wordSignatures).map(([name,sig])=>{
      const names=sig.parameters.map((_,i)=>"a"+i),ref="run["+JSON.stringify(name+"$word")+"]";
      const args=names.map((a,i)=>sig.parameters[i]==="i64"?"BigInt("+a+")":a);
      const converted=sig.parameters.includes("i64")||sig.result==="u32";
      const call=ref+"(capacity"+(args.length?","+args.join(","):"")+")";
      return JSON.stringify(name)+":"+(converted?"(capacity,"+names.join(",")+")=>"+
        (sig.result==="u32"?"("+call+")>>>0":call):ref);
    });
    return "  if(width==="+width+")return {"+methods.join(",")+"};";
  });
  return "// Generated GS record-buffer projections.\n"+
    "export const semanticHash="+JSON.stringify(program.semanticHash)+";\n"+
    "export const reservedRecords="+reserved+";\n"+
    "export const variants=Object.freeze("+JSON.stringify(variants)+");\n"+
    "export function bindTreeWords(width,run){\n"+cases.join("\n")+
    "\n  throw new Error(\"Unknown storage record width\");\n}\n";
}
export function emitBootstrapTarget(program,target,{source}={}){
  if(target.target==="javascript")return emitNativeModule(program);
  if(target.target==="python")return emitNativePythonScalarModule(program);

  if(target.target==="word-table"){
    const words=Array.from(runNativeProgram(program,target.tableEntry,{}));
    const bytes=Buffer.alloc(words.length*4);
    for(const [i,word] of words.entries()){
      if(typeof word!=="bigint"||word< -2147483648n||word>2147483647n)
        throw new Error("Bootstrap word table exceeds signed 32-bit representation");
      bytes.writeInt32LE(Number(word),4*i);
    }
    return bytes;
  }
  if(target.target==="physical-buffer")return emitNativePhysicalBufferModule(program);
  if(target.target==="frontend-image"||target.target==="frontend-receipt"){
    const {image,manifest}=compileNativeLinuxFrontend(program,{mode:target.frontendMode,isolate:target.frontendIsolation??true});
    if(target.target==="frontend-image")return image;
    const sourceHash=createHash("sha256").update(source??readSelfhostSource(target)).digest("hex");
    return JSON.stringify({sourceHash,manifest})+"\n";
  }
  if(target.target==="linux-image"||target.target==="linux-receipt"){
    const {image,manifest}=compileNativeLinuxExecutable(program,target.linuxEntry,{isolate:true,regionOptions:target.linuxOptions});
    if(target.target==="linux-image")return image;
    return "// Generated and independently decoded GS Linux executable receipt.\n"+
      "export const manifest="+JSON.stringify(manifest)+";\n";
  }

  if(target.target==="record-buffer"){
    if(target.recordEntries){
      const entries=target.recordEntries,kind=target.recordKind,width={u8:1,u16:2,s32:4,u32:4,safe64:8}[kind];
      if(!width)throw new Error("Unknown bootstrap record representation "+kind);
      const domains=target.recordDomains??{};
      const entryDomains=Object.fromEntries(program.functions.filter(f=>entries.includes(f.name)).map(f=>[f.name,
        Object.fromEntries(f.parameters.filter(p=>Object.hasOwn(domains,p.name)).map(p=>[p.name,domains[p.name]]))]));
      const code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:width,offset:0,kind}],entries,
        relocatable:true,multiRegion:true,entryDomains,minimumRecords:target.recordMinimumRecords??0,
        wordABI:target.recordWordABI??false,preciseDomains:target.recordPreciseDomains??false});
      const initial=target.recordInitial===undefined?undefined:Array.from(runNativeProgram(program,target.recordInitial,{}),Number);
      if(initial&&(!initial.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=2**(8*width)-1)||
        initial.length!==(target.recordMinimumRecords??0)))throw Error("Invalid bootstrap initial region");
      return "// Generated GS machine kernel; no algorithm is implemented in this loader.\n"+
        "export const semanticHash="+JSON.stringify(program.semanticHash)+";\n"+
        "export const kernelHex="+JSON.stringify(Buffer.from(code.bytes).toString("hex"))+";\n"+
        (initial?"export const initialWords=Object.freeze("+JSON.stringify(initial)+");\n":"");
    }
    return emitStorageTree(program);
  }
  throw new Error("Unknown bootstrap target "+target.target);
}
