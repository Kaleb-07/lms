import mongoose from "mongoose";
const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    recipient: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    parentMessage: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Index for efficient thread queries
messageSchema.index({ parentMessage: 1 });
messageSchema.index({ sender: 1, recipient: 1 });

export default mongoose.model("Message", messageSchema);
