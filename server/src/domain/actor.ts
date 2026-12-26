/** Wer handelt. Kommt aus Sitzung und Datenbank, nie aus der Anfrage. */
export interface User {
  userId: number;
}

export interface Actor extends User {
  wgId: number;
  role: 'admin' | 'member';
}
