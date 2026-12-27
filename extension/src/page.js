// Everything that this extension knows about the pages of GitHub, the old ones and the new ones,
// because people can switch between them. They change without notice, so it goes by names, roles,
// and one ID, and not by classes. What is not found gets no button.
const COMMENT_ID = 'new_comment_field';
const FIELD_NAME = /^add (a|review) comment$/i;
const SEND_BUTTON = /^comment$/i;
const REVIEW_BUTTON = /^submit review/i;
const REVIEW_BOX = '[role="dialog"], dialog, [popover], form';
const EDITOR = 'fieldset, tab-container';

function isPullRequest(path) {
  return /^\/[^/]+\/[^/]+\/pull\/\d+(\/|$)/.test(path);
}

// The new page names the group around a field, and not the field.
function namesOf(field) {
  const ids = field.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
  const label = ids.map((id) => field.ownerDocument.getElementById(id)?.textContent ?? '').join(' ');
  const legend = field.closest('fieldset')?.querySelector('legend')?.textContent;

  return [label, field.getAttribute('aria-label'), legend].map((name) => name?.trim() ?? '');
}

function isComment(field) {
  return field.id === COMMENT_ID || namesOf(field).some((name) => FIELD_NAME.test(name));
}

function isReview(field) {
  for (let box = field.closest(REVIEW_BOX); box; box = box.parentElement?.closest(REVIEW_BOX)) {
    const buttons = [...box.querySelectorAll('button')];
    if (buttons.some((button) => REVIEW_BUTTON.test(button.textContent.trim()))) return true;
  }

  return false;
}

function findFields(page) {
  return [...page.querySelectorAll('textarea')].filter((field) => isComment(field) || isReview(field));
}

// On the new page, the buttons that send a comment are a part of the editor. This is the row with them.
function rowOf(field) {
  const editor = field.closest('fieldset');
  const buttons = [...(editor?.querySelectorAll('button') ?? [])];
  const send = buttons.find((button) => SEND_BUTTON.test(button.textContent.trim()));

  let row = send?.parentElement;

  while (row && row.querySelectorAll('button').length < 2 && row.parentElement !== editor) {
    if (row.parentElement.contains(field)) break;
    row = row.parentElement;
  }

  return row && row !== editor && !row.contains(field) ? row : undefined;
}

// The editor with its toolbar, so that the button comes below it and not into it.
function editorOf(field) {
  return field.closest(EDITOR) ?? field;
}
