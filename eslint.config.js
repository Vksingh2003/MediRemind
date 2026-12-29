import ts from 'typescript-eslint'
export default [{files:['src/**/*.tsx','backend/**/*.ts'],languageOptions:{parser:ts.parser},rules:{'no-debugger':'error','no-dupe-keys':'error','no-unreachable':'error','no-constant-condition':'error','no-duplicate-case':'error','no-empty':'error'}}]
