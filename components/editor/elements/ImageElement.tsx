import { ReactNode } from 'react';
import { Image as ImageType } from 'types/slate';
import type { ElementAttributes } from './NoteElement';

type ImageElementProps = {
  element: ImageType;
  children: ReactNode;
  attributes: ElementAttributes;
  className?: string;
  isSelected?: boolean;
};

export default function ImageElement(props: ImageElementProps) {
  const { children, attributes, element, className = '', isSelected } = props;
  return (
    <div className={className} {...attributes}>
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={element.url}
        className={`mx-auto max-h-full max-w-full ${
          isSelected ? 'ring-3 ring-primary-100 dark:ring-primary-900' : ''
        }`}
        contentEditable={false}
        alt={element.caption}
      />
      {children}
    </div>
  );
}
