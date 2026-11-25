import { sql, type SQL } from "drizzle-orm";
import { usersTable } from "@workspace/db";

/**
 * Finding a person by their address — case-insensitively, which is the only
 * way that matches how the rest of the app decides who they are.
 *
 * `users.email` is UNIQUE but case-SENSITIVE, while every identity decision
 * downstream lowercases first: super admin is `beta_users.email =
 * users.email.toLowerCase()` (lib/superAdmin), and group membership and
 * moment tokens match on `LOWER(email)`. A legacy row stored as
 * "Person@x.com" is therefore a DIFFERENT row to the uniqueness constraint
 * and the SAME person to every gate that matters. Registration lowercases its
 * input and compared it with `=`, so it missed that row, let a second account
 * be created for the same address, and handed it whatever the original was
 * entitled to — including admin, if that address is an `is_admin` row.
 * (Security audit, 2026-11-25.)
 *
 * Matching on `lower()` closes that, and fixes the plain bug sitting beside
 * it: a mixed-case legacy row could never log in at all, because login
 * lowercased the typed address and then compared it to the stored mixed case.
 *
 * NOTE: this makes the lookups agree; it does not make the COLUMN unique
 * case-insensitively. Until a `UNIQUE (lower(email))` index exists, two rows
 * differing only in case can still be created by any path that inserts
 * without going through a check — and then this helper returns an arbitrary
 * one of them. scripts/check-duplicate-emails.ts reports whether any such
 * pair exists today, which is what that index needs before it can be added.
 */
export function emailMatches(address: string): SQL {
  return sql`lower(${usersTable.email}) = ${address.trim().toLowerCase()}`;
}
