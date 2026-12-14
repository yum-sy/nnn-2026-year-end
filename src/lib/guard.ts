/**
 * 드래그·복사 방지 (보안 기능이 아니라 카드 조작 경험을 위한 UI 처리).
 * 입력 필드와 data-allow-callout 영역(저장용 이미지 미리보기)은 예외.
 */
const allowed = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest('input, textarea, [contenteditable="true"], [data-allow-callout]');

export function installGuards() {
  const block = (e: Event) => { if (!allowed(e.target)) e.preventDefault(); };
  for (const type of ['contextmenu', 'dragstart', 'selectstart', 'copy', 'cut']) {
    document.addEventListener(type, block);
  }
}
