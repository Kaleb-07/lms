import mongoose from "mongoose";
const { Schema } = mongoose;

const resultSchema = new Schema(
  {
    exam: {
      type: Schema.Types.ObjectId,
      ref: "Exam",
      required: true,
    },
    student: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true }
);

// Compound unique index to ensure one result per (exam, student) pair
resultSchema.index({ exam: 1, student: 1 }, { unique: true });

export default mongoose.model("Result", resultSchema);
