import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  code,
  done,
  h1,
  h2,
  image,
  li,
  link,
  noteLink,
  ol,
  p,
  quote,
  rule,
  tag,
  todo,
  ul,
  type ContentNode,
} from 'e2e/support/content';
import {
  createNote,
  getSavedContent,
  openNote,
  press,
  startSession,
} from 'e2e/support/editorCase';
import { getEditor } from 'e2e/support/helpers';

/**
 * What the editor does with each key press. These check the saved note instead
 * of the page, so they don't depend on how the editor renders it.
 *
 * In the content, `|` is the cursor, or both ends of a selection. Each case types
 * an `X` after its keys, which shows where the cursor ended up.
 *
 * Redo is always Control+Shift+Z, because Playwright's desktop Chrome says it
 * runs on Windows, even on a Mac.
 */
type Case = [
  name: string,
  content: ContentNode[],
  keys: string,
  expected: string[],
];

const CASES: Record<string, Case[]> = {
  'Markdown block shortcuts': [
    ['# starts a heading', [p('one'), p('|two')], '# ', ['p one', 'h1 Xtwo']],
    [
      '## starts a second-level heading',
      [p('one'), p('|two')],
      '## ',
      ['p one', 'h2 Xtwo'],
    ],
    [
      '### starts a third-level heading',
      [p('one'), p('|two')],
      '### ',
      ['p one', 'h3 Xtwo'],
    ],
    [
      '- starts a bulleted list',
      [p('one'), p('|two')],
      '- ',
      ['p one', 'ul > - Xtwo'],
    ],
    [
      '* starts a bulleted list',
      [p('one'), p('|two')],
      '* ',
      ['p one', 'ul > - Xtwo'],
    ],
    [
      '+ starts a bulleted list',
      [p('one'), p('|two')],
      '+ ',
      ['p one', 'ul > - Xtwo'],
    ],
    [
      '1. starts a numbered list',
      [p('one'), p('|two')],
      '1. ',
      ['p one', 'ol > 1. Xtwo'],
    ],
    ['> starts a quote', [p('one'), p('|two')], '> ', ['p one', 'quote Xtwo']],
    [
      '``` starts a code block',
      [p('one'), p('|two')],
      '```',
      ['p one', 'code Xtwo'],
    ],
    ['[] starts a to-do', [p('one'), p('|two')], '[]', ['p one', '[ ] Xtwo']],
    [
      '--- adds a divider',
      [p('one|'), p('two')],
      '{Enter}---',
      ['p one', 'rule', 'p X', 'p two'],
    ],
    [
      '*** adds a divider',
      [p('one|'), p('two')],
      '{Enter}***',
      ['p one', 'rule', 'p X', 'p two'],
    ],
    ['- turns a heading into a list', [h1('|one')], '- ', ['ul > - Xone']],
    [
      '1. changes one item of a bulleted list',
      [ul(li('one'), li('|two'), li('three'))],
      '1. ',
      ['ul > - one', 'ol > 1. Xtwo', 'ul > - three'],
    ],
    [
      '# takes an item out of its list',
      [ul(li('one'), li('|two'), li('three'))],
      '# ',
      ['ul > - one', 'h1 Xtwo', 'ul > - three'],
    ],
    ['does nothing in the middle of a line', [p('one|')], ' # ', ['p one # X']],
    ['does nothing in a code block', [code('|one')], '# ', ['code # Xone']],
  ],
  'Markdown inline shortcuts': [
    [
      '**two words** makes bold',
      [p('one |')],
      '**two words**',
      ['p one <bold>two words</>X'],
    ],
    ['__two__ makes bold', [p('one |')], '__two__', ['p one <bold>two</>X']],
    ['*two* makes italic', [p('one |')], '*two*', ['p one <italic>two</>X']],
    ['_two_ makes italic', [p('one |')], '_two_', ['p one <italic>two</>X']],
    ['`two` makes code', [p('one |')], '`two`', ['p one <code>two</>X']],
    [
      '~~two~~ makes strikethrough',
      [p('one |')],
      '~~two~~',
      ['p one <strikethrough>two</>X'],
    ],
    [
      '[[Target]] makes a note link',
      [p('one |')],
      '[[Target]]',
      ['p one [[Target]]X'],
    ],
    [
      '[text]([[Target]]) makes a note link with its own text',
      [p('one |')],
      '[text]([[Target]])',
      ['p one [[Target|text]]X'],
    ],
    ['#todo makes a tag', [p('one |')], '#todo ', ['p one {#todo} X']],
    [
      '[text](url) makes a link',
      [p('one two three |'), p('four')],
      '[site](https://example.com){ArrowDown}',
      ['p one two three [site](https://example.com)', 'p fourX'],
    ],
    [
      'a URL becomes a link',
      [p('one two three |'), p('four')],
      'https://example.com {ArrowDown}',
      [
        'p one two three [https://example.com ](https://example.com)',
        'p fourX',
      ],
    ],
    ['works in a heading', [h1('one |')], '**two**', ['h1 one <bold>two</>X']],
    [
      'works in a list',
      [ul(li('one |'))],
      '**two**',
      ['ul > - one <bold>two</>X'],
    ],
    ['does nothing inside a word', [p('one|')], '**two**', ['p one**two**X']],
    [
      'does nothing in a code block',
      [code('one |')],
      '**two**',
      ['code one **two**X'],
    ],
  ],
  'keyboard shortcuts': [
    [
      'make the selection bold',
      [p('one |two| three')],
      '{Mod+b}{ArrowRight}',
      ['p one <bold>twoX</> three'],
    ],
    ['make the next text bold', [p('one |')], '{Mod+b}', ['p one <bold>X</>']],
    [
      'make the selection italic',
      [p('one |two| three')],
      '{Mod+i}{ArrowRight}',
      ['p one <italic>twoX</> three'],
    ],
    [
      'make the next text italic',
      [p('one |')],
      '{Mod+i}',
      ['p one <italic>X</>'],
    ],
    [
      'make the selection underline',
      [p('one |two| three')],
      '{Mod+u}{ArrowRight}',
      ['p one <underline>twoX</> three'],
    ],
    [
      'make the next text underline',
      [p('one |')],
      '{Mod+u}',
      ['p one <underline>X</>'],
    ],
    [
      'make the selection code',
      [p('one |two| three')],
      '{Mod+`}{ArrowRight}',
      ['p one <code>twoX</> three'],
    ],
    ['make the next text code', [p('one |')], '{Mod+`}', ['p one <code>X</>']],
    [
      'make the selection strikethrough',
      [p('one |two| three')],
      '{Mod+Shift+s}{ArrowRight}',
      ['p one <strikethrough>twoX</> three'],
    ],
    [
      'make the next text strikethrough',
      [p('one |')],
      '{Mod+Shift+s}',
      ['p one <strikethrough>X</>'],
    ],
    [
      'make the selection highlight',
      [p('one |two| three')],
      '{Mod+Shift+h}{ArrowRight}',
      ['p one <highlight>twoX</> three'],
    ],
    [
      'make the next text highlight',
      [p('one |')],
      '{Mod+Shift+h}',
      ['p one <highlight>X</>'],
    ],
    [
      'remove bold',
      [p('one ', { text: '|two|', bold: true })],
      '{Mod+b}{ArrowRight}',
      ['p one twoX'],
    ],
    [
      'turn a paragraph into a heading',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit1}',
      ['p one', 'h1 twXo'],
    ],
    [
      'turn a list item into a heading',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit1}',
      ['ul > - one', 'h1 twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a second-level heading',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit2}',
      ['p one', 'h2 twXo'],
    ],
    [
      'turn a list item into a second-level heading',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit2}',
      ['ul > - one', 'h2 twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a third-level heading',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit3}',
      ['p one', 'h3 twXo'],
    ],
    [
      'turn a list item into a third-level heading',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit3}',
      ['ul > - one', 'h3 twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a bulleted list',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit4}',
      ['p one', 'ul > - twXo'],
    ],
    [
      'turn a list item back into a paragraph',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit4}',
      ['ul > - one', 'p twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a numbered list',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit5}',
      ['p one', 'ol > 1. twXo'],
    ],
    [
      'turn a list item into a numbered list',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit5}',
      ['ul > - one', 'ol > 1. twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a to-do',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit6}',
      ['p one', '[ ] twXo'],
    ],
    [
      'turn a list item into a to-do',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit6}',
      ['ul > - one', '[ ] twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a quote',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit7}',
      ['p one', 'quote twXo'],
    ],
    [
      'turn a list item into a quote',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit7}',
      ['ul > - one', 'quote twXo', 'ul > - three'],
    ],
    [
      'turn a paragraph into a code block',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit8}',
      ['p one', 'code twXo'],
    ],
    [
      'turn a list item into a code block',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit8}',
      ['ul > - one', 'code twXo', 'ul > - three'],
    ],
    [
      'keep a paragraph as it is',
      [p('one'), p('tw|o')],
      '{Mod+Shift+Digit9}',
      ['p one', 'p twXo'],
    ],
    [
      'turn a list item into a paragraph',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Mod+Shift+Digit9}',
      ['ul > - one', 'p twXo', 'ul > - three'],
    ],
    [
      'turn a heading back into a paragraph',
      [h1('tw|o')],
      '{Mod+Shift+Digit1}',
      ['p twXo'],
    ],
    [
      'turn several paragraphs into headings',
      [p('o|ne'), p('two'), p('thr|ee')],
      '{Mod+Shift+Digit1}{ArrowRight}',
      ['h1 one', 'h1 two', 'h1 thrXee'],
    ],
    [
      'turn several paragraphs into a list',
      [p('o|ne'), p('two'), p('thr|ee')],
      '{Mod+Shift+Digit4}{ArrowRight}',
      ['ul > - one', 'ul > - two', 'ul > - thrXee'],
    ],
  ],
  Enter: [
    [
      'at the end of a paragraph',
      [p('one|'), p('last')],
      '{Enter}',
      ['p one', 'p X', 'p last'],
    ],
    [
      'in the middle of a paragraph',
      [p('on|e'), p('last')],
      '{Enter}',
      ['p on', 'p Xe', 'p last'],
    ],
    [
      'at the start of a paragraph',
      [p('|one'), p('last')],
      '{Enter}',
      ['p', 'p Xone', 'p last'],
    ],
    [
      'twice at the end of a paragraph',
      [p('one|'), p('last')],
      '{Enter}{Enter}',
      ['p one', 'p', 'p X', 'p last'],
    ],
    [
      'with Shift in a paragraph',
      [p('on|e'), p('last')],
      '{Shift+Enter}',
      ['p on\nXe', 'p last'],
    ],
    [
      'with Mod in a paragraph',
      [p('on|e'), p('last')],
      '{Mod+Enter}',
      ['p on', 'p Xe', 'p last'],
    ],
    [
      'at the end of a heading',
      [h1('one|'), p('last')],
      '{Enter}',
      ['h1 one', 'p X', 'p last'],
    ],
    [
      'in the middle of a heading',
      [h1('on|e'), p('last')],
      '{Enter}',
      ['h1 on', 'h1 Xe', 'p last'],
    ],
    [
      'at the start of a heading',
      [h1('|one'), p('last')],
      '{Enter}',
      ['p', 'h1 Xone', 'p last'],
    ],
    [
      'twice at the end of a heading',
      [h1('one|'), p('last')],
      '{Enter}{Enter}',
      ['h1 one', 'p', 'p X', 'p last'],
    ],
    [
      'with Shift in a heading',
      [h1('on|e'), p('last')],
      '{Shift+Enter}',
      ['h1 on\nXe', 'p last'],
    ],
    [
      'with Mod in a heading',
      [h1('on|e'), p('last')],
      '{Mod+Enter}',
      ['h1 on', 'h1 Xe', 'p last'],
    ],
    [
      'at the end of a quote',
      [quote('one|'), p('last')],
      '{Enter}',
      ['quote one', 'p X', 'p last'],
    ],
    [
      'in the middle of a quote',
      [quote('on|e'), p('last')],
      '{Enter}',
      ['quote on', 'quote Xe', 'p last'],
    ],
    [
      'at the start of a quote',
      [quote('|one'), p('last')],
      '{Enter}',
      ['p', 'quote Xone', 'p last'],
    ],
    [
      'twice at the end of a quote',
      [quote('one|'), p('last')],
      '{Enter}{Enter}',
      ['quote one', 'p', 'p X', 'p last'],
    ],
    [
      'with Shift in a quote',
      [quote('on|e'), p('last')],
      '{Shift+Enter}',
      ['quote on\nXe', 'p last'],
    ],
    [
      'with Mod in a quote',
      [quote('on|e'), p('last')],
      '{Mod+Enter}',
      ['quote on', 'quote Xe', 'p last'],
    ],
    [
      'at the end of a code block',
      [code('one|'), p('last')],
      '{Enter}',
      ['code one\nX', 'p last'],
    ],
    [
      'in the middle of a code block',
      [code('on|e'), p('last')],
      '{Enter}',
      ['code on\nXe', 'p last'],
    ],
    [
      'at the start of a code block',
      [code('|one'), p('last')],
      '{Enter}',
      ['code \nXone', 'p last'],
    ],
    [
      'twice at the end of a code block',
      [code('one|'), p('last')],
      '{Enter}{Enter}',
      ['code one\n\nX', 'p last'],
    ],
    [
      'with Shift in a code block',
      [code('on|e'), p('last')],
      '{Shift+Enter}',
      ['code on\nXe', 'p last'],
    ],
    [
      'with Mod in a code block',
      [code('on|e'), p('last')],
      '{Mod+Enter}',
      ['code on', 'code Xe', 'p last'],
    ],
    [
      'at the end of a to-do',
      [todo('one|'), p('last')],
      '{Enter}',
      ['[ ] one', '[ ] X', 'p last'],
    ],
    [
      'in the middle of a to-do',
      [todo('on|e'), p('last')],
      '{Enter}',
      ['[ ] on', '[ ] Xe', 'p last'],
    ],
    [
      'at the start of a to-do',
      [todo('|one'), p('last')],
      '{Enter}',
      ['[ ]', '[ ] Xone', 'p last'],
    ],
    [
      'twice at the end of a to-do',
      [todo('one|'), p('last')],
      '{Enter}{Enter}',
      ['[ ] one', 'p X', 'p last'],
    ],
    [
      'with Shift in a to-do',
      [todo('on|e'), p('last')],
      '{Shift+Enter}',
      ['[ ] on\nXe', 'p last'],
    ],
    [
      'with Mod in a to-do',
      [todo('on|e'), p('last')],
      '{Mod+Enter}',
      ['[ ] on', '[ ] Xe', 'p last'],
    ],
    [
      'at the end of a completed to-do',
      [done('one|'), p('last')],
      '{Enter}',
      ['[x] one', '[ ] X', 'p last'],
    ],
    [
      'in the middle of a completed to-do',
      [done('on|e'), p('last')],
      '{Enter}',
      ['[x] on', '[x] Xe', 'p last'],
    ],
    [
      'at the start of a completed to-do',
      [done('|one'), p('last')],
      '{Enter}',
      ['[ ]', '[x] Xone', 'p last'],
    ],
    [
      'twice at the end of a completed to-do',
      [done('one|'), p('last')],
      '{Enter}{Enter}',
      ['[x] one', 'p X', 'p last'],
    ],
    [
      'with Shift in a completed to-do',
      [done('on|e'), p('last')],
      '{Shift+Enter}',
      ['[x] on\nXe', 'p last'],
    ],
    [
      'with Mod in a completed to-do',
      [done('on|e'), p('last')],
      '{Mod+Enter}',
      ['[x] on', '[x] Xe', 'p last'],
    ],
    [
      'at the end of an item in a bulleted list',
      [ul(li('one|'), li('two'))],
      '{Enter}',
      ['ul > - one', 'ul > - X', 'ul > - two'],
    ],
    [
      'in the middle of an item in a bulleted list',
      [ul(li('on|e'), li('two'))],
      '{Enter}',
      ['ul > - on', 'ul > - Xe', 'ul > - two'],
    ],
    [
      'at the start of an item in a bulleted list',
      [ul(li('|one'), li('two'))],
      '{Enter}',
      ['ul > -', 'ul > - Xone', 'ul > - two'],
    ],
    [
      'twice between items in a bulleted list',
      [ul(li('one|'), li('two'))],
      '{Enter}{Enter}',
      ['ul > - one', 'p X', 'ul > - two'],
    ],
    [
      'twice after items in a bulleted list',
      [ul(li('one'), li('two|'))],
      '{Enter}{Enter}',
      ['ul > - one', 'ul > - two', 'p X'],
    ],
    [
      'twice in a nested bulleted list',
      [ul(li('one'), ul(li('two|')))],
      '{Enter}{Enter}',
      ['ul > - one', 'ul > ul > - two', 'ul > - X'],
    ],
    [
      'three times in a nested bulleted list',
      [ul(li('one'), ul(li('two|')))],
      '{Enter}{Enter}{Enter}',
      ['ul > - one', 'ul > ul > - two', 'p X'],
    ],
    [
      'at the end of an item in a numbered list',
      [ol(li('one|'), li('two'))],
      '{Enter}',
      ['ol > 1. one', 'ol > 2. X', 'ol > 3. two'],
    ],
    [
      'in the middle of an item in a numbered list',
      [ol(li('on|e'), li('two'))],
      '{Enter}',
      ['ol > 1. on', 'ol > 2. Xe', 'ol > 3. two'],
    ],
    [
      'at the start of an item in a numbered list',
      [ol(li('|one'), li('two'))],
      '{Enter}',
      ['ol > 1.', 'ol > 2. Xone', 'ol > 3. two'],
    ],
    [
      'twice between items in a numbered list',
      [ol(li('one|'), li('two'))],
      '{Enter}{Enter}',
      ['ol > 1. one', 'p X', 'ol > 1. two'],
    ],
    [
      'twice after items in a numbered list',
      [ol(li('one'), li('two|'))],
      '{Enter}{Enter}',
      ['ol > 1. one', 'ol > 2. two', 'p X'],
    ],
    [
      'twice in a nested numbered list',
      [ol(li('one'), ol(li('two|')))],
      '{Enter}{Enter}',
      ['ol > 1. one', 'ol > ol > 1. two', 'ol > 2. X'],
    ],
    [
      'three times in a nested numbered list',
      [ol(li('one'), ol(li('two|')))],
      '{Enter}{Enter}{Enter}',
      ['ol > 1. one', 'ol > ol > 1. two', 'p X'],
    ],
    ['with text selected', [p('o|ne'), p('tw|o')], '{Enter}', ['p o', 'p Xo']],
    [
      'in bold text',
      [p({ text: 'on|e', bold: true })],
      '{Enter}',
      ['p <bold>on</>', 'p <bold>Xe</>'],
    ],
    [
      'in a link',
      [p('see ', link('https://example.com', 'th|ere'), ' now')],
      '{Enter}',
      ['p see [th](https://example.com)', 'p X[ere](https://example.com) now'],
    ],
    [
      'after a tag',
      [p('one |'), p('last')],
      '#todo {Backspace}{Enter}',
      ['p one {#todo}', 'p X', 'p last'],
    ],
  ],
  'Backspace and Delete': [
    [
      'Backspace at the start of a paragraph',
      [p('one'), p('|two')],
      '{Backspace}',
      ['p oneXtwo'],
    ],
    [
      'Backspace at the start of a heading',
      [p('one'), h1('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace twice at the start of a heading',
      [p('one'), h1('|two')],
      '{Backspace}{Backspace}',
      ['p oneXtwo'],
    ],
    [
      'Backspace joins a paragraph to a heading',
      [h1('one'), p('|two')],
      '{Backspace}',
      ['h1 oneXtwo'],
    ],
    [
      'Backspace at the start of a quote',
      [p('one'), quote('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace twice at the start of a quote',
      [p('one'), quote('|two')],
      '{Backspace}{Backspace}',
      ['p oneXtwo'],
    ],
    [
      'Backspace joins a paragraph to a quote',
      [quote('one'), p('|two')],
      '{Backspace}',
      ['quote oneXtwo'],
    ],
    [
      'Backspace at the start of a code block',
      [p('one'), code('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace twice at the start of a code block',
      [p('one'), code('|two')],
      '{Backspace}{Backspace}',
      ['p oneXtwo'],
    ],
    [
      'Backspace joins a paragraph to a code block',
      [code('one'), p('|two')],
      '{Backspace}',
      ['code oneXtwo'],
    ],
    [
      'Backspace at the start of a to-do',
      [p('one'), todo('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace twice at the start of a to-do',
      [p('one'), todo('|two')],
      '{Backspace}{Backspace}',
      ['p oneXtwo'],
    ],
    [
      'Backspace joins a paragraph to a to-do',
      [todo('one'), p('|two')],
      '{Backspace}',
      ['[ ] oneXtwo'],
    ],
    [
      'Backspace at the start of a bulleted list',
      [p('one'), ul(li('|two'), li('three'))],
      '{Backspace}',
      ['p one', 'p Xtwo', 'ul > - three'],
    ],
    [
      'Backspace in the middle of a bulleted list',
      [ul(li('one'), li('|two'), li('three'))],
      '{Backspace}',
      ['ul > - one', 'p Xtwo', 'ul > - three'],
    ],
    [
      'Backspace twice in the middle of a bulleted list',
      [ul(li('one'), li('|two'), li('three'))],
      '{Backspace}{Backspace}',
      ['ul > - oneXtwo', 'ul > - three'],
    ],
    [
      'Backspace in a nested bulleted list',
      [ul(li('one'), ul(li('|two'), li('three')))],
      '{Backspace}',
      ['ul > - one', 'ul > - Xtwo', 'ul > ul > - three'],
    ],
    [
      'Backspace joins a paragraph to a bulleted list',
      [ul(li('one'), li('two')), p('|three')],
      '{Backspace}',
      ['ul > - one', 'ul > - twoXthree'],
    ],
    [
      'Backspace at the start of a numbered list',
      [p('one'), ol(li('|two'), li('three'))],
      '{Backspace}',
      ['p one', 'p Xtwo', 'ol > 1. three'],
    ],
    [
      'Backspace in the middle of a numbered list',
      [ol(li('one'), li('|two'), li('three'))],
      '{Backspace}',
      ['ol > 1. one', 'p Xtwo', 'ol > 1. three'],
    ],
    [
      'Backspace twice in the middle of a numbered list',
      [ol(li('one'), li('|two'), li('three'))],
      '{Backspace}{Backspace}',
      ['ol > 1. oneXtwo', 'ol > 1. three'],
    ],
    [
      'Backspace in a nested numbered list',
      [ol(li('one'), ol(li('|two'), li('three')))],
      '{Backspace}',
      ['ol > 1. one', 'ol > 2. Xtwo', 'ol > ol > 1. three'],
    ],
    [
      'Backspace joins a paragraph to a numbered list',
      [ol(li('one'), li('two')), p('|three')],
      '{Backspace}',
      ['ol > 1. one', 'ol > 2. twoXthree'],
    ],
    [
      'Backspace in an empty list item',
      [ul(li('one|'))],
      '{Enter}{Backspace}',
      ['ul > - one', 'p X'],
    ],
    [
      'Backspace in an empty to-do',
      [todo('one|')],
      '{Enter}{Backspace}',
      ['[ ] one', 'p X'],
    ],
    [
      'Backspace removes a divider',
      [p('one'), rule(), p('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace removes an image',
      [p('one'), image('https://example.com/a.png'), p('|two')],
      '{Backspace}',
      ['p one', 'p Xtwo'],
    ],
    [
      'Backspace removes a tag',
      [p('one ', tag('todo'), ' |two')],
      '{Backspace}{Backspace}',
      ['p one Xtwo'],
    ],
    [
      'Backspace removes a note link',
      [p('one ', noteLink(randomUUID(), 'Target'), ' |two')],
      '{Backspace}{Backspace}',
      ['p one Xtwo'],
    ],
    [
      'Backspace removes a selection across blocks',
      [p('o|ne'), h1('two'), ul(li('three'), li('fo|ur'))],
      '{Backspace}',
      ['p oXur'],
    ],
    [
      'Delete at the end of a paragraph',
      [p('one|'), h1('two')],
      '{Delete}',
      ['p oneXtwo'],
    ],
    [
      'Delete at the end of a list item',
      [ul(li('one|'), li('two'))],
      '{Delete}',
      ['ul > - oneXtwo'],
    ],
  ],
  Tab: [
    [
      'indents an item in a bulleted list',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Tab}',
      ['ul > - one', 'ul > ul > - twXo', 'ul > - three'],
    ],
    [
      'indents an item twice in a bulleted list',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Tab}{Tab}',
      ['ul > - one', 'ul > ul > ul > - twXo', 'ul > - three'],
    ],
    [
      'indents the first item in a bulleted list',
      [ul(li('on|e'), li('two'))],
      '{Tab}',
      ['ul > ul > - onXe', 'ul > - two'],
    ],
    [
      'indents a new item in a bulleted list',
      [ul(li('one|'))],
      '{Enter}{Tab}',
      ['ul > - one', 'ul > ul > - X'],
    ],
    [
      'indents several items in a bulleted list',
      [ul(li('one'), li('t|wo'), li('thr|ee'), li('four'))],
      '{Tab}{ArrowRight}',
      ['ul > - one', 'ul > ul > - two', 'ul > ul > - thrXee', 'ul > - four'],
    ],
    [
      'with Shift moves an item back in a bulleted list',
      [ul(li('one'), ul(li('tw|o'), li('three')), li('four'))],
      '{Shift+Tab}',
      ['ul > - one', 'ul > - twXo', 'ul > ul > - three', 'ul > - four'],
    ],
    [
      'with Shift keeps a top-level item in a bulleted list',
      [ul(li('one'), li('tw|o'))],
      '{Shift+Tab}',
      ['ul > - one', 'ul > - twXo'],
    ],
    [
      'and Shift+Tab cancel out in a bulleted list',
      [ul(li('one'), li('tw|o'), li('three'))],
      '{Tab}{Shift+Tab}',
      ['ul > - one', 'ul > - twXo', 'ul > - three'],
    ],
    [
      'indents an item in a numbered list',
      [ol(li('one'), li('tw|o'), li('three'))],
      '{Tab}',
      ['ol > 1. one', 'ol > ol > 1. twXo', 'ol > 2. three'],
    ],
    [
      'indents an item twice in a numbered list',
      [ol(li('one'), li('tw|o'), li('three'))],
      '{Tab}{Tab}',
      ['ol > 1. one', 'ol > ol > ol > 1. twXo', 'ol > 2. three'],
    ],
    [
      'indents the first item in a numbered list',
      [ol(li('on|e'), li('two'))],
      '{Tab}',
      ['ol > ol > 1. onXe', 'ol > 1. two'],
    ],
    [
      'indents a new item in a numbered list',
      [ol(li('one|'))],
      '{Enter}{Tab}',
      ['ol > 1. one', 'ol > ol > 1. X'],
    ],
    [
      'indents several items in a numbered list',
      [ol(li('one'), li('t|wo'), li('thr|ee'), li('four'))],
      '{Tab}{ArrowRight}',
      [
        'ol > 1. one',
        'ol > ol > 1. two',
        'ol > ol > 2. thrXee',
        'ol > 2. four',
      ],
    ],
    [
      'with Shift moves an item back in a numbered list',
      [ol(li('one'), ol(li('tw|o'), li('three')), li('four'))],
      '{Shift+Tab}',
      ['ol > 1. one', 'ol > 2. twXo', 'ol > ol > 1. three', 'ol > 3. four'],
    ],
    [
      'with Shift keeps a top-level item in a numbered list',
      [ol(li('one'), li('tw|o'))],
      '{Shift+Tab}',
      ['ol > 1. one', 'ol > 2. twXo'],
    ],
    [
      'and Shift+Tab cancel out in a numbered list',
      [ol(li('one'), li('tw|o'), li('three'))],
      '{Tab}{Shift+Tab}',
      ['ol > 1. one', 'ol > 2. twXo', 'ol > 3. three'],
    ],
    ['adds a tab in a code block', [code('on|e')], '{Tab}', ['code on\tXe']],
    ['does nothing in a paragraph', [p('on|e')], '{Tab}', ['p onXe']],
  ],
  'undo and redo': [
    ['undo typing', [p('one|')], ' two{Mod+z}', ['p oneX']],
    [
      'redo typing',
      [p('one|')],
      ' two{Mod+z}{Control+Shift+z}',
      ['p one twoX'],
    ],
    ['undo a new line', [p('on|e')], '{Enter}{Mod+z}', ['p onXe']],
    [
      'redo a new line',
      [p('on|e')],
      '{Enter}{Mod+z}{Control+Shift+z}',
      ['p on', 'p Xe'],
    ],
    ['undo a block shortcut', [p('|one')], '# {Mod+z}', ['p Xone']],
    [
      'redo a block shortcut',
      [p('|one')],
      '# {Mod+z}{Control+Shift+z}',
      ['h1 Xone'],
    ],
    ['undo an inline shortcut', [p('one |')], '**two**{Mod+z}', ['p one X']],
    [
      'redo an inline shortcut',
      [p('one |')],
      '**two**{Mod+z}{Control+Shift+z}',
      ['p one <bold>two</>X'],
    ],
    [
      'undo indenting',
      [ul(li('one'), li('tw|o'))],
      '{Tab}{Mod+z}',
      ['ul > - one', 'ul > - twXo'],
    ],
    [
      'redo indenting',
      [ul(li('one'), li('tw|o'))],
      '{Tab}{Mod+z}{Control+Shift+z}',
      ['ul > - one', 'ul > ul > - twXo'],
    ],
    [
      'undo a keyboard shortcut',
      [p('on|e')],
      '{Mod+Shift+Digit4}{Mod+z}',
      ['p onXe'],
    ],
    [
      'redo a keyboard shortcut',
      [p('on|e')],
      '{Mod+Shift+Digit4}{Mod+z}{Control+Shift+z}',
      ['ul > - onXe'],
    ],
    [
      'undo deleting a selection across blocks',
      [p('o|ne'), h1('two'), p('thr|ee')],
      '{Backspace}{Mod+z}{ArrowRight}',
      ['p one', 'h1 two', 'p thrXee'],
    ],
    [
      'redo deleting a selection across blocks',
      [p('o|ne'), h1('two'), p('thr|ee')],
      '{Backspace}{Mod+z}{Control+Shift+z}',
      ['p oXee'],
    ],
  ],
};

let session: Awaited<ReturnType<typeof startSession>>;

test.beforeAll(async () => {
  session = await startSession();
  await createNote(session, [p('')], 'Target');
});

for (const [group, cases] of Object.entries(CASES)) {
  test.describe(group, () => {
    for (const [name, content, keys, expected] of cases) {
      test(name, async ({ page }) => {
        const noteId = await openNote(page, session, content);
        await press(page, `${keys}X`);
        expect(await getSavedContent(page, session, noteId, 'X')).toEqual(
          expected
        );
      });
    }
  });
}

test.describe('copy and paste between notes', () => {
  const content = [
    p('intro'),
    h2('|title'),
    p(
      'some ',
      { text: 'bold', bold: true },
      ' and ',
      link('https://example.com', 'a link'),
      ' and ',
      tag('todo')
    ),
    ul(li('one'), ul(li('two')), li('three')),
    todo('task'),
    code('a\n\tb'),
    quote('end|'),
    p('outro'),
  ];
  const copied = [
    'h2 title',
    'p some <bold>bold</> and [a link](https://example.com) and {#todo}',
    'ul > - one',
    'ul > ul > - two',
    'ul > - three',
    '[ ] task',
    'code a\n\tb',
  ];

  test.beforeEach(({ context }) =>
    context.grantPermissions(['clipboard-read', 'clipboard-write'])
  );

  test('keeps the blocks and formatting', async ({ page }) => {
    await openNote(page, session, content);
    await press(page, '{Mod+c}');

    const noteId = await openNote(page, session, [p('before'), p('here|')]);
    await press(page, '{Enter}{Mod+v}X');
    expect(await getSavedContent(page, session, noteId, 'X')).toEqual([
      'p before',
      'p here',
      ...copied,
      'quote endX',
    ]);
  });

  test('cutting removes the selection', async ({ page }) => {
    const noteId = await openNote(page, session, content);
    await press(page, '{Mod+x}X');
    expect(await getSavedContent(page, session, noteId, 'X')).toEqual([
      'p intro',
      'quote X',
      'p outro',
    ]);
  });
});

test('a to-do can be checked and unchecked', async ({ page }) => {
  const noteId = await openNote(page, session, [todo('one|'), todo('two')]);
  const checkboxes = getEditor(page).getByRole('checkbox');
  await checkboxes.nth(1).click();
  await checkboxes.nth(0).click();
  await checkboxes.nth(0).click();
  await expect(checkboxes.nth(1)).toBeChecked();
  await expect(checkboxes.nth(0)).not.toBeChecked();

  await getEditor(page).getByText('one').click();
  await press(page, 'X');
  expect((await getSavedContent(page, session, noteId, 'X'))[1]).toBe(
    '[x] two'
  );
});
