// Takes the text out of a saved web page: without the menu, styles and scripts, so Claude reads only the docs.
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->|<!doctype[^>]*>/gi, '')
    .replace(/<(head|script|style|nav|footer|svg|noscript)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/t[dh]>/gi, ' | ') // keep the columns of a table apart
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<br\b[^>]*>|<\/(p|div|section|h[1-6]|tr|table|ul|ol|pre)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&') // last, so "&amp;lt;" stays "&lt;"
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
