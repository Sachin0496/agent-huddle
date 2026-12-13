import 'dotenv/config';

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5050,
  mongoUrl: process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/agent_huddle',
  mongoUrlTest: process.env.MONGO_URL_TEST || 'mongodb://127.0.0.1:27017/agent_huddle_test',
};
