import mongoose from "mongoose";
const { Schema } = mongoose;

const resourceSchema = new Schema(
  {
    classSubject: {
      type: Schema.Types.ObjectId,
      ref: "ClassSubject",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["PDF", "video", "link"],
      required: true,
    },
    url: {
      type: String,
      trim: true,
    },
    filePath: {
      type: String,
      trim: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Resource", resourceSchema);
