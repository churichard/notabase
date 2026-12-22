import Modal from 'components/Modal';
import MoveToInput from './MoveToInput';

type Props = {
  noteId: string;
  setIsOpen: (isOpen: boolean) => void;
};

export default function MoveToModal(props: Props) {
  const { noteId, setIsOpen } = props;

  return (
    <Modal
      label="Move note"
      onClose={() => setIsOpen(false)}
      layoutClassName="my-screen-10 flex max-h-screen-80 justify-center px-6"
      className="max-w-(--breakpoint-sm) flex w-full rounded-sm"
    >
      <MoveToInput
        noteId={noteId}
        onOptionClick={() => setIsOpen(false)}
        className="w-full"
      />
    </Modal>
  );
}
