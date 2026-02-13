import mongoose from 'mongoose'
// @ts-ignore
import { seedDatabase } from '../seed'

const MONGODB_URI = 'mongodb://localhost:27017/playground_test'

export const connectDB = async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGODB_URI)
  }
}

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}

export const resetDB = async () => {
  await connectDB()
  await seedDatabase()
}
