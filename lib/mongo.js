import { MongoClient } from "mongodb";

// Cached on globalThis so Next.js dev hot-reloads reuse one connection.
const cache = (globalThis._fintraMongo ??= {
  clientPromise: null,
  transactionsPromise: null,
});

function getClient() {
  if (!cache.clientPromise) {
    const url = process.env.MONGO_URL;
    if (!url) throw new Error("MONGO_URL is not set (see .env.example)");

    cache.clientPromise = new MongoClient(url, {
      serverSelectionTimeoutMS: 5000,
    })
      .connect()
      .catch((err) => {
        cache.clientPromise = null; // let the next request retry
        throw err;
      });
  }
  return cache.clientPromise;
}

async function openTransactions() {
  const dbName = process.env.DB_NAME;
  if (!dbName) throw new Error("DB_NAME is not set (see .env.example)");

  const client = await getClient();
  const transactions = client.db(dbName).collection("transactions");
  // Ids only have to be unique per user, so two people can import the same backup.
  await transactions.dropIndex("id_1").catch(() => {}); // the old global index, if it exists
  await transactions.createIndex({ userId: 1, id: 1 }, { unique: true });
  await transactions.createIndex({ userId: 1, date: -1 });
  return transactions;
}

async function rawTransactions() {
  cache.transactionsPromise ??= openTransactions().catch((err) => {
    cache.transactionsPromise = null;
    throw err;
  });
  return cache.transactionsPromise;
}

// Every transaction of every user. Only for server-wide jobs such as the file backup.
export const getAllTransactions = rawTransactions;

// Transactions before login existed have no userId. The first account owns them.
const claimed = (cache.claimed ??= new Set());
async function claimLegacy(collection, userId) {
  if (claimed.has(userId)) return;
  await collection.updateMany({ userId: { $exists: false } }, { $set: { userId } });
  claimed.add(userId);
}

// The collection limited to one user: every filter gets userId added and every
// written document carries it, so a route cannot read or change another user's data.
class UserTransactions {
  constructor(collection, userId) {
    this.collection = collection;
    this.userId = userId;
  }
  scope(filter = {}) {
    return { ...filter, userId: this.userId };
  }
  find(filter, options) {
    return this.collection.find(this.scope(filter), options);
  }
  findOne(filter, options) {
    return this.collection.findOne(this.scope(filter), options);
  }
  findOneAndUpdate(filter, update, options) {
    return this.collection.findOneAndUpdate(this.scope(filter), update, options);
  }
  deleteOne(filter) {
    return this.collection.deleteOne(this.scope(filter));
  }
  distinct(field, filter) {
    return this.collection.distinct(field, this.scope(filter));
  }
  countDocuments(filter) {
    return this.collection.countDocuments(this.scope(filter));
  }
  insertOne(doc) {
    return this.collection.insertOne({ ...doc, userId: this.userId });
  }
  bulkWrite(operations) {
    return this.collection.bulkWrite(
      operations.map(({ updateOne }) => ({
        updateOne: {
          filter: this.scope(updateOne.filter),
          update: Object.fromEntries(
            Object.entries(updateOne.update).map(([op, doc]) => [op, { ...doc, userId: this.userId }]),
          ),
          upsert: updateOne.upsert,
        },
      })),
    );
  }
}

// user comes from requireUser(request) in lib/auth.js.
export async function getTransactions(user) {
  if (!user?.userId) throw new Error("getTransactions needs the signed-in user");
  const collection = await rawTransactions();
  if (user.first) await claimLegacy(collection, user.userId);
  return new UserTransactions(collection, user.userId);
}

export async function closeMongo() {
  const clientPromise = cache.clientPromise;
  cache.clientPromise = null;
  cache.transactionsPromise = null;
  cache.claimed?.clear();
  if (clientPromise) await (await clientPromise).close();
}
