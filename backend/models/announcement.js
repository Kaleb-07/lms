import mongoose from "mongoose";
const { Schema } = mongoose;

const announcementSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: ["all", "grade", "class", "role"],
      required: true,
    },
    targetGrade: {
      type: Number,
      enum: [9, 10, 11, 12],
    },
    targetClass: {
      type: Schema.Types.ObjectId,
      ref: "Class",
    },
    targetRole: {
      type: String,
      enum: ["Student", "Teacher", "Homeroom_Teacher", "Admin"],
    },
  },
  { timestamps: true }
);

// Validation: targetType-specific fields must be present
announcementSchema.pre("save", function (next) {
  if (this.targetType === "grade" && !this.targetGrade) {
    return next(new Error("targetGrade is required when targetType is 'grade'"));
  }
  if (this.targetType === "class" && !this.targetClass) {
    return next(new Error("targetClass is required when targetType is 'class'"));
  }
  if (this.targetType === "role" && !this.targetRole) {
    return next(new Error("targetRole is required when targetType is 'role'"));
  }
  next();
});

export default mongoose.model("Announcement", announcementSchema);
