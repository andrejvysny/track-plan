const NON_TEXT_INPUTS = ['checkbox', 'color', 'file', 'button'];

/** True when keystrokes belong to a text field rather than to canvas shortcuts. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.includes(target.type);
  return (
    target instanceof HTMLElement &&
    (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
  );
}
