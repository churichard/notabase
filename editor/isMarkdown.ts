// Formatting that is unlikely to be in text that isn't Markdown
const MARKDOWN_PATTERNS = [
  /^ {0,3}(```|~~~)/m, // Code block
  /^ {0,3}#{2,6} \S/m, // Heading
  /^\s*# \S.*\n\s*\n/, // Title. Only at the start, since # is a comment in code
  /^\s*[-*+] \[[ xX]\] /m, // Check list item
  /(^|[^\w*])\*\*[^\s*]([^*\n]*[^\s*])?\*\*(?!\w)/m, // Bold
  /\[[^\]\n]+\]\((https?:\/\/|mailto:)[^)\s]+\)/, // Link
];

const LIST_ITEM_PATTERN = /^\s*([-*+]|\d{1,9}[.)]) +\S/gm;

// The lines of a block comment in code can look like list items
const BLOCK_COMMENT_PATTERN = /^\s*(\/\*|\*\/)/m;

/** Returns true if the text looks like it was written in Markdown. */
export default function isMarkdown(text: string): boolean {
  if (BLOCK_COMMENT_PATTERN.test(text) && !/^ {0,3}(```|~~~)/m.test(text)) {
    return false;
  }
  return (
    MARKDOWN_PATTERNS.some((pattern) => pattern.test(text)) ||
    (text.match(LIST_ITEM_PATTERN)?.length ?? 0) > 1
  );
}
