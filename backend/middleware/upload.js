/**
 * File Upload Middleware using Multer
 * Validates: Requirements 5.6
 */

import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configure storage
const storage = multer.diskStorage({
	destination: (req, file, cb) => {
		cb(null, path.join(__dirname, '../uploads/'));
	},
	filename: (req, file, cb) => {
		// Generate unique filename: timestamp-randomstring-originalname
		const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
		cb(null, uniqueSuffix + '-' + file.originalname);
	},
});

// File filter for PDFs only
const pdfFilter = (req, file, cb) => {
	if (file.mimetype === 'application/pdf') {
		cb(null, true);
	} else {
		cb(new Error('Only PDF files are allowed'), false);
	}
};

// File filter for general files (common document and image types)
const generalFilter = (req, file, cb) => {
	const allowedMimeTypes = [
		'application/pdf',
		'application/msword',
		'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
		'application/vnd.ms-excel',
		'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		'image/jpeg',
		'image/png',
		'image/gif',
		'text/plain',
	];

	if (allowedMimeTypes.includes(file.mimetype)) {
		cb(null, true);
	} else {
		cb(new Error('File type not allowed'), false);
	}
};

/**
 * Multer configuration for PDF uploads
 * Limit: 50 MB
 */
export const uploadPDF = multer({
	storage: storage,
	limits: {
		fileSize: 50 * 1024 * 1024, // 50 MB in bytes
	},
	fileFilter: pdfFilter,
});

/**
 * Multer configuration for general file uploads
 * Limit: 20 MB
 */
export const uploadFile = multer({
	storage: storage,
	limits: {
		fileSize: 20 * 1024 * 1024, // 20 MB in bytes
	},
	fileFilter: generalFilter,
});
