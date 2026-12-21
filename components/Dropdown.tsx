import { ReactNode, MouseEventHandler, useCallback } from 'react';
import { Menu } from '@headlessui/react';
import type { Placement } from '@floating-ui/react';
import useAnchoredPosition from 'utils/useAnchoredPosition';
import Portal from './Portal';
import Tooltip from './Tooltip';

type Props = {
  buttonChildren: ReactNode;
  children: ReactNode;
  buttonClassName?: string;
  itemsClassName?: string;
  placement?: Placement;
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
    itemsClassName = '',
    placement,
    gap,
    tooltipContent,
    tooltipPlacement,
  } = props;

  const { refs, floatingStyles } = useAnchoredPosition(placement, gap);

  return (
    <Menu>
      {({ open }) => (
        <>
          <Menu.Button
            data-testid="dropdown-button"
            ref={refs.setReference}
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
          </Menu.Button>
          {open && (
            <Portal>
              <Menu.Items
                ref={refs.setFloating}
                className={`focus:outline-hidden z-20 w-52 overflow-hidden rounded-sm bg-white text-sm shadow-popover dark:bg-gray-800 ${itemsClassName}`}
                static
                style={floatingStyles}
              >
                {children}
              </Menu.Items>
            </Portal>
          )}
        </>
      )}
    </Menu>
  );
}

type DropdownItemProps =
  | {
      children: ReactNode;
      onClick: MouseEventHandler<HTMLButtonElement>;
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

  const itemClassName = useCallback(
    (focus: boolean) =>
      `flex w-full items-center px-4 py-2 text-left text-sm text-gray-800 dark:text-gray-200 select-none ${
        focus ? 'bg-gray-100 dark:bg-gray-700' : ''
      } ${className}`,
    [className]
  );

  return (
    <Menu.Item>
      {({ focus }) =>
        props.as === 'a' ? (
          <a
            className={itemClassName(focus)}
            href={props.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {children}
          </a>
        ) : (
          <button className={itemClassName(focus)} onClick={props.onClick}>
            {children}
          </button>
        )
      }
    </Menu.Item>
  );
}
