import { and, asc, count, eq, isNull, max, ne, sql } from 'drizzle-orm';
import { z } from 'zod';

import { emitChange } from '@/db/changes';
import { categories, CATEGORY_KINDS, type Category, type CategoryKind } from '@/db/schema';
import type { Db } from '@/db/types';
import { fromZodIssues, NotFoundError, RuleError, ValidationError } from '@/lib/errors';
import { newId, now } from '@/lib/ids';

import { CATEGORY_ICONS } from './category-options';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a category name')
  .max(30, 'Use 30 characters or fewer');

export const categoryInputSchema = z.object({
  name: nameSchema,
  kind: z.enum(CATEGORY_KINDS),
  icon: z.enum(CATEGORY_ICONS),
});

export const categoryUpdateSchema = categoryInputSchema.omit({ kind: true });

export type CategoryInput = z.input<typeof categoryInputSchema>;
export type CategoryUpdate = z.input<typeof categoryUpdateSchema>;

const DUPLICATE = 'You already have a category with this name';

function getActive(db: Db, id: string): Category {
  const row = db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .get();
  if (!row) {
    throw new NotFoundError('Category');
  }
  return row;
}

function nameTaken(db: Db, kind: CategoryKind, name: string, exceptId?: string): boolean {
  const conditions = [
    eq(categories.kind, kind),
    sql`lower(${categories.name}) = lower(${name})`,
    isNull(categories.deletedAt),
  ];
  if (exceptId) {
    conditions.push(ne(categories.id, exceptId));
  }
  return Boolean(
    db
      .select({ id: categories.id })
      .from(categories)
      .where(and(...conditions))
      .get(),
  );
}

export function listCategories(
  db: Db,
  kind: CategoryKind,
  { includeArchived = false }: { includeArchived?: boolean } = {},
): Category[] {
  const conditions = [eq(categories.kind, kind), isNull(categories.deletedAt)];
  if (!includeArchived) {
    conditions.push(eq(categories.archived, false));
  }
  return db
    .select()
    .from(categories)
    .where(and(...conditions))
    .orderBy(asc(categories.archived), asc(categories.sortOrder), asc(categories.name))
    .all();
}

export function getCategory(db: Db, id: string): Category | undefined {
  return db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), isNull(categories.deletedAt)))
    .get();
}

export function createCategory(db: Db, input: CategoryInput, { isDefault = false } = {}): Category {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    throw fromZodIssues(parsed.error.issues);
  }
  const data = parsed.data;
  if (nameTaken(db, data.kind, data.name)) {
    throw new ValidationError(DUPLICATE, { name: DUPLICATE });
  }
  const nextOrder =
    (db
      .select({ m: max(categories.sortOrder) })
      .from(categories)
      .where(eq(categories.kind, data.kind))
      .get()?.m ?? -1) + 1;
  const ts = now();
  const row: Category = {
    id: newId(),
    ...data,
    isDefault,
    archived: false,
    sortOrder: nextOrder,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };
  db.insert(categories).values(row).run();
  emitChange('categories');
  return row;
}

/** Rename or change the icon. The kind (expense/income) can't change once transactions use it. */
export function updateCategory(db: Db, id: string, input: CategoryUpdate): void {
  const existing = getActive(db, id);
  const parsed = categoryUpdateSchema.safeParse(input);
  if (!parsed.success) {
    throw fromZodIssues(parsed.error.issues);
  }
  if (nameTaken(db, existing.kind, parsed.data.name, id)) {
    throw new ValidationError(DUPLICATE, { name: DUPLICATE });
  }
  db.update(categories)
    .set({ ...parsed.data, updatedAt: now() })
    .where(eq(categories.id, id))
    .run();
  emitChange('categories');
}

/** Hide or unhide a category. Defaults can be hidden but not deleted. */
export function setCategoryArchived(db: Db, id: string, archived: boolean): void {
  const existing = getActive(db, id);
  if (archived && !existing.archived) {
    const active =
      db
        .select({ n: count() })
        .from(categories)
        .where(
          and(
            eq(categories.kind, existing.kind),
            eq(categories.archived, false),
            isNull(categories.deletedAt),
          ),
        )
        .get()?.n ?? 0;
    if (active <= 1) {
      throw new RuleError(`You need at least one ${existing.kind} category.`);
    }
  }
  db.update(categories).set({ archived, updatedAt: now() }).where(eq(categories.id, id)).run();
  emitChange('categories');
}
