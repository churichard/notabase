import { CSSProperties, memo, useCallback } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/react';
import { closestCenter } from '@dnd-kit/collision';
import classNames from 'classnames';
import SidebarNoteLink from './SidebarNoteLink';
import { FlattenedNoteTreeItem } from './SidebarNotesTree';

type Props = {
  node: FlattenedNoteTreeItem;
  isHighlighted?: boolean;
  style?: CSSProperties;
};

const DraggableSidebarNoteLink = (props: Props) => {
  const { node, isHighlighted, style } = props;

  const { ref: draggableRef, isDragSource } = useDraggable({ id: node.id });
  const { ref: droppableRef, isDropTarget } = useDroppable({
    id: node.id,
    collisionDetector: closestCenter,
  });

  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      draggableRef(element);
      droppableRef(element);
    },
    [draggableRef, droppableRef]
  );

  const className = classNames(
    { invisible: isDragSource },
    { 'bg-primary-100! dark:bg-primary-900!': isDropTarget }
  );

  return (
    <SidebarNoteLink
      ref={ref}
      className={className}
      node={node}
      isHighlighted={isHighlighted}
      style={style}
    />
  );
};

export default memo(DraggableSidebarNoteLink);
