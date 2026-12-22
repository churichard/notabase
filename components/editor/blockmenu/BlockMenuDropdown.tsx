import { useCallback, useMemo } from 'react';
import { Editor, Transforms } from 'slate';
import { ReactEditor, useSlateStatic } from 'slate-react';
import { IconDotsVertical, IconPlus } from '@tabler/icons-react';
import { ReferenceableBlockElement, ElementType } from 'types/slate';
import Dropdown, { DropdownItem } from 'components/Dropdown';
import { createNodeId } from 'editor/plugins/withNodeId';
import ChangeBlockOptions from './ChangeBlockOptions';

type BlockMenuDropdownProps = {
  element: ReferenceableBlockElement;
  className?: string;
};

export default function BlockMenuDropdown(props: BlockMenuDropdownProps) {
  const { element, className = '' } = props;
  const editor = useSlateStatic();

  const onAddBlock = useCallback(() => {
    // Insert new paragraph after the current block
    const path = ReactEditor.findPath(editor, element);
    const location = Editor.after(editor, path, { unit: 'line', voids: true });
    Transforms.insertNodes(
      editor,
      {
        id: createNodeId(),
        type: ElementType.Paragraph,
        children: [{ text: '' }],
      },
      { at: location ?? Editor.end(editor, []) }
    );
  }, [editor, element]);

  const buttonChildren = useMemo(
    () => (
      <span className="flex h-6 w-6 items-center justify-center">
        <IconDotsVertical
          className="text-gray-500 dark:text-gray-400"
          size={18}
        />
      </span>
    ),
    []
  );

  const buttonClassName = useMemo(() => {
    const buttonClassName = `select-none hover:bg-gray-200 active:bg-gray-300 rounded-sm absolute top-0.5 dark:hover:bg-gray-800 dark:active:bg-gray-700 ${className}`;
    if (element.type === ElementType.ListItem) {
      return `${buttonClassName} -left-14`;
    } else {
      return `${buttonClassName} -left-8`;
    }
  }, [element.type, className]);

  return (
    <Dropdown
      buttonChildren={buttonChildren}
      buttonClassName={buttonClassName}
      placement="left-start"
      gap={6}
      tooltipContent={<span className="text-xs">Click to open menu</span>}
      tooltipPlacement="bottom"
    >
      <DropdownItem onClick={onAddBlock}>
        <IconPlus size={18} className="mr-1" />
        <span>Add block below</span>
      </DropdownItem>
      <ChangeBlockOptions
        element={element}
        className="border-t px-8 dark:border-gray-700"
      />
    </Dropdown>
  );
}
