// Source graph metadata only. Algorithms are the referenced GS declarations.
// Runtime-specialized entries are projected on demand, not duplicated as JS.
export const authenticationSha256Module=Object.freeze({source:"selfhost/sha256.gs"});
export const pbkdf2Module=Object.freeze({source:"stdlib/pbkdf2.gs",
  dependencies:Object.freeze([authenticationSha256Module.source])});
export const scramModule=Object.freeze({source:"stdlib/scram.gs",
  dependencies:Object.freeze([pbkdf2Module.source,"stdlib/wire.gs"])});
export const postgresProtocolModule=Object.freeze({source:"stdlib/postgres.gs"});
export const postgresScramModule=Object.freeze({source:"stdlib/postgres-scram.gs",
  dependencies:Object.freeze([scramModule.source,postgresProtocolModule.source])});
export const nativeScramExampleModule=Object.freeze({source:"../examples/native-scram.gs",
  dependencies:Object.freeze([postgresScramModule.source])});
export const authenticationSourceModules=Object.freeze([authenticationSha256Module,pbkdf2Module,scramModule,
  postgresProtocolModule,postgresScramModule,nativeScramExampleModule]);
