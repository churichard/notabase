import NoteElement, {
  type NoteElementProps,
} from 'components/editor/elements/NoteElement';

export default function PublishElement(props: NoteElementProps) {
  const { attributes, element } = props;

  // Block references are no longer supported, but an old client can still save
  // one. Its text may come from a private note, so don't show it.
  if ((element.type as string) === 'block-reference') {
    return <div {...attributes} />;
  }

  return <NoteElement {...props} />;
}
