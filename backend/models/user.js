import mongoose from "mongoose";
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, trim: true, required: true, min: 3, max: 64 },
    lastname: { type: String, trim: true, required: true, min: 3, max: 64 },
    email: {
      type: String,
      trim: true,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: { type: String, required: true, min: 6, max: 64 },
    picture: {
      type: String,
      default: "./avatar.png",
    },
    role: {
      type: String,
      enum: ["Student", "Teacher", "Homeroom_Teacher", "Admin"],
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    confirmed: {
      type: Boolean,
      default: false,
    },
    // Student-specific fields
    grade: {
      type: Number,
      enum: [9, 10, 11, 12],
    },
    classSection: {
      type: Schema.Types.ObjectId,
      ref: "Class",
    },
    // Teacher-specific fields
    assignedSubjects: [
      {
        type: Schema.Types.ObjectId,
        ref: "Subject",
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
