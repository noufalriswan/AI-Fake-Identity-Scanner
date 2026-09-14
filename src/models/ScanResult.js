import mongoose from "mongoose";

const scanResultSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["verified", "suspicious", "fake"],
      required: true,
    },

    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },

    detectedIssues: {
      type: [String],
      default: [],
    },

    extractedData: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    analysis: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

const ScanResult =
  mongoose.models.ScanResult ||
  mongoose.model("ScanResult", scanResultSchema);

export default ScanResult;