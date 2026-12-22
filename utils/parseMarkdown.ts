import type { Descendant } from 'slate';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import wikiLinkPlugin from 'remark-wiki-link';
import { OptionType } from 'editor/serialization/deserialize';
import remarkToSlate from 'editor/serialization/remarkToSlate';

/**
 * Converts Markdown to Slate nodes. The parser is large, so load this file with
 * a dynamic import.
 */
export default function parseMarkdown(
  markdown: string,
  options?: OptionType
): Descendant[] {
  const { result } = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(wikiLinkPlugin, { aliasDivider: '|' })
    .use(remarkToSlate, options)
    .processSync(markdown);
  return result as Descendant[];
}
