import '@/components/song/SongText/SongText.scss';
import './PageView.scss';

/**/
type Props = {
  bodyHtml: string;  // Rendered at build time by `renderMarkdownBody`.
  title: string;     // `meta.title` of the page.
};

/**
 * Renders a markdown `page` item inside the same white panel songs use
 * (`.SongText`), so pages sit visually in the song body column. Every page
 * has one `<h1>`: the one of its text, or its title, not shown on the screen.
 */
function PageView({ bodyHtml, title }: Props) {
  return (
    <section className="SongText PageView">
      {/* A page whose text has no heading of the first level still has one for crawlers and screen readers. */}
      {!/<h1[\s>]/i.test(bodyHtml) && <h1 className="visually-hidden">{title}</h1>}

      <div
        className="PageMarkdown"
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
    </section>
  );
}

/**/
export default PageView;
