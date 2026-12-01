const { PrismaClient } = require('@prisma/client');
const { logger } = require('../utils/logger');

const prisma = new PrismaClient();

function assertEnv() {
    const required = ['DATABASE_URL', 'JWT_SECRET'];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
}

async function connectDB() {
    assertEnv();
    try {
        await prisma.$connect();
        await prisma.$queryRaw`SELECT 1`;
        logger.info('PostgreSQL connected successfully');
        return prisma;
    } catch (err) {
        logger.error('Error connecting to PostgreSQL', { error: err.message });
        throw err;
    }
}

async function disconnectDB() {
    await prisma.$disconnect();
    logger.info('PostgreSQL connection closed');
}

module.exports = { prisma, connectDB, disconnectDB, assertEnv };
