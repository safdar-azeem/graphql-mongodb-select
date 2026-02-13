import mongoose from 'mongoose'
import AuthorModel from './models/Author'
import BookModel from './models/Book'

export const seedDatabase = async () => {
  await AuthorModel.deleteMany({})
  await BookModel.deleteMany({})

  const author1 = await AuthorModel.create({
    name: 'J.K. Rowling',
    email: 'jk@rowling.com',
  })

  const author2 = await AuthorModel.create({
    name: 'George R.R. Martin',
    email: 'grrm@westeros.com',
  })

  const book1 = await BookModel.create({
    title: "Harry Potter and the Philosopher's Stone",
    pages: 223,
    author: author1._id,
  })

  const book2 = await BookModel.create({
    title: 'Harry Potter and the Chamber of Secrets',
    pages: 251,
    author: author1._id,
  })

  const book3 = await BookModel.create({
    title: 'A Game of Thrones',
    pages: 694,
    author: author2._id,
  })

  await AuthorModel.findByIdAndUpdate(author1._id, {
    $push: { books: [book1._id, book2._id] },
  })
  await AuthorModel.findByIdAndUpdate(author2._id, {
    $push: { books: [book3._id] },
  })

  console.log('Database seeded!')
}
