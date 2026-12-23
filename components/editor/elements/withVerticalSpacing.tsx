import { ComponentType } from 'react';
import { isInlineElement } from 'editor/nodes';
import { ElementType } from 'types/slate';
import type { NoteElementProps } from './NoteElement';

export default function withVerticalSpacing<
  Props extends Pick<NoteElementProps, 'element' | 'className'>,
>(Element: ComponentType<Props>) {
  function WithVerticalSpacingComponent(props: Props) {
    const { className = '' } = props;
    const elementType = props.element.type;

    // No vertical spacing for inline elements
    if (isInlineElement(props.element)) {
      return <Element {...props} />;
    }

    const getVerticalSpacing = () => {
      if (
        elementType === ElementType.ListItem ||
        elementType === ElementType.BulletedList ||
        elementType === ElementType.NumberedList
      ) {
        return 'my-2';
      } else if (elementType === ElementType.HeadingOne) {
        return 'mb-3 mt-8 first:mt-3';
      } else if (elementType === ElementType.HeadingTwo) {
        return 'mb-3 mt-6 first:mt-3';
      } else if (elementType === ElementType.HeadingThree) {
        return 'mb-3 mt-4 first:mt-3';
      } else {
        return 'my-3';
      }
    };

    return (
      <Element {...props} className={`${getVerticalSpacing()} ${className}`} />
    );
  }

  return WithVerticalSpacingComponent;
}
