/**
 * Vertragstests (Q-KO-1): prüft Antworten gegen docs/api/openapi.yaml.
 *
 *   const res = await request(app).get('/api/health');
 *   expectContract(res);
 *
 * Methode und Pfad kommen aus der Anfrage, Status und Body aus der Antwort.
 */
import { readFileSync } from 'node:fs';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

export interface MediaType {
  schema: object;
  example?: unknown;
  examples?: Record<string, { value: unknown }>;
}
interface Content {
  content?: { 'application/json': MediaType };
}
export interface Operation {
  operationId: string;
  tags: string[];
  description: string;
  requestBody?: Content;
  responses: Record<string, Content & { $ref?: string }>;
}
export interface Contract {
  paths: Record<string, Record<string, Operation>>;
  components: {
    responses: Record<string, Content>;
    schemas: Record<string, { enum?: string[] }>;
  };
}
/** Die Teile einer supertest-Antwort, die geprüft werden. */
export interface CheckedResponse {
  status: number;
  body: unknown;
  text?: string;
  headers: Record<string, string>;
}
export interface Target {
  method: string;
  path: string;
}

export const contract = parse(
  readFileSync(new URL('../../../docs/api/openapi.yaml', import.meta.url), 'utf8'),
) as Contract;

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
ajv.addSchema(contract, 'contract');

const validators = new Map<string, ValidateFunction>();

/** Liefert die Verstöße von value gegen das Schema an diesem Zeiger in der openapi.yaml. */
export function validateAt(pointer: string[], value: unknown): string[] {
  const escaped = pointer.map((part) =>
    encodeURIComponent(part.replaceAll('~', '~0').replaceAll('/', '~1')),
  );
  const ref = `contract#/${escaped.join('/')}`;
  const validate = validators.get(ref) ?? ajv.compile({ $ref: ref });
  validators.set(ref, validate);
  if (validate(value)) return [];
  return (validate.errors ?? []).map(
    (error) => `${error.instancePath || '/'} ${error.message} ${JSON.stringify(error.params)}`,
  );
}

/** Findet zu einem echten Pfad (/api/tasks/5) den Pfad im Vertrag (/api/tasks/{taskId}). */
function findTemplate(path: string): string | undefined {
  const pathname = path.split('?')[0]!.replace(/(.)\/$/, '$1');
  if (Object.hasOwn(contract.paths, pathname)) return pathname;
  return Object.keys(contract.paths).find((template) =>
    new RegExp(`^${template.replaceAll(/\{\w+\}/g, '[^/]+')}$`).test(pathname),
  );
}

/** Zeiger auf die Antwort-Beschreibung; folgt Verweisen auf components/responses. */
function responsePointer(template: string, method: string, status: string): string[] | undefined {
  const response = contract.paths[template]?.[method]?.responses[status];
  if (!response) return undefined;
  if (response.$ref) return ['components', 'responses', response.$ref.split('/').pop()!];
  return ['paths', template, method, 'responses', status];
}

function lookup(pointer: string[]): Content {
  return pointer.reduce<unknown>(
    (node, key) => (node as Record<string, unknown>)[key],
    contract,
  ) as Content;
}

function targetOf(res: CheckedResponse): Target {
  const { req } = res as unknown as { req: Target };
  return { method: req.method, path: req.path };
}

/** Alle Verstöße einer Antwort gegen den Vertrag; leer heißt: passt. */
export function contractViolations(res: CheckedResponse, target = targetOf(res)): string[] {
  const method = target.method.toLowerCase();
  const template = findTemplate(target.path);
  const pointer = template && responsePointer(template, method, String(res.status));
  if (!pointer) return [`${target.method} ${target.path} → ${res.status} steht nicht im Vertrag`];
  if (!lookup(pointer).content) {
    return res.text ? [`${res.status} darf keinen Inhalt haben, hat aber: ${res.text}`] : [];
  }
  if (!res.headers['content-type']?.includes('application/json')) {
    return [`Content-Type ist nicht JSON: ${res.headers['content-type']}`];
  }
  return validateAt([...pointer, 'content', 'application/json', 'schema'], res.body);
}

/** Lässt den Test scheitern, wenn die Antwort nicht zum Vertrag passt. */
export function expectContract(res: CheckedResponse, target?: Target): void {
  const violations = contractViolations(res, target);
  if (violations.length > 0) {
    throw new Error(`Vertragsverletzung:\n${violations.join('\n')}`);
  }
}
