import mongoose from "mongoose";
const { Schema } = mongoose;

const examSchema = new Schema(
  {
    classSubject: {
      type: Schema.Types.ObjectId,
      ref: "ClassSubject",
      required: true,
    },
    type: {
      type: String,
      enum: ["Quiz", "Midterm", "Final"],
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Exam", examSchema);
