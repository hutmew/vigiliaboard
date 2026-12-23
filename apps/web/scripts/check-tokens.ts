/**
 * Token guard. Fails (exit 1) when:
 *   1. app code outside styles/tokens.css and the generated shadcn/ui files names a colour directly,
 *      uses Tailwind's default palette, or uses an arbitrary Tailwind value for
 *      colour, type, radius, spacing or shadow;
 *   2. a file reads a --ag-* token that styles/tokens.css does not define.
 * Usage: bun run check
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = join(import.meta.dirname, '..')
const src = join(root, 'src')
const tokensFile = join(src, 'styles', 'tokens.css')

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const files = walk(src).filter((p) => /\.(tsx?|css)$/.test(p))

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const RULES: { name: string; re: RegExp }[] = [
  { name: 'hex colour', re: /#(?=[0-9]*[a-fA-F])[0-9a-fA-F]{3,8}(?![\w-])/g },
  // Digits-only hex (#333) counts where a value goes, not in prose such as "PR #412".
  { name: 'hex colour', re: /['"`(\[,=:]\s*#[0-9]{3,8}(?![\w-])/g },
  { name: 'colour function', re: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g },
  { name: 'named colour in SVG attribute', re: /\b(?:fill|stroke|stopColor|color)=["'](?!none|currentColor|transparent|inherit)[a-zA-Z]+["']/g },
  { name: 'Tailwind default palette', re: new RegExp(`\\b[a-z-]+-(?:(?:${PALETTE})-\\d{2,3}|white|black)\\b`, 'g') },
  {
    name: 'arbitrary Tailwind value (use a token)',
    re: /\b(?:bg|text|border(?:-[trblxy])?|fill|stroke|ring|outline|from|via|to|decoration|divide|placeholder|caret|accent|shadow|rounded(?:-[a-z]+)?|leading|tracking|font|p[trblxy]?|m[trblxy]?|gap(?:-[xy])?|space-[xy])-\[(?!var\(--ag-)[^\]]*\]/g,
  },
]

const problems: string[] = []

const generatedUi = join(src, 'components', 'ui')
const appFiles = files.filter((file) => file !== tokensFile && !file.startsWith(generatedUi + sep))
for (const file of appFiles) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const { name, re } of RULES) {
      for (const m of line.matchAll(re)) {
        problems.push(`${relative(root, file)}:${i + 1}:${(m.index ?? 0) + 1}  ${name}  ${m[0]}`)
      }
    }
  })
}

// Every --ag-* a file reads must be defined in tokens.css.
const defined = new Set([...readFileSync(tokensFile, 'utf8').matchAll(/(--ag-[\w-]+)\s*:/g)].map((m) => m[1]!))
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/var\((--ag-[\w-]+)/g)) {
      if (!defined.has(m[1]!)) problems.push(`${relative(root, file)}:${i + 1}  undefined token ${m[1]}`)
    }
  })
}

if (problems.length > 0) {
  console.error(`check-tokens: ${problems.length} problem(s)\n${problems.map((p) => `  ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`check-tokens: ok. ${appFiles.length} app files checked for literal styles, ${files.length} files checked for token references, ${defined.size} tokens defined in src/styles/tokens.css.`)
