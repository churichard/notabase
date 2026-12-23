import { memo, useMemo } from 'react';
import { BacklinkMatch } from 'editor/backlinks/useBacklinks';
import useOnNoteLinkClick from 'editor/useOnNoteLinkClick';
import { useCurrentNote } from 'utils/useCurrentNote';
import NoteElement from '../elements/NoteElement';
import NoteContent from '../NoteContent';

type BacklinkMatchLeafProps = {
  noteId: string;
  match: BacklinkMatch;
  className?: string;
};

const BacklinkMatchLeaf = (props: BacklinkMatchLeafProps) => {
  const { noteId, match, className } = props;
  const currentNote = useCurrentNote();
  const { onClick: onNoteLinkClick, defaultStackingBehavior } =
    useOnNoteLinkClick(currentNote.id);

  const content = useMemo(() => [match.lineElement], [match.lineElement]);
  const containerClassName = `block text-left text-xs rounded-sm p-2 my-1 w-full wrap-break-word ${className}`;

  return (
    <button
      className={containerClassName}
      onClick={(e) =>
        onNoteLinkClick(noteId, defaultStackingBehavior(e), match.linePath)
      }
    >
      <NoteContent
        className="pointer-events-none"
        content={content}
        elementComponent={NoteElement}
      />
    </button>
  );
};

export default memo(BacklinkMatchLeaf);
