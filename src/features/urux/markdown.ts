import { Marked } from 'marked';

// Same rules as src/blog/markdown.js in urux-landing-page, so the preview matches the site.
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    // Typed HTML shows as text
    html: ({ text }) => escape(text),
    heading({ tokens, depth }) {
      // The page's own title is the only h1
      const tag = `h${Math.max(2, depth)}`;
      return `<${tag}>${this.parser.parseInline(tokens)}</${tag}>\n`;
    },
    link({ href, tokens }) {
      const inner = this.parser.parseInline(tokens);
      if (!/^(https?:\/\/|\/(?!\/)|mailto:|tel:|#)/i.test(href)) return inner;
      const outside = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escape(href)}"${outside}>${inner}</a>`;
    },
    image: ({ href, text }) => (/^https:\/\//i.test(href) ? `<img src="${escape(href)}" alt="${escape(text)}" loading="lazy">` : ''),
  },
});

export const renderMarkdown = (source: string): string => marked.parse(source, { async: false });
