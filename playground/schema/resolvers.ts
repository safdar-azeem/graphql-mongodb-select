import { AutoProjectAndPopulateContext } from '../../src/index'

import AuthorModel from '../models/Author'
import BookModel from '../models/Book'

export const resolvers = {
  Query: {
    authors: async (_: any, __: any, context: AutoProjectAndPopulateContext) => {
      const { $project, populate } = context

      console.log('$project :>> ', $project)
      console.log('$populate :>> ', populate)

      const query = AuthorModel.find()
      console.log('query-', query)
      if ($project) query.select($project)
      if (populate) query.populate(populate)

      console.log('query', query)

      const result = await query.exec()
      console.log('result', JSON.stringify(result, null, 2))
      return result
    },
    books: async (_: any, __: any, context: AutoProjectAndPopulateContext) => {
      const { $project, populate } = context
      const query = BookModel.find()
      if ($project) query.select($project)
      if (populate) query.populate(populate)
      return await query.exec()
    },
    author: async (_: any, { id }: { id: string }, context: AutoProjectAndPopulateContext) => {
      const { $project, populate } = context
      const query = AuthorModel.findById(id)
      if ($project) query.select($project)
      if (populate) query.populate(populate)
      return await query.exec()
    },
    book: async (_: any, { id }: { id: string }, context: AutoProjectAndPopulateContext) => {
      const { $project, populate } = context
      const query = BookModel.findById(id)
      if ($project) query.select($project)
      if (populate) query.populate(populate)
      return await query.exec()
    },
  },
}
