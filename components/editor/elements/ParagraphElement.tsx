import { ReactNode } from 'react';
import type { ElementAttributes } from './NoteElement';

type Props = {
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
};

export default function ParagraphElement(props: Props) {
  const { className, attributes, children } = props;
  return (
    <div className={className} data-testid="paragraph" {...attributes}>
      {children}
    </div>
  );
}
