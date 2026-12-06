import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { staff, systemSettings, users } from './schema.ts';
import { seedWorkspaceIfEmpty } from './seed.ts';

export interface AuthUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  workspaceOwnerUid: string;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
): Promise<AuthUserRecord> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email,
          name: displayName || existing[0].name,
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // Check if this email was invited as a staff member in an existing workspace
    const matchedStaff = await db
      .select()
      .from(staff)
      .where(sql`lower(${staff.email}) = lower(${email})`)
      .limit(1);

    const assignedRole =
      matchedStaff.length > 0 ? matchedStaff[0].role : 'admin';
    const workspaceOwnerUid =
      matchedStaff.length > 0 ? matchedStaff[0].ownerUid : uid;

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        name: displayName || email.split('@')[0],
        role: assignedRole,
        workspaceOwnerUid,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          name: displayName || email.split('@')[0],
        },
      })
      .returning();

    // Ensure system settings row exists for the workspace owner
    const existingSettings = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.ownerUid, workspaceOwnerUid))
      .limit(1);

    if (existingSettings.length === 0) {
      await db
        .insert(systemSettings)
        .values({
          ownerUid: workspaceOwnerUid,
        })
        .onConflictDoNothing();

      // Seed realistic Indian microfinance portfolio on first workspace setup
      await seedWorkspaceIfEmpty(workspaceOwnerUid);
    }

    return inserted[0];
  } catch (error) {
    console.error('Database user synchronization failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}
