import { memo, useEffect, useRef } from 'react';
import { store } from 'lib/store';

type Props = {
  noteId: string;
  onChange: (value: string) => void;
  className?: string;
};

function Title(props: Props) {
  const { noteId, onChange, className = '' } = props;
  const titleRef = useRef<HTMLDivElement | null>(null);

  const emitChange = () => {
    if (!titleRef.current) {
      return;
    }
    const title = titleRef.current.textContent ?? '';
    onChange(title);
  };

  // Set the initial title
  useEffect(() => {
    if (!titleRef.current || titleRef.current.textContent) {
      return;
    }
    const initialValue = store.getState().notes[noteId]?.title ?? '';
    titleRef.current.textContent = initialValue;
  }, [noteId]);

  return (
    <>
      <div
        ref={titleRef}
        className={`title focus:outline-hidden cursor-text border-none p-0 text-3xl font-semibold leading-tight md:text-4xl md:leading-10 ${className}`}
        data-testid="note-title"
        role="textbox"
        data-placeholder="Untitled"
        onKeyDown={(event) => {
          // Disallow newlines in the title field
          if (event.key === 'Enter') {
            event.preventDefault();
          }
        }}
        onPaste={(event) => {
          // Remove styling and newlines from the text
          event.preventDefault();
          let text = event.clipboardData.getData('text/plain');
          text = text.replace(/\r?\n|\r/g, ' ');
          document.execCommand('insertText', false, text);
        }}
        onInput={emitChange}
        contentEditable
        spellCheck
      />
      <style jsx>{`
        .title[data-placeholder]:empty:before {
          content: attr(data-placeholder);
          color: #d1d5db;
        }
      `}</style>
    </>
  );
}

export default memo(Title);
