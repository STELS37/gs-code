// Shared storage adapter selection. Existing files retain their format;
// new directory stores use the native journal without loading SQLite.
import {statSync} from "node:fs";
export function selectNativeStorageBackend(path,backend){
  if(backend!==undefined&&backend!=="native"&&backend!=="sqlite")throw new Error("Unknown native store backend");
  let existing;
  if(path!==":memory:")try{existing=statSync(path);}catch(error){if(error.code!=="ENOENT")throw error;}
  return backend??(existing?.isDirectory()?"native":existing?.isFile()||path===":memory:"||/\.(sqlite3?|db)$/i.test(path)?"sqlite":"native");
}
