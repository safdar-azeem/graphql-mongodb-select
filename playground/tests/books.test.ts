import { ApolloServer } from '@apollo/server'
import { createApolloServer } from '../server'
import { connectDB, disconnectDB, resetDB } from './test-utils'

describe('Books Integration', () => {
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
  })

  it('should fetch books with author populated', async () => {
    const findSpy = jest.spyOn(require('../models/Book').default, 'find')

    const response = await server.executeOperation({
      query: 'query { books { title author { name } } }',
    })

    expect(response.body.kind).toBe('single')
    if (response.body.kind === 'single') {
      expect(response.body.singleResult.errors).toBeUndefined()
      const books: any = response.body.singleResult.data?.books
      expect(books).toHaveLength(3)
      expect(books[0].author).toBeDefined()
      expect(books[0].author).toHaveProperty('name')
    }

    const query = findSpy.mock.results[0].value
    const projection = query._fields
    expect(projection).toEqual({ title: 1, author: 1 })

    const options: any = (query as any)._mongooseOptions
    expect(options.populate).toBeDefined()

    let authorPopulate: any
    if (Array.isArray(options.populate)) {
      authorPopulate = options.populate.find((p: any) => p.path === 'author')
    } else {
      if (options.populate['author']) {
        const p = options.populate['author']
        authorPopulate = Array.isArray(p) ? p[0] : p
      } else {
        authorPopulate = options.populate
      }
    }

    expect(authorPopulate).toBeDefined()
    expect(authorPopulate.select).toContain('name')
  })
})
