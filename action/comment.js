const SITE = 'https://lgtm.airscript.it';

/** Finds the comment again, so that a pull request gets only one. */
export const MARKER = '<!-- lgtm-meanings -->';

function plain(text) {
  return text.replace(/[\\`*_{}[\]<>#|~]/g, '\\$&');
}

export function commentFor(entry) {
  const lines = [MARKER, `**LGTM: [${plain(entry.meaning)}](${SITE}/lgtm/${entry.id})**`];
  if (entry.description) lines.push(plain(entry.description));

  return lines.join('\n\n');
}
