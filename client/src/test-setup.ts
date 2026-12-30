import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { forget } from './lib/memory';

/* jsdom kennt showModal/close nicht: kleiner Ersatz, samt Escape wie im Browser. */
function escape(this: HTMLDialogElement, event: KeyboardEvent) {
  if (event.key === 'Escape') this.dispatchEvent(new Event('cancel', { cancelable: true }));
}
beforeEach(() => {
  window.scrollTo = () => {};
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
    this.addEventListener('keydown', escape);
    this.querySelector<HTMLElement>('button, input, select, textarea')?.focus();
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.removeEventListener('keydown', escape);
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  // Lebt im Modul, sonst reichte Gemerktes in den nächsten Test.
  forget();
  delete document.documentElement.dataset.theme;
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
