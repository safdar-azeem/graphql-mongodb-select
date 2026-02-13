import { ApolloServer } from '@apollo/server'
import { startStandaloneServer } from '@apollo/server/standalone'
import mongoose from 'mongoose'
import { createSmartFetchPlugin, AutoProjectAndPopulateContext } from '../src/index'
import { typeDefs } from './schema/typeDefs'
import { resolvers } from './schema/resolvers'
import { seedDatabase } from './seed'

const MONGODB_URI = 'mongodb://localhost:27017/playground'

export async function createApolloServer() {
  const server = new ApolloServer<AutoProjectAndPopulateContext>({
    typeDefs,
    resolvers,
    plugins: [createSmartFetchPlugin({ excludePaths: ['__typename'] })],
  })
  return server
}

export async function startServer() {
  await mongoose.connect(MONGODB_URI)
  console.log('Connected to MongoDB')

  await seedDatabase()

  const server = await createApolloServer()

  const { url } = await startStandaloneServer(server, {
    listen: { port: 4000 },
    context: async () =>
      ({
        // The plugin will inject $project and populate here
      }) as AutoProjectAndPopulateContext,
  })

  console.log(`🚀  Server ready at: ${url}`)
  return { server, url }
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error(err)
  })
}
