const ROLE_WORKSPACES = {
  admin: {
    path: '/dashboard/admin',
    subtitle: 'Admin Console',
    navLabel: 'Admin Console',
  },
  recipient: {
    path: '/dashboard/recipient',
    subtitle: 'Recipient Workspace',
    navLabel: 'Food & Requests',
  },
  volunteer: {
    path: '/dashboard/volunteer',
    subtitle: 'Volunteer Workspace',
    navLabel: 'Deliveries',
  },
  donor: {
    path: '/dashboard/donor',
    subtitle: 'Donor Workspace',
    navLabel: 'Donations',
  },
}

export function getDashboardPath(role) {
  return (ROLE_WORKSPACES[role] || ROLE_WORKSPACES.donor).path
}

export function getWorkspaceMeta(role) {
  return ROLE_WORKSPACES[role] || ROLE_WORKSPACES.donor
}
