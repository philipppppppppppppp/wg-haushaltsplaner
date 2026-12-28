/* Womit zuletzt bedient wurde: Nach Maus oder Finger braucht ein gesetzter Fokus keinen Rahmen. */
let pointer = false;

window.addEventListener('pointerdown', () => (pointer = true), true);
window.addEventListener('keydown', () => (pointer = false), true);

export const byPointer = () => pointer;
