import FindOrCreateInput from './FindOrCreateInput';
import Modal from 'components/Modal';

type Props = {
  setIsOpen: (isOpen: boolean) => void;
};

export default function FindOrCreateModal(props: Props) {
  const { setIsOpen } = props;

  return (
    <Modal
      label="Find or create a note"
      onClose={() => setIsOpen(false)}
      layoutClassName="my-screen-10 flex max-h-screen-80 justify-center px-6"
      className="max-w-(--breakpoint-sm) flex w-full rounded-sm"
    >
      <FindOrCreateInput
        onOptionClick={() => setIsOpen(false)}
        className="w-full"
      />
    </Modal>
  );
}
