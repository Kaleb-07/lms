import mongoose from "mongoose";
const { Schema } = mongoose;

const subjectSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    grades: {
      type: [Number],
      required: true,
      validate: {
        validator: function (grades) {
          // Must have at least one grade
          if (!grades || grades.length === 0) {
            return false;
          }
          // All grades must be valid (9, 10, 11, or 12)
          return grades.every((grade) => [9, 10, 11, 12].includes(grade));
        },
        message: "Grades must be an array of valid grade levels (9, 10, 11, 12)",
      },
    },
  },
  { timestamps: true }
);

// Index for efficient querying by name
subjectSchema.index({ name: 1 });

export default mongoose.model("Subject", subjectSchema);
