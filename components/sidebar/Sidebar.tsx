import { memo, useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { IconAffiliate, IconSearch } from '@tabler/icons-react';
import Tooltip from 'components/Tooltip';
import { isMobile } from 'utils/device';
import { useStore } from 'lib/store';
import usePresence from 'utils/usePresence';
import SidebarItem from './SidebarItem';
import SidebarContent from './SidebarContent';
import SidebarHeader from './SidebarHeader';

type Props = {
  setIsFindOrCreateModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsSettingsOpen: Dispatch<SetStateAction<boolean>>;
  className?: string;
};

function Sidebar(props: Props) {
  const { setIsFindOrCreateModalOpen, setIsSettingsOpen, className } = props;

  const isSidebarOpen = useStore((state) => state.isSidebarOpen);
  const setIsSidebarOpen = useStore((state) => state.setIsSidebarOpen);
  const hideSidebarOnMobile = useCallback(() => {
    if (isMobile()) {
      setIsSidebarOpen(false);
    }
  }, [setIsSidebarOpen]);

  const { ref, isPresent, hasClosed } =
    usePresence<HTMLDivElement>(isSidebarOpen);
  if (!isPresent) {
    return null;
  }

  return (
    <>
      {isMobile() ? (
        <div
          data-closed={isSidebarOpen ? undefined : ''}
          className={`data-closed:opacity-0 fixed inset-0 z-10 bg-black opacity-30 transition-opacity duration-150 ${
            hasClosed ? 'starting:opacity-0' : ''
          }`}
          onClick={() => setIsSidebarOpen(false)}
        />
      ) : null}
      <div
        ref={ref}
        data-closed={isSidebarOpen ? undefined : ''}
        className={`data-closed:-translate-x-full fixed bottom-0 left-0 top-0 z-20 w-64 shadow-popover transition-transform duration-150 md:static md:z-0 md:shadow-none ${
          hasClosed ? 'starting:-translate-x-full' : ''
        }`}
      >
        <div
          className={`flex h-full flex-none flex-col border-r bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 ${className}`}
        >
          <SidebarHeader setIsSettingsOpen={setIsSettingsOpen} />
          <FindOrCreateModalButton
            onClick={() => {
              hideSidebarOnMobile();
              setIsFindOrCreateModalOpen((isOpen) => !isOpen);
            }}
          />
          <GraphButton onClick={hideSidebarOnMobile} />
          <SidebarContent
            className="mt-3 flex-1 overflow-y-auto overflow-x-hidden"
            setIsFindOrCreateModalOpen={setIsFindOrCreateModalOpen}
          />
        </div>
      </div>
    </>
  );
}

type FindOrCreateModalButtonProps = {
  onClick: () => void;
};

const FindOrCreateModalButton = (props: FindOrCreateModalButtonProps) => {
  const { onClick } = props;
  return (
    <SidebarItem>
      <Tooltip
        content="Quickly jump to a note, or create a new note (Ctrl+P)"
        placement="right"
        touch={false}
      >
        <button
          className="flex h-8 w-full items-center px-6 py-1 text-left"
          onClick={onClick}
        >
          <IconSearch
            className="mr-1 shrink-0 text-gray-800 dark:text-gray-300"
            size={16}
          />
          <span className="select-none overflow-x-hidden text-ellipsis whitespace-nowrap text-sm">
            Find or Create Note
          </span>
        </button>
      </Tooltip>
    </SidebarItem>
  );
};

type GraphButtonProps = {
  onClick: () => void;
};

const GraphButton = (props: GraphButtonProps) => {
  const { onClick } = props;
  const router = useRouter();

  return (
    <SidebarItem
      isHighlighted={router.pathname.includes('/app/graph')}
      onClick={onClick}
    >
      <Tooltip
        content="Visualization of all of your notes as a network (Ctrl+Shift+G)"
        placement="right"
        touch={false}
      >
        <span>
          <Link href="/app/graph" className="flex h-8 items-center px-6 py-1">
            <IconAffiliate
              className="mr-1 shrink-0 text-gray-800 dark:text-gray-300"
              size={16}
            />
            <span className="select-none overflow-x-hidden text-ellipsis whitespace-nowrap text-sm">
              Graph View
            </span>
          </Link>
        </span>
      </Tooltip>
    </SidebarItem>
  );
};

export default memo(Sidebar);
