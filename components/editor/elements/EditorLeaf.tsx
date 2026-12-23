import type { ReactNode, Ref } from 'react';
import type { FormattedText } from 'types/slate';

type EditorLeafProps = {
  attributes: { ref?: Ref<HTMLSpanElement>; 'data-slate-leaf'?: true };
  children: ReactNode;
  leaf: FormattedText;
};

const EditorLeaf = ({ attributes, children, leaf }: EditorLeafProps) => {
  if (leaf.bold) {
    children = <strong className="font-semibold">{children}</strong>;
  }

  if (leaf.code) {
    children = (
      <code className="rounded-sm border border-gray-200 bg-gray-100 p-0.25 dark:border-gray-700 dark:bg-gray-800">
        {children}
      </code>
    );
  }

  if (leaf.italic) {
    children = <em className="italic">{children}</em>;
  }

  if (leaf.underline) {
    children = <u className="underline">{children}</u>;
  }

  if (leaf.strikethrough) {
    children = <s className="line-through">{children}</s>;
  }

  if (leaf.highlight) {
    children = (
      <mark className="bg-yellow-100 dark:bg-yellow-900 dark:text-white">
        {children}
      </mark>
    );
  }

  return <span {...attributes}>{children}</span>;
};

export default EditorLeaf;
