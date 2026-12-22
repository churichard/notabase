import { useStore } from 'lib/store';
import Modal from 'components/Modal';
import Billing from './settings/Billing';

export default function UpgradeModal() {
  const setIsUpgradeModalOpen = useStore(
    (state) => state.setIsUpgradeModalOpen
  );

  return (
    <Modal
      label="Upgrade"
      onClose={() => setIsUpgradeModalOpen(false)}
      layoutClassName="flex h-screen items-center justify-center p-6"
      className="flex h-full max-h-128 w-full max-w-full rounded-sm dark:text-gray-100 sm:w-192 xl:max-h-176 xl:w-240"
    >
      <Billing />
    </Modal>
  );
}
