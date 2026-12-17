import 'dotenv/config';
import express, { Express, Request, Response } from 'express';
import cors from 'cors'; 
import { prisma } from './lib/prisma.js';
import { connectMongo } from './lib/mongo.js';
import { ensureAdminExists } from './seed/seedAdmin.js';
import suitcaseRoutes from './routes/suitcaseRoutes.js';
import authRoutes from './routes/authRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import orders from './routes/order.routes.js';

import { correlationIdMiddleware } from './middlewares/correlationIdMiddleware.js';
import { requestLoggingMiddleware } from './middlewares/requestLoggingMiddleware.js';
import { exceptionMiddleware } from './middlewares/exceptionMiddleware.js';
import { authLimiter } from './middlewares/rateLimiter.js';

const app: Express = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:8080',
  'http://localhost:8080',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json());

app.use(correlationIdMiddleware);
app.use(requestLoggingMiddleware);

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/suitcases', suitcaseRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/orders', orders);

app.get('/api/health', async (req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'success',
      message: 'Server is running and connected to PostgreSQL database!',
    });
  } catch (error) {
    console.error('Database connection error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
    });
  }
});

app.use(exceptionMiddleware);

const startServer = async () => {
  try {
    await connectMongo();
    await prisma.$queryRaw`SELECT 1`;
    await ensureAdminExists(prisma);
    console.log('🐘 Connected to PostgreSQL');

    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Failed to start the server:', error);
    process.exit(1);
  }
};

startServer();