import { createAccessControl } from "better-auth/plugins/access";
import {
  defaultStatements,
  userAc,
  adminAc,
} from "better-auth/plugins/admin/access";

/**
 * make sure to use `as const` so typescript can infer the type correctly
 */
export const statement = {
  ...defaultStatements,
  // the defaultStatements permissions
  // user: create list set-role ban impersonate impersonate-admins delete set-password
  // session: list revoke delete
  // Add new permissions below (event)
  admin: ["view"],
  event: ["create", "view", "share", "update", "delete"],
  finance: ["view", "add"]
} as const;

export const ac = createAccessControl(statement);

export const user = ac.newRole({
  ...userAc.statements,
  event: ["create", "view", "share"],
});

export const admin = ac.newRole({
  ...userAc.statements,
  admin: ["view"],
  event: ["create", "view", "share", "update", "delete"],
});

// Only superadmins can manage other accounts and their roles.
export const superadmin = ac.newRole({
  ...adminAc.statements,
  admin: ["view"],
  event: ["create", "view", "share", "update", "delete"],
  finance: ["view", "add"]
});

// The financeAdmin will have the same permission as the admin and addition permission to access finance add and view
export const financeadmin = ac.newRole({
    ...userAc.statements,
    admin: ["view"],
    finance: ["view", "add"]
})
