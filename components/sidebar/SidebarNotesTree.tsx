import { useState, useMemo, useCallback, useRef, memo } from 'react';
import {
  defaultRangeExtractor,
  Range,
  useVirtualizer,
} from '@tanstack/react-virtual';
import { useRouter } from 'next/router';
import {
  DndContext,
  closestCenter,
  useSensor,
  useSensors,
  DragOverlay,
  DragStartEvent,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { toast } from 'react-toastify';
import { NoteTreeItem, store, useStore } from 'lib/store';
import Portal from 'components/Portal';
import supabase from 'lib/supabase';
import { useAuth } from 'utils/useAuth';
import SidebarNoteLink from './SidebarNoteLink';
import DraggableSidebarNoteLink from './DraggableSidebarNoteLink';

const ROW_HEIGHT = 32;

export type FlattenedNoteTreeItem = {
  id: string;
  depth: number;
  collapsed: boolean;
  hasChildren: boolean;
};

type Props = {
  data: NoteTreeItem[];
  className?: string;
};

function SidebarNotesTree(props: Props) {
  const { data, className } = props;

  const { user } = useAuth();
  const router = useRouter();
  const currentNoteId = useMemo(() => {
    const id = router.query.id;
    return id && typeof id === 'string' ? id : undefined;
  }, [router]);

  const moveNoteTreeItem = useStore((state) => state.moveNoteTreeItem);

  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 10,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  const flattenNode = useCallback(
    (node: NoteTreeItem, depth: number, result: FlattenedNoteTreeItem[]) => {
      const { id, children, collapsed } = node;
      result.push({ id, depth, collapsed, hasChildren: children.length > 0 });

      /**
       * Only push in children if:
       * 1. The node is not collapsed
       * 2. The node has children
       * 3. The node is not the active node (i.e. being dragged)
       */
      if (!collapsed && children.length > 0 && node.id !== activeId) {
        for (const child of children) {
          flattenNode(child, depth + 1, result);
        }
      }
    },
    [activeId]
  );

  const flattenedData = useMemo(() => {
    const result: FlattenedNoteTreeItem[] = [];
    for (const node of data) {
      flattenNode(node, 0, result);
    }
    return result;
  }, [data, flattenNode]);

  const resetState = useCallback(() => {
    setActiveId(null);
  }, []);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    // Note ids are strings, though dnd-kit allows numbers too
    setActiveId(String(active.id));
  }, []);

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;

      if (over && user) {
        moveNoteTreeItem(String(active.id), String(over.id));
        await supabase
          .from('users')
          .update({ note_tree: store.getState().noteTree })
          .eq('id', user.id);
      } else {
        toast.error(
          'There was an unexpected error: you are not logged in and your changes could not be saved.'
        );
      }

      resetState();
    },
    [resetState, moveNoteTreeItem, user]
  );

  const getItemKey = useCallback(
    (index: number) => flattenedData[index].id,
    [flattenedData]
  );

  // Keep the dragged row mounted when it scrolls out of view
  const rangeExtractor = useCallback(
    (range: Range) => {
      const indexes = defaultRangeExtractor(range);
      const activeIndex = flattenedData.findIndex(
        (node) => node.id === activeId
      );
      return activeIndex === -1 || indexes.includes(activeIndex)
        ? indexes
        : [...indexes, activeIndex].sort((a, b) => a - b);
    },
    [activeId, flattenedData]
  );

  const parentRef = useRef<HTMLDivElement | null>(null);
  const rowVirtualizer = useVirtualizer({
    count: flattenedData.length,
    getScrollElement: () => parentRef.current,
    getItemKey,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    rangeExtractor,
  });

  return (
    <div ref={parentRef} className={className}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={flattenedData}
          strategy={verticalListSortingStrategy}
        >
          <div
            className="relative w-full"
            style={{ height: rowVirtualizer.getTotalSize() }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const node = flattenedData[virtualRow.index];
              return (
                <DraggableSidebarNoteLink
                  key={node.id}
                  node={node}
                  isHighlighted={node.id === currentNoteId}
                  style={{
                    position: 'absolute',
                    top: virtualRow.start,
                    left: 0,
                    height: ROW_HEIGHT,
                  }}
                />
              );
            })}
          </div>
        </SortableContext>
        <Portal>
          <DragOverlay>
            {activeId ? (
              <SidebarNoteLink
                node={
                  flattenedData.find((node) => node.id === activeId) ?? {
                    id: activeId,
                    depth: 0,
                    collapsed: false,
                    hasChildren: false,
                  }
                }
                className="bg-gray-50! dark:bg-gray-800! shadow-popover"
              />
            ) : null}
          </DragOverlay>
        </Portal>
      </DndContext>
    </div>
  );
}

export default memo(SidebarNotesTree);
