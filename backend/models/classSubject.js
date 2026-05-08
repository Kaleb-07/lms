import mongoose from "mongoose";
const { Schema } = mongoose;

const classSubjectSchema = new Schema(
  {
    class: {
      type: Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    subject: {
      type: Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// Compound unique index to ensure one teacher per (class, subject) pair
classSubjectSchema.index({ class: 1, subject: 1 }, { unique: true });

export default mongoose.model("ClassSubject", classSubjectSchema);
