import mongoose from "mongoose";
const { Schema } = mongoose;

const classSchema = new Schema(
  {
    grade: {
      type: Number,
      enum: [9, 10, 11, 12],
      required: true,
    },
    section: {
      type: String,
      trim: true,
      required: true,
      uppercase: true,
    },
    stream: {
      type: String,
      enum: ["Science", "Commerce", "Arts", ""],
      default: "",
    },
    homeroomTeacher: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    students: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    academicYear: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

// Compound index to ensure unique grade-section-academicYear combinations
classSchema.index({ grade: 1, section: 1, academicYear: 1 }, { unique: true });

// Validation: Grade 11/12 must have a valid stream
classSchema.pre("save", function (next) {
  if ((this.grade === 11 || this.grade === 12) && !this.stream) {
    return next(new Error("Grade 11 and 12 classes must have a valid stream"));
  }
  next();
});

export default mongoose.model("Class", classSchema);
