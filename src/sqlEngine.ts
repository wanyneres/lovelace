// Carregado sob demanda pelo SQL Playground (import dinâmico do módulo inteiro). O .wasm é importado de forma estática aqui:
// o import dinâmico direto de `*.wasm?url` falha no servidor de desenvolvimento do Vite.
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

export const initSql = () => initSqlJs({ locateFile: () => wasmUrl });
