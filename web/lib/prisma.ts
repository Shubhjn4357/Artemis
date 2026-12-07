/**
 * Local Prisma Stub
 * Local-first studio runs without external PostgreSQL database.
 */

const dummyPrisma: any = new Proxy({}, {
  get: () => () => Promise.resolve([]),
});

export default dummyPrisma;
