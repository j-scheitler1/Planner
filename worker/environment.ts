import type { PlannerObject } from './plannerObject.ts';

/** The bindings from wrangler.jsonc, plus the secrets. */
export interface Environment {
  PLANNER: DurableObjectNamespace<PlannerObject>;
  PHOTOS: R2Bucket;
  BACKUPS: R2Bucket;
  /** The two approved accounts, Josh's and then Amelia's, written by scripts/setAccount.ts. */
  ACCOUNT_1?: string;
  ACCOUNT_2?: string;
  /** Set only to restore a backup, such as database/2027-03-01.json. */
  RESTORE_FROM?: string;
}
