/**
 * Builders for note content, and a short text form to compare it in. The text
 * form leaves out what readers can't see, such as ids and empty text nodes.
 */
type TextNode = { text: string } & Record<string, unknown>;
type ElementNode = {
  id?: string;
  type: string;
  children: ContentNode[];
} & Record<string, unknown>;
export type ContentNode = TextNode | ElementNode;

const element =
  (type: string, properties: Record<string, unknown> = {}) =>
  (...children: (string | ContentNode)[]): ElementNode => ({
    id: crypto.randomUUID(),
    type,
    ...properties,
    children: children.map((child) =>
      typeof child === 'string' ? { text: child } : child
    ),
  });

export const p = element('paragraph');
export const h1 = element('heading-one');
export const h2 = element('heading-two');
export const h3 = element('heading-three');
export const quote = element('block-quote');
export const code = element('code-block');
export const todo = element('check-list-item', { checked: false });
export const done = element('check-list-item', { checked: true });
export const li = element('list-item');
export const ul = element('bulleted-list');
export const ol = element('numbered-list');
export const rule = () => element('thematic-break')('');
export const image = (url: string) => element('image', { url })('');
export const link = (url: string, text: string) =>
  element('link', { url })(text);
export const tag = (name: string) => element('tag', { name })(`#${name}`);
export const noteLink = (noteId: string, noteTitle: string) =>
  element('note-link', { noteId, noteTitle })(noteTitle);

const MARKS = [
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'highlight',
  'code',
];

const BLOCK_NAMES: Record<string, string> = {
  paragraph: 'p',
  'heading-one': 'h1',
  'heading-two': 'h2',
  'heading-three': 'h3',
  'block-quote': 'quote',
  'code-block': 'code',
  'thematic-break': 'rule',
  'bulleted-list': 'ul',
  'numbered-list': 'ol',
};

const isText = (node: ContentNode): node is TextNode => 'text' in node;

const isInline = (node: ContentNode) =>
  isText(node) || ['link', 'note-link', 'tag'].includes(node.type);

const describeInline = (nodes: ContentNode[]): string => {
  const parts: { marks: string; text: string }[] = [];
  for (const node of nodes) {
    let text: string;
    let marks = '';
    if (isText(node)) {
      text = node.text;
      marks = MARKS.filter((mark) => node[mark]).join(' ');
    } else if (node.type === 'link') {
      text = `[${describeInline(node.children)}](${node.url})`;
    } else if (node.type === 'note-link') {
      const customText = node.customText ? `|${node.customText}` : '';
      text = `[[${node.noteTitle}${customText}]]`;
    } else {
      text = `{#${node.name}}`;
    }

    if (!text) continue;
    const previous = parts.at(-1);
    if (previous?.marks === marks) {
      previous.text += text;
    } else {
      parts.push({ marks, text });
    }
  }
  return parts
    .map(({ marks, text }) => (marks ? `<${marks}>${text}</>` : text))
    .join('');
};

/**
 * Returns a line for each block, such as `h1 Title` or `ul > ul > - Item`. Items
 * in a numbered list start with their number.
 */
export const describeContent = (
  nodes: ContentNode[],
  parents: string[] = []
): string[] => {
  let itemNumber = 0;
  return nodes.flatMap((node) => {
    if (isText(node)) {
      return node.text ? [`(no block) ${node.text}`] : [];
    }

    let name = BLOCK_NAMES[node.type] ?? node.type;
    if (node.type === 'list-item') {
      itemNumber++;
      name = parents.at(-1) === 'ol' ? `${itemNumber}.` : '-';
    } else if (node.type === 'check-list-item') {
      name = node.checked ? '[x]' : '[ ]';
    } else if (node.type === 'image') {
      name = `image ${node.url}`;
    }

    if (!node.children.every(isInline)) {
      return describeContent(node.children, [...parents, name]);
    }
    const line = `${name} ${describeInline(node.children)}`.trimEnd();
    return [[...parents, line].join(' > ')];
  });
};

/** Returns the text of every text node, in order. */
export const getTexts = (nodes: ContentNode[]): string[] =>
  nodes.flatMap((node) =>
    isText(node) ? [node.text] : getTexts(node.children)
  );

/** Returns a copy of the nodes with each text changed by `update`. */
export const mapTexts = (
  nodes: ContentNode[],
  update: (text: string) => string
): ContentNode[] =>
  nodes.map((node) =>
    isText(node)
      ? { ...node, text: update(node.text) }
      : { ...node, children: mapTexts(node.children, update) }
  );
