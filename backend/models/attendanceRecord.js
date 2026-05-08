import mongoose from 'mongoose';
const { Schema } = mongoose;

/**
 * AttendanceRecord Model
 * Validates: Requirements 9.1, 9.2
 */
const attendanceRecordSchema = new Schema(
	{
		class: {
			type: Schema.Types.ObjectId,
			ref: 'Class',
			required: true,
		},
		student: {
			type: Schema.Types.ObjectId,
			ref: 'User',
			required: true,
		},
		date: {
			type: Date,
			required: true,
		},
		status: {
			type: String,
			enum: ['Present', 'Absent', 'Late'],
			required: true,
		},
		recordedBy: {
			type: Schema.Types.ObjectId,
			ref: 'User',
			required: true,
		},
	},
	{ timestamps: true }
);

// Compound unique index to prevent duplicate records (Requirement 9.2)
attendanceRecordSchema.index(
	{ class: 1, student: 1, date: 1 },
	{ unique: true }
);

export default mongoose.model('AttendanceRecord', attendanceRecordSchema);
