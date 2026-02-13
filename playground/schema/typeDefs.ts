export const typeDefs = `#graphql
  directive @smartFetch(field: String) on FIELD_DEFINITION

  type Author {
    id: ID!
    name: String!
    email: String!
    books: [Book!]!
  }

  type Book {
    id: ID!
    title: String!
    pages: Int!
    author: Author!
  }

  type Query {
    authors: [Author!]! @smartFetch
    books: [Book!]! @smartFetch
    author(id: ID!): Author @smartFetch
    book(id: ID!): Book @smartFetch
  }
`
