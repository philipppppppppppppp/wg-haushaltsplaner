/**
 * Handliche Namen für die Typen aus dem Vertrag (docs/api/openapi.yaml).
 * schema.d.ts wird mit `npm run api:types` erzeugt und nie von Hand geändert.
 */
import type { components, operations, paths } from './schema';

type Schema = components['schemas'];

export type { operations, paths };

export type ApiError = Schema['Error'];
export type ErrorCode = Schema['ErrorCode'];
export type Id = Schema['Id'];
export type IsoDate = Schema['Date'];
export type Instant = Schema['Instant'];
export type PersonRef = Schema['PersonRef'];
export type UndoWindow = Schema['UndoWindow'];

export type Role = Schema['Role'];
export type AuthProvider = Schema['Provider'];
export type Providers = Schema['Providers'];
export type Nonce = Schema['Nonce'];
export type User = Schema['User'];
export type Session = Schema['Session'];
export type Me = Schema['Me'];
export type RegisterInput = Schema['RegisterInput'];
export type LoginInput = Schema['LoginInput'];
export type SocialInput = Schema['SocialInput'];
export type PasswordChangeInput = Schema['PasswordChangeInput'];

export type Wg = Schema['Wg'];
export type Member = Schema['Member'];
export type MemberRemoved = Schema['MemberRemoved'];
export type WgLeft = Schema['WgLeft'];

export type Overview = Schema['Overview'];

export type IntervalDays = Schema['IntervalDays'];
export type Task = Schema['Task'];
export type TaskBrief = Schema['TaskBrief'];
export type TaskList = Schema['TaskList'];
export type TaskInput = Schema['TaskInput'];
export type TaskPatch = Schema['TaskPatch'];
export type Completion = Schema['Completion'];
export type TaskCompleted = Schema['TaskCompleted'];

export type SwapStatus = Schema['SwapStatus'];
export type SwapOffer = Schema['Swap'];
export type SwapList = Schema['SwapList'];
export type SwapInput = Schema['SwapInput'];

export type Move = Schema['Move'];
export type Duel = Schema['Duel'];
export type UnresolvedDuel = Schema['UnresolvedDuel'];
export type FinishedDuel = Schema['FinishedDuel'];
export type DuelResult = Schema['DuelResult'];
export type DuelList = Schema['DuelList'];
export type DuelInput = Schema['DuelInput'];
export type DuelPlayInput = Schema['DuelPlayInput'];
export type DuelRun = Schema['DuelRun'];
export type MiniGameId = Schema['MiniGameId'];

export type Category = Schema['Category'];
export type Expense = Schema['Expense'];
export type ExpenseInput = Schema['ExpenseInput'];
export type ExpenseMonth = Schema['ExpenseMonth'];
export type ExpensePage = Schema['ExpensePage'];
export type ExpenseStats = Schema['ExpenseStats'];

export type Balance = Schema['Balance'];
export type Suggestion = Schema['Suggestion'];
export type Payment = Schema['Payment'];
export type Settlement = Schema['Settlement'];
export type PaymentInput = Schema['PaymentInput'];
export type PaymentCreated = Schema['PaymentCreated'];

export type ShoppingItem = Schema['ShoppingItem'];
export type ShoppingList = Schema['ShoppingList'];
export type ShoppingItemInput = Schema['ShoppingItemInput'];
export type CheckoutInput = Schema['CheckoutInput'];
export type Checkout = Schema['Checkout'];

export type Absence = Schema['Absence'];
export type AbsenceList = Schema['AbsenceList'];
export type AbsenceInput = Schema['AbsenceInput'];
export type AbsenceCreated = Schema['AbsenceCreated'];

export type AccountExport = Schema['AccountExport'];
export type AccountDeleteInput = Schema['AccountDeleteInput'];
