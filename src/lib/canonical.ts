const HTML_EXTENSION = /\.html$/;
const INDEX_SEGMENT = /\/index$/;

export function canonicalPath(pathname: string): string {
  const withoutExtension = pathname.replace(HTML_EXTENSION, '');
  const withoutIndex = withoutExtension.replace(INDEX_SEGMENT, '');

  return withoutIndex === '' ? '/' : withoutIndex;
}
