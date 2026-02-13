import { ApolloServer } from '@apollo/server'
import { createApolloServer } from '../server'
import { connectDB, disconnectDB, resetDB } from './test-utils'
import AuthorModel from '../models/Author'
import mongoose from 'mongoose'

describe('Authors Integration', () => {
  let server: ApolloServer<any>

  beforeAll(async () => {
    await connectDB()
    server = await createApolloServer()
  })

  afterAll(async () => {
    await disconnectDB()
  })

  beforeEach(async () => {
    await resetDB()
    jest.clearAllMocks()
  })

  it('should project only scalar fields when requested', async () => {
    // Spy on the find method
    const findSpy = jest.spyOn(AuthorModel, 'find')

    const response = await server.executeOperation({
      query: 'query { authors { name } }',
    })

    expect(response.body.kind).toBe('single')
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined()
      const authors: any = response.body.singleResult.data?.authors
      expect(authors).toHaveLength(2)
      // Check that name is present
      expect(authors[0]).toHaveProperty('name')
    }

    // Verify spy was called
    expect(findSpy).toHaveBeenCalled()

    // Verify optimization: Check if .select() was called on the query
    // Since find returns a Query, we can check the result of the spy
    const query = findSpy.mock.results[0].value
    // Inspect the query projection
    // query._fields is the internal property for selected fields in Mongoose
    const projection = query._fields
    expect(projection).toEqual({ name: 1 })
  })

  it('should populate books when requested', async () => {
    const findSpy = jest.spyOn(AuthorModel, 'find')

    const response = await server.executeOperation({
      query: 'query { authors { name books { title } } }',
    })

    expect(response.body.kind).toBe('single')
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined()
      const authors: any = response.body.singleResult.data?.authors
      expect(authors).toHaveLength(2)
      expect(authors[0].books).toBeDefined()
      expect(authors[0].books.length).toBeGreaterThan(0)
      expect(authors[0].books[0]).toHaveProperty('title')
    }

    // Verify optimization
    const query = findSpy.mock.results[0].value
    const projection = query._fields
    // name and _id are projected
    expect(projection).toEqual({ name: 1, books: 1 })

    // Verify population
    // query.options.populate contains the population options
    // Note: Implementation details of mongoose might vary, but commonly it's in options
    // OR we can check chained calls if we spy on prototype.
    // But checking query object state is more robust if we can access it.
    // query.getOptions().populate technically
    // Mongoose might store it differently depending on version.
    // Let's check _mongooseOptions.populate or inspect the query object more deeply if needed.
    // But getOptions() is the standard way.

    // Check _mongooseOptions.populate as Mongoose 9 might store it there
    const mongooseOptions: any = (query as any)._mongooseOptions

    expect(mongooseOptions.populate).toBeDefined()
    // It might be an object map in Mongoose 9 (path -> options)
    // Based on logs: { books: [PopulateOptions] }

    let booksPopulate: any
    if (Array.isArray(mongooseOptions.populate)) {
      booksPopulate = mongooseOptions.populate.find((p: any) => p.path === 'books')
    } else {
      // It could be an object with keys as paths, or a single object
      // Logs showed: { populate: { books: [PopulateOptions] } }
      // Wait, logs line 522: _mongooseOptions: { populate: { books: [PopulateOptions] } }
      // So mongooseOptions.populate is { books: [...] }?
      // Or maybe it is normalized?

      // Let's handle both array and map/object
      if (mongooseOptions.populate['books']) {
        const p = mongooseOptions.populate['books']
        booksPopulate = Array.isArray(p) ? p[0] : p
      } else {
        // Fallback if it's a single object without path key? Unlikely.
        // Maybe I should just check if it contains the path.
        booksPopulate = mongooseOptions.populate
      }
    }

    expect(booksPopulate).toBeDefined()
    // If it was normalized to an object, it might have 'select' property
    expect(booksPopulate.select).toContain('title')
  })
})
