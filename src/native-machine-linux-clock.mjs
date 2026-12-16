// Bootstrap linking for the GS-authored Linux clock protocol. No host clock,
// host sleep, C compiler, dynamic loader or generated JavaScript is executed
// by the resulting ELF. Use the shared ELF container and relative linker.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "./native-language.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";

const modes=Object.freeze({snapshot:0,"sleep-monotonic":1,"sleep-boottime":2,"calendar-input":3});
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function compileNativeLinuxClockExecutable({operation="snapshot",isolate=true}={}){
  if(!Object.hasOwn(modes,operation))throw new Error("GS clock: unknown operation");
  if(typeof isolate!=="boolean")throw new Error("GS clock: expected boolean isolation");
  const source=["elf.gs","elf-clock.gs"].map(name=>readFileSync(new URL("./selfhost/"+name,import.meta.url),"utf8")).join("\n");
  const program=compileNative(source),mode=BigInt(modes[operation]),wait=mode===1n||mode===2n;
  const call=(name,args={})=>runNativeProgram(program,name,args);
  const link=createLinuxTemplateLinker(),clock=call("clock_sleep_id",{mode});
  for(const step of call("clock_plan",{mode})){
    switch(Number(step)){
      case 0:link.emit(call("elf_frame"));break;
      case 1:link.emit(call("clock_get",{clock:0n,offset:0n}),"clock-error");break;
      case 2:link.emit(call("clock_get",{clock:1n,offset:16n}),"clock-error");break;
      case 3:link.emit(call("clock_get",{clock:7n,offset:32n}),"clock-error");break;
      case 4:link.emit(call("clock_transfer",{n:48n,fd:1n}),"io-error");break;
      case 5:link.emit(call("elf_exit",{status:0n}));break;
      case 6:link.mark("io-error");link.emit(call("elf_exit",{status:2n}));break;
      case 7:link.mark("invalid");link.emit(call("elf_exit",{status:3n}));break;
      case 8:link.mark("clock-error");link.emit(call("elf_exit",{status:6n}));break;
      case 10:link.emit(call("clock_transfer",{n:16n,fd:0n}),"io-error");break;
      case 11:link.emit(call("clock_validate"),"invalid","invalid");break;
      case 12:link.mark("sleep");link.emit(call("clock_sleep",{clock}),"sleep","clock-error");break;
      case 13:link.emit(call("clock_get",{clock,offset:0n}),"clock-error");break;
      case 14:link.emit(call("clock_transfer",{n:16n,fd:1n}),"io-error");break;
      case 20:link.emit(call("clock_get",{clock:0n,offset:8n}),"clock-error");break;
      case 21:link.emit(call("clock_calendar_header"));break;
      case 22:link.emit(call("clock_transfer",{n:24n,fd:1n}),"io-error");break;
      default:throw new Error("GS clock: unknown source-owned entry operation");
    }
  }
  const base=call("elf_effect_filter",{read:wait,memory:false});
  const effectWords=call("clock_effect_filter",{base,wait});
  const image=buildNativeLinuxElf(link.finish(),{isolate,read:wait,effectWords});
  return {image,manifest:{schema:"gs-code/native-linux-clock-v1",operation,target:"linux-x86_64-elf",
    bytes:image.length,sourceSha256:digest(source),imageSha256:digest(image),
    input:wait?{bytes:16,encoding:"i64le-seconds,i64le-nanoseconds",clock:operation.slice(6),absolute:true}:{bytes:0},
    output:mode===3n?{bytes:24,encoding:"u64le-workspace,i64le-seconds,i64le-nanoseconds",clock:"realtime",workspace:40}:wait?{bytes:16,encoding:"i64le-seconds,i64le-nanoseconds",clock:operation.slice(6)}:
      {bytes:48,encoding:"three-timespec-i64le",clocks:["realtime","monotonic","boottime"],sampling:"sequential"},
    exitCodes:{success:0,ioFailure:2,invalidTimespec:3,isolationFailure:5,clockFailure:6},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,
      systemCalls:wait?["read","clock_nanosleep","clock_gettime","write","exit"]:["clock_gettime","write","exit"],
      isolation:isolate?{kind:"linux-seccomp-bpf",noNewPrivileges:true}:null}}};
}
export function verifyNativeLinuxClockExecutable(image,options={}){
  const expected=compileNativeLinuxClockExecutable(options);
  if(!(image instanceof Uint8Array)||!Buffer.from(image).equals(expected.image))
    throw new Error("GS clock: image differs from source-owned protocol replay");
  return {...expected.manifest,status:"reproduced"};
}
