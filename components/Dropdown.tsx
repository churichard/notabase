import type { ReactNode } from 'react';
import { Menu, type MenuPositionerProps } from '@base-ui/react/menu';
import type { Placement } from '@floating-ui/react';
import { appContainerRef } from 'components/Portal';
import Tooltip from './Tooltip';

type Props = {
  buttonChildren: ReactNode;
  children: ReactNode;
  buttonClassName?: string;
  side?: MenuPositionerProps['side'];
  // Distance between the button and the menu
  gap?: number;
  tooltipContent?: ReactNode;
  tooltipPlacement?: Placement;
};

export default function Dropdown(props: Props) {
  const {
    buttonChildren,
    children,
    buttonClassName = '',
    side,
    gap,
    tooltipContent,
    tooltipPlacement,
  } = props;

  return (
    <Menu.Root>
      <Menu.Trigger
        data-testid="dropdown-button"
        className={buttonClassName}
        contentEditable={false}
      >
        <Tooltip
          disabled={!tooltipContent}
          content={tooltipContent}
          delay={[200, 0]}
          placement={tooltipPlacement}
        >
          <span>{buttonChildren}</span>
        </Tooltip>
      </Menu.Trigger>
      <DropdownPopup side={side} sideOffset={gap} className="w-52">
        {children}
      </DropdownPopup>
    </Menu.Root>
  );
}

type DropdownPopupProps = Pick<
  MenuPositionerProps,
  'side' | 'sideOffset' | 'alignOffset'
> & {
  children: ReactNode;
  className?: string;
  'data-testid'?: string;
};

/** The popup of a menu. Goes inside a `Menu.Root`, after its trigger. */
export function DropdownPopup(props: DropdownPopupProps) {
  const {
    children,
    className = 'w-56',
    'data-testid': testId,
    ...positionerProps
  } = props;

  return (
    // The portal also holds the backdrop that blocks clicks outside the menu, so
    // the z-index goes here to put both above the sidebar
    <Menu.Portal
      container={appContainerRef}
      className="absolute left-0 top-0 z-20"
    >
      <Menu.Positioner align="start" {...positionerProps}>
        <Menu.Popup
          data-testid={testId}
          className={`outline-hidden overflow-hidden rounded-sm bg-white text-sm shadow-popover dark:bg-gray-800 ${className}`}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

export const dropdownItemClassName =
  'outline-hidden flex w-full cursor-pointer select-none items-center px-4 py-2 text-left text-sm text-gray-800 data-highlighted:bg-gray-100 dark:text-gray-200 dark:data-highlighted:bg-gray-700';

type DropdownItemProps =
  | {
      children: ReactNode;
      onClick: () => void;
      as?: 'button';
      className?: string;
    }
  | {
      children: ReactNode;
      href: string;
      as: 'a';
      className?: string;
    };

export function DropdownItem(props: DropdownItemProps) {
  const { children, className = '' } = props;
  const itemClassName = `${dropdownItemClassName} ${className}`;

  return props.as === 'a' ? (
    <Menu.LinkItem
      className={itemClassName}
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      closeOnClick
    >
      {children}
    </Menu.LinkItem>
  ) : (
    <Menu.Item className={itemClassName} onClick={props.onClick}>
      {children}
    </Menu.Item>
  );
}
