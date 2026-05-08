/**
 * GPA Calculation Utilities
 * 
 * Provides functions for calculating subject averages and converting
 * averages to GPA points on a 4.0 scale.
 */

/**
 * Calculate subject average using weighted mean formula
 * 
 * Formula: quizMean × 0.20 + midterm × 0.30 + final × 0.50
 * 
 * @param {Array<number>} quizzes - Array of quiz scores (0-100)
 * @param {number} midterm - Midterm exam score (0-100)
 * @param {number} final - Final exam score (0-100)
 * @returns {number} Weighted average (0-100)
 */
export const calcSubjectAverage = (quizzes, midterm, final) => {
  // Calculate mean of quiz scores
  const quizMean = quizzes.reduce((sum, score) => sum + score, 0) / quizzes.length;
  
  // Apply weighted formula
  return quizMean * 0.20 + midterm * 0.30 + final * 0.50;
};

/**
 * Convert average score to GPA points on 4.0 scale
 * 
 * Conversion table:
 * - 90-100: A = 4.0
 * - 80-89:  B = 3.0
 * - 70-79:  C = 2.0
 * - 60-69:  D = 1.0
 * - <60:    F = 0.0
 * 
 * @param {number} avg - Average score (0-100)
 * @returns {number} GPA points (0.0-4.0)
 */
export const avgToGPA = (avg) => {
  if (avg >= 90) return 4.0;
  if (avg >= 80) return 3.0;
  if (avg >= 70) return 2.0;
  if (avg >= 60) return 1.0;
  return 0.0;
};
