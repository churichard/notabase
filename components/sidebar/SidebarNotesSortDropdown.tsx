import { memo } from 'react';
import { Menu } from '@base-ui/react/menu';
import { IconSortDescending, IconCheck } from '@tabler/icons-react';
import { ReadableNameBySort, Sort } from 'lib/createUserSettingsSlice';
import Tooltip from 'components/Tooltip';
import { DropdownPopup, dropdownItemClassName } from 'components/Dropdown';

type Props = {
  currentSort: Sort;
  setCurrentSort: (sort: Sort) => void;
};

const SidebarNotesSortDropdown = (props: Props) => {
  const { currentSort, setCurrentSort } = props;

  return (
    <Menu.Root>
      <Menu.Trigger className="rounded-sm hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600">
        <Tooltip content="Sort notes">
          <span className="flex h-6 w-6 items-center justify-center">
            <IconSortDescending
              size={16}
              className="text-gray-600 dark:text-gray-300"
            />
          </span>
        </Tooltip>
      </Menu.Trigger>
      <DropdownPopup>
        <Menu.RadioGroup value={currentSort} onValueChange={setCurrentSort}>
          {Object.values(Sort).map((sort, index, arr) => {
            const showDivider =
              (index + 1) % 2 === 0 && index !== arr.length - 1;
            return (
              <Menu.RadioItem
                key={sort}
                value={sort}
                closeOnClick
                className={`${dropdownItemClassName} data-checked:text-primary-600 dark:data-checked:text-primary-400 ${
                  showDivider ? 'border-b dark:border-gray-700' : ''
                }`}
              >
                <span>{ReadableNameBySort[sort]}</span>
                <Menu.RadioItemIndicator>
                  <IconCheck size={18} className="ml-1" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            );
          })}
        </Menu.RadioGroup>
      </DropdownPopup>
    </Menu.Root>
  );
};

export default memo(SidebarNotesSortDropdown);
