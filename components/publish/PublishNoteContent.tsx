import { memo } from 'react';
import NoteContent from 'components/editor/NoteContent';
import withVerticalSpacing from 'components/editor/elements/withVerticalSpacing';
import type { NotePath } from 'editor/nodes';
import { useStore } from 'lib/store';
import PublishElement from './PublishElement';

const SpacedPublishElement = withVerticalSpacing(PublishElement);

type Props = {
  noteId: string;
  highlightedPath?: NotePath;
  className?: string;
};

function PublishNoteContent(props: Props) {
  const { noteId, highlightedPath, className } = props;
  const content = useStore((state) => state.notes[noteId].content);

  return (
    <NoteContent
      className={className}
      content={content}
      elementComponent={SpacedPublishElement}
      highlightedPath={highlightedPath}
    />
  );
}

export default memo(PublishNoteContent);
