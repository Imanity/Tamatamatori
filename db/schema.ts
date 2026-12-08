import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const shotLibraries = sqliteTable('shot_libraries', {
  userId: text('user_id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  libraryJson: text('library_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});
