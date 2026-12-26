// Everything that this extension knows about the pages of GitHub. They change without notice, so
// it goes by names, roles, and one ID, and not by classes. What is not found gets no button.
const COMMENT_ID = 'new_comment_field';
const COMMENT_NAME = 'Add a comment';
const REVIEW_BUTTON = /^submit review/i;
const REVIEW_BOX = '[role="dialog"], dialog, [popover], form';
const EDITOR = 'fieldset, tab-container';

function isPullRequest(path) {
  return /^\/[^/]+\/[^/]+\/pull\/\d+(\/|$)/.test(path);
}

function nameOf(field) {
  const ids = field.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
  const label = ids.map((id) => field.ownerDocument.getElementById(id)?.textContent ?? '').join(' ');

  return (label || field.getAttribute('aria-label') || '').trim();
}

function isComment(field) {
  return field.id === COMMENT_ID || nameOf(field) === COMMENT_NAME;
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

// The editor with its toolbar, so that the button comes below it and not into it.
function editorOf(field) {
  return field.closest(EDITOR) ?? field;
}
