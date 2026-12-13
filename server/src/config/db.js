import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

export async function connectDb(url) {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 5000 });
  return mongoose.connection;
}

export function disconnectDb() {
  return mongoose.disconnect();
}

export function isDbUp() {
  return mongoose.connection.readyState === 1;
}
