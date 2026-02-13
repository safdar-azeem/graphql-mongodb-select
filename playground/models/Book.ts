import mongoose, { Schema, Document } from 'mongoose'

export interface IBook extends Document {
  title: string
  pages: number
  author: mongoose.Types.ObjectId
}

const BookSchema: Schema = new Schema({
  title: { type: String, required: true },
  pages: { type: Number, required: true },
  author: { type: Schema.Types.ObjectId, ref: 'Author', required: true },
})

export default mongoose.model<IBook>('Book', BookSchema)
