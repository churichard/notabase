import { expect, test } from '@playwright/test';
import {
  expectExactText,
  getEditor,
  moveCursorToStart,
  paste,
  setup,
  visitNote,
} from '../../support/helpers';

const NOTE_ID = '2c1f8ccd-42ad-4f94-ab7d-c36abb1328ca';

test.describe('with html', () => {
  test.beforeEach(async ({ page }) => {
    await setup(page);
  });

  test('can copy and paste html', async ({ page }) => {
    await visitNote(page, NOTE_ID);
    const editor = getEditor(page);

    const html = `
      <h1>Quis contra in illa aetate pudorem, constantiam, etiamsi sua nihil intersit, non tamen diligat?</h1>

      <p>Etiam ac egestas massa.</p>

      <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. <a href="http://loripsum.net/" target="_blank">Sine ea igitur iucunde negat posse se vivere?</a> Ex quo intellegitur, quoniam se ipsi omnes natura diligant, tam insipientem quam sapientem sumpturum, quae secundum naturam sint, reiecturumque contraria. Deprehensus omnem poenam contemnet. Duo Reges: constructio interrete. Mihi quidem Homerus huius modi quiddam vidisse videatur in iis, quae de Sirenum cantibus finxerit. Hoc foedus facere si potuerunt, faciant etiam illud, ut aequitatem, modestiam, virtutes omnes per se ipsas gratis diligant. Si verbum sequimur, primum longius verbum praepositum quam bonum. Respondent extrema primis, media utrisque, omnia omnibus. Vitae autem degendae ratio maxime quidem illis placuit quieta. Nos vero, inquit ille; Aut, si nihil malum, nisi quod turpe, inhonestum, indecorum, pravum, flagitiosum, foedum-ut hoc quoque pluribus nominibus insigne faciamus-, quid praeterea dices esse fugiendum? Cum praesertim illa perdiscere ludus esset. <s>ALIO MODO.</s> </p>
      
      <p><i>Cur post Tarentum ad Archytam?</i> <code>Falli igitur possumus.</code> Similiter sensus, cum accessit ad naturam, <strong>tuetur illam quidem</strong>, sed etiam se tuetur; Nec lapathi suavitatem acupenseri Galloni Laelius anteponebat, sed suavitatem ipsam neglegebat; Hanc ergo intuens debet institutum illud quasi signum absolvere. Quam vellem, inquit, te ad Stoicos inclinavisses! erat enim, si cuiusquam, certe tuum nihil praeter virtutem in bonis ducere. </p>
      
      <ul>
        <li>Non enim iam stirpis bonum quaeret, sed animalis.</li>
        <li>In qua si nihil est praeter rationem, sit in una virtute finis bonorum;</li>
        <li>Quid de Platone aut de Democrito loquar?</li>
      </ul>
      
      
      <pre>Scripsit enim et multis saepe verbis et breviter arteque in\neo libro, quem modo nominavi, mortem nihil ad nos pertinere.\n\nNunc reliqua videamus, nisi aut ad haec, Cato, dicere\naliquid vis aut nos iam longiores sumus.</pre>

      
      <blockquote cite="http://loripsum.net">Quid enim me prohiberet Epicureum esse, si probarem, quae ille diceret?</blockquote>
      
      
      <h2>Itaque nostrum est-quod nostrum dico, artis est-ad ea principia, quae accepimus.</h2>
      
      <p>Bonum incolumis acies: misera caecitas. <u>Si longus, levis.</u> Itaque dicunt nec dubitant: <em>mihi sic usus est</em>, tibi ut opus est facto, fac. <mark>Ergo in eadem voluptate eum</mark>, qui alteri misceat mulsum ipse non sitiens, et eum, qui illud sitiens bibat? Vide igitur ne non debeas verbis nostris uti, sententiis tuis. <del>Quid, quod res alia tota est?</del> </p>
      
      <h3>Morbi placerat dolor eu finibus rutrum.</h3>

      <ol>
        <li>Atque ut ceteri dicere existimantur melius quam facere, sic hi mihi videntur facere melius quam dicere.</li>
        <li>Et harum quidem rerum facilis est et expedita distinctio.</li>
        <li>Aliam vero vim voluptatis esse, aliam nihil dolendi, nisi valde pertinax fueris, concedas necesse est.</li>
        <li>Quid igitur dubitamus in tota eius natura quaerere quid sit effectum?</li>
        <li>Bonum negas esse divitias, praeposìtum esse dicis?</li>
      </ol>

      <h4>Heading 4</h4>

      <h5>Heading 5</h5>

      <h6>Heading 6</h6>

      <img src="https://picsum.photos/200" alt="test" />
    `;

    // Paste html content
    await moveCursorToStart(editor);
    await paste(editor, html, 'text/html');

    // Heading 1
    await expectExactText(
      editor.locator('h1').nth(0),
      'Quis contra in illa aetate pudorem, constantiam, etiamsi sua nihil intersit, non tamen diligat?'
    );

    // Heading 2
    await expectExactText(
      editor.locator('h2').nth(0),
      'Itaque nostrum est-quod nostrum dico, artis est-ad ea principia, quae accepimus.'
    );

    // Heading 3
    await expectExactText(
      editor.locator('h3').nth(0),
      'Morbi placerat dolor eu finibus rutrum.'
    );

    await expectExactText(editor.locator('h3').nth(1), 'Heading 4');

    await expectExactText(editor.locator('h3').nth(2), 'Heading 5');

    await expectExactText(editor.locator('h3').nth(3), 'Heading 6');

    const paragraphs = editor.getByTestId('paragraph');

    // Paragraph
    await expectExactText(paragraphs.nth(0), 'Etiam ac egestas massa.');

    // Code block
    await expectExactText(
      editor.locator('code').nth(1),
      `Scripsit enim et multis saepe verbis et breviter arteque in\neo libro, quem modo nominavi, mortem nihil ad nos pertinere.\n\nNunc reliqua videamus, nisi aut ad haec, Cato, dicere\naliquid vis aut nos iam longiores sumus.`
    );

    // Unordered list
    await expectExactText(
      paragraphs.nth(3),
      'Non enim iam stirpis bonum quaeret, sed animalis.'
    );
    await expectExactText(
      paragraphs.nth(4),
      'In qua si nihil est praeter rationem, sit in una virtute finis bonorum;'
    );
    await expectExactText(
      paragraphs.nth(5),
      'Quid de Platone aut de Democrito loquar?'
    );

    // Ordered list
    await expectExactText(
      paragraphs.nth(7),
      'Atque ut ceteri dicere existimantur melius quam facere, sic hi mihi videntur facere melius quam dicere.'
    );

    // Blockquote
    await expectExactText(
      editor.locator('blockquote'),
      'Quid enim me prohiberet Epicureum esse, si probarem, quae ille diceret?'
    );

    // External link
    const link = editor.locator('a').nth(0);
    await expectExactText(
      link,
      'Sine ea igitur iucunde negat posse se vivere?'
    );
    await expect(link).toHaveAttribute('href', 'http://loripsum.net/');

    // Image
    const image = editor.locator('img').nth(0);
    await expect(image).toHaveAttribute('src', 'https://picsum.photos/200');
    await expect(image).toHaveAttribute('alt', 'test');

    // Bold
    await expectExactText(editor.locator('b').nth(0), 'tuetur illam quidem');

    // Italics
    await expectExactText(
      editor.locator('em').nth(0),
      'Cur post Tarentum ad Archytam?'
    );

    await expectExactText(editor.locator('em').nth(1), 'mihi sic usus est');

    // Inline code
    await expectExactText(
      editor.locator('code').nth(0),
      'Falli igitur possumus.'
    );

    // Underline
    await expectExactText(editor.locator('u').nth(0), 'Si longus, levis.');

    // Strikethrough
    await expectExactText(editor.locator('s').nth(0), 'ALIO MODO.');

    await expectExactText(
      editor.locator('s').nth(1),
      'Quid, quod res alia tota est?'
    );

    // Highlight
    await expectExactText(
      editor.locator('mark').nth(0),
      'Ergo in eadem voluptate eum'
    );
  });

  test('can paste multiple blocks within the editor', async ({ page }) => {
    await visitNote(page, NOTE_ID);
    const editor = getEditor(page);

    const fragment =
      'JTVCJTdCJTIyaWQlMjIlM0ElMjJiMjBlZTBhNC1kNDRmLTQyMzYtYTVkNC03NmM5YmIxM2Q3ZDYlMjIlMkMlMjJ0eXBlJTIyJTNBJTIycGFyYWdyYXBoJTIyJTJDJTIyY2hpbGRyZW4lMjIlM0ElNUIlN0IlMjJ0ZXh0JTIyJTNBJTIyVGhpcyUyMGlzJTIwYSUyMHRlc3QlMjIlN0QlNUQlN0QlMkMlN0IlMjJpZCUyMiUzQSUyMmJlMWZhNjEwLTdiNWUtNGYwOS04ODFmLTgzM2M5Y2E4NDgxZSUyMiUyQyUyMnR5cGUlMjIlM0ElMjJibG9jay1xdW90ZSUyMiUyQyUyMmNoaWxkcmVuJTIyJTNBJTVCJTdCJTIydGV4dCUyMiUzQSUyMkElMjBibG9ja3F1b3RlJTIyJTdEJTVEJTdEJTVE';

    await moveCursorToStart(editor);
    await paste(editor, fragment, 'application/x-slate-fragment');

    await expectExactText(editor.getByTestId('paragraph'), 'This is a test');
    await expectExactText(editor.locator('blockquote'), 'A blockquote');
  });

  test('preserves whitespace around inline elements', async ({ page }) => {
    await visitNote(page, NOTE_ID);
    const editor = getEditor(page);

    const html = `
      <p>Lorem ipsum dolor sit amet,<span> </span><strong>consectetur</strong><span> </span>adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>
    `;

    // Paste html content
    await moveCursorToStart(editor);
    await paste(editor, html, 'text/html');

    await expectExactText(
      editor.getByTestId('paragraph'),
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'
    );
  });
});
