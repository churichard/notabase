import type { Descendant } from 'slate';
import { v4 as uuidv4 } from 'uuid';
import { ElementType, type FormattedText, type NoteLink } from 'types/slate';

type OnboardingNote = {
  id: string;
  title: string;
  content: Descendant[];
};

const GETTING_STARTED_TITLE = 'Getting Started';
const LINKED_NOTE_TITLE = 'Linked Note';
const PAGE_STACKING_TITLE = 'Page Stacking';

/**
 * Builds the notes every new user starts with. The ids are new on each call,
 * and the notes link to each other by id.
 */
export const createOnboardingNotes = (): OnboardingNote[] => {
  const linkedNoteId = uuidv4();
  const pageStackingId = uuidv4();

  return [
    {
      id: uuidv4(),
      title: GETTING_STARTED_TITLE,
      content: [
        paragraph(
          '👋 Welcome to Notabase! Here are some basics to help you get started.'
        ),
        heading('Bidirectional linking'),
        paragraph(
          'Bidirectional linking is a fundamental idea in Notabase. You can link to other notes, and each note displays the notes that link to it (its "backlinks"). This lets you navigate through your notes in an associative way and helps you build connections between similar ideas.'
        ),
        paragraph(
          'Link to another note by using the hovering menu, pressing ',
          code('cmd/ctrl'),
          ' + ',
          code('k'),
          ', or enclosing its title in double brackets.'
        ),
        paragraph(
          'Try clicking on this link: ',
          noteLink(linkedNoteId, LINKED_NOTE_TITLE),
          '!'
        ),
        heading('Formatting text'),
        paragraph(
          'Notabase has a ',
          bold('powerful'),
          ' editor that displays rich text in real-time. Here are just a few of the ways you can format text:'
        ),
        bulletedList(
          listItem(
            'Highlight text and use the hovering menu to ',
            bold('style'),
            ' ',
            italic('your'),
            ' ',
            underline('writing')
          ),
          listItem(
            'Type markdown shortcuts, which get converted automatically to rich text as you type'
          ),
          listItem(
            'Use keyboard shortcuts, like ',
            code('cmd/ctrl'),
            ' + ',
            code('b'),
            ' for ',
            bold('bold'),
            ', ',
            code('cmd/ctrl'),
            ' + ',
            code('i'),
            ' for ',
            italic('italics'),
            ', etc.'
          )
        ),
        heading('Creating or finding notes'),
        paragraph(
          'You can create new notes or find existing notes by clicking on "Find or create note" in the sidebar or by pressing ',
          code('cmd/ctrl'),
          ' + ',
          code('p'),
          '. Just type in the title of the note you want to create or find.'
        ),
      ],
    },
    {
      id: linkedNoteId,
      title: LINKED_NOTE_TITLE,
      content: [
        paragraph(
          'Clicking on a linked note will "',
          noteLink(pageStackingId, PAGE_STACKING_TITLE, 'stack'),
          '" the note to the side. This lets you easily reference multiple notes at once.'
        ),
        paragraph(
          'You can see what notes link to this note by looking at the "Linked References" below.'
        ),
      ],
    },
    {
      id: pageStackingId,
      title: PAGE_STACKING_TITLE,
      content: [
        paragraph(
          'One of Notabase\'s unique features is its ability to "stack" notes next to each other. It lets you read/edit multiple notes at once and reference them all on screen at the same time.'
        ),
        paragraph(
          'Try creating your own notes and linking them together! If you need help, click on "Notabase" in the sidebar. From there, you can visit our Help Center.'
        ),
      ],
    },
  ];
};

type Child = string | FormattedText | NoteLink;

const toNodes = (children: Child[]): Descendant[] =>
  children.map((child) =>
    typeof child === 'string' ? { text: child } : child
  );

const paragraph = (...children: Child[]): Descendant => ({
  id: uuidv4(),
  type: ElementType.Paragraph,
  children: toNodes(children),
});

const heading = (text: string): Descendant => ({
  id: uuidv4(),
  type: ElementType.HeadingOne,
  children: [{ text }],
});

const bulletedList = (...children: Descendant[]): Descendant => ({
  id: uuidv4(),
  type: ElementType.BulletedList,
  children,
});

const listItem = (...children: Child[]): Descendant => ({
  id: uuidv4(),
  type: ElementType.ListItem,
  children: toNodes(children),
});

const noteLink = (
  noteId: string,
  noteTitle: string,
  customText?: string
): NoteLink => ({
  id: uuidv4(),
  type: ElementType.NoteLink,
  noteId,
  noteTitle,
  customText,
  children: [{ text: noteTitle }],
});

const bold = (text: string): FormattedText => ({ text, bold: true });
const italic = (text: string): FormattedText => ({ text, italic: true });
const underline = (text: string): FormattedText => ({ text, underline: true });
const code = (text: string): FormattedText => ({ text, code: true });
