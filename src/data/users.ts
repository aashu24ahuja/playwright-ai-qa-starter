export type User = { email: string; password: string; name: string };

// Credentials live in one place. In a real project, read these from env vars or a secrets manager.
export const users = {
  standard: {
    email: process.env.QA_USER_EMAIL ?? 'standard@qa.shop',
    password: process.env.QA_USER_PASSWORD ?? 'Test@123',
    name: 'Standard User',
  },
  second: { email: 'second@qa.shop', password: 'Test@123', name: 'Second User' },
  locked: { email: 'locked@qa.shop', password: 'Test@123', name: 'Locked User' },
} satisfies Record<string, User>;
