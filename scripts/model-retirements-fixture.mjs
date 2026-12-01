import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { runInNewContext } from "node:vm"
import ts from "typescript"

const file = new URL("../src/model-retirements.ts", import.meta.url)
const { outputText } = ts.transpileModule(await readFile(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
})
const exports = {}
runInNewContext(outputText, { exports, require: createRequire(file) })

export const retirements = exports
