export interface TextPart {
  text: string
  bold: boolean
}
export type TextBlock =
  | { type: 'paragraph'; lines: TextPart[][] }
  | { type: 'list'; ordered: boolean; items: TextPart[][] }

const parts = (text: string): TextPart[] =>
  text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((t) =>
      /^\*\*[^*]+\*\*$/.test(t) ? { text: t.slice(2, -2), bold: true } : { text: t, bold: false },
    )

/** Markdown mínimo del asistente: párrafos, listas y negrita. Nunca genera HTML. */
export function parseRichText(source: string): TextBlock[] {
  const blocks: TextBlock[] = []
  let open = false
  for (const raw of source.split('\n')) {
    const line = raw.trim().replace(/^#+\s+/, '')
    if (!line) {
      open = false
      continue
    }
    const bullet = /^[-*•]\s+(.*)/.exec(line)
    const numbered = /^\d+[.)]\s+(.*)/.exec(line)
    const item = bullet ?? numbered
    const last = blocks.at(-1)
    if (item) {
      const ordered = !bullet
      // Una lista sigue siendo la misma aunque haya renglones en blanco entre los puntos.
      if (last?.type === 'list' && last.ordered === ordered) last.items.push(parts(item[1]!))
      else blocks.push({ type: 'list', ordered, items: [parts(item[1]!)] })
    } else if (open && last?.type === 'paragraph') last.lines.push(parts(line))
    else blocks.push({ type: 'paragraph', lines: [parts(line)] })
    open = true
  }
  return blocks
}
