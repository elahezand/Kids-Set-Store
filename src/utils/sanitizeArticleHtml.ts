import sanitizeHtml from "sanitize-html";

export default function sanitizeArticleHtml(html: unknown) {
  return sanitizeHtml(String(html ?? ""), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "figure", "figcaption", "s", "u"],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      a: ["href", "title"],
      img: ["src", "alt", "title", "width", "height"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
    },
    allowedSchemesByTag: { img: ["http", "https"] },
  });
}
