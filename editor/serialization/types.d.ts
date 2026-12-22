export interface MdastNode {
  type?: string;
  ordered?: boolean;
  start?: number | null;
  value?: string;
  text?: string;
  children?: Array<MdastNode>;
  depth?: 1 | 2 | 3 | 4 | 5 | 6;
  url?: string;
  alt?: string;
  lang?: string;
  data?: {
    alias?: string;
  };
  source?: string; // custom attribute with the Markdown source of a wiki link
  // mdast metadata
  position?: { start: { offset?: number }; end: { offset?: number } };
  spread?: unknown;
  checked?: unknown;
  indent?: unknown;
}
