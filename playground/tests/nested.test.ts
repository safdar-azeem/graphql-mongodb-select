import { ApolloServer } from '@apollo/server'
import { createApolloServer } from '../server'
import { connectDB, disconnectDB, resetDB } from './test-utils'
import AuthorModel from '../models/Author'

describe('Nested Population Integration', () => {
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

  it('should handle deep nested population (authors -> books -> author)', async () => {
    const findSpy = jest.spyOn(AuthorModel, 'find')

    const response = await server.executeOperation({
      query: 'query { authors { name books { title author { name } } } }',
    })

    expect(response.body.kind).toBe('single')
    if (response.body.kind === 'single') {
      if (response.body.singleResult.errors) {
        console.error(JSON.stringify(response.body.singleResult.errors, null, 2))
      }
      expect(response.body.singleResult.errors).toBeUndefined()
      const authors: any = response.body.singleResult.data?.authors
      expect(authors).toHaveLength(2)
      expect(authors[0].books).toBeDefined()
      expect(authors[0].books[0]).toHaveProperty('title')
      expect(authors[0].books[0].author).toBeDefined()
      expect(authors[0].books[0].author).toHaveProperty('name')
      expect(authors[0].books[0].author.name).toBe(authors[0].name)
    }

    // Verify optimization
    const query = findSpy.mock.results[0].value
    const projection = query._fields
    // name, books, and _id should be projected at root
    expect(projection).toEqual({ name: 1, books: 1 })

    const options: any = (query as any)._mongooseOptions
    expect(options.populate).toBeDefined()

    // Check first level population (books)
    let booksPopulate: any
    if (Array.isArray(options.populate)) {
      booksPopulate = options.populate.find((p: any) => p.path === 'books')
    } else {
      if (options.populate['books']) {
        const p = options.populate['books']
        booksPopulate = Array.isArray(p) ? p[0] : p
      } else {
        booksPopulate = options.populate
      }
    }

    expect(booksPopulate).toBeDefined()
    expect(booksPopulate.select).toContain('title')
    expect(booksPopulate.select).toContain('author') // Needed for next level

    // Check nested population (books -> author)
    expect(booksPopulate.populate).toBeDefined()
    const nestedPopulate = Array.isArray(booksPopulate.populate)
      ? booksPopulate.populate
      : [booksPopulate.populate]

    const authorPopulate = nestedPopulate.find((p: any) => p.path === 'author')
    expect(authorPopulate).toBeDefined()
    expect(authorPopulate.select).toContain('name')
  })
})
