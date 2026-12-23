import colors from 'tailwindcss/colors';

/**
 * Scrolls to the element and highlights it until it is clicked, or until the
 * returned function is called.
 */
const highlightElement = (element: HTMLElement, darkMode: boolean) => {
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const originalBgColor = element.style.backgroundColor;
  const removeHighlight = () => {
    element.style.backgroundColor = originalBgColor;
    element.removeEventListener('click', removeHighlight);
  };

  element.style.backgroundColor = darkMode
    ? colors.yellow[800]
    : colors.yellow[200];
  element.addEventListener('click', removeHighlight);

  return removeHighlight;
};

export default highlightElement;
