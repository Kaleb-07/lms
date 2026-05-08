import { calcSubjectAverage, avgToGPA } from '../../utils/gpa.js';

describe('GPA Utilities', () => {
  describe('calcSubjectAverage', () => {
    it('should calculate weighted average correctly with single quiz', () => {
      const quizzes = [80];
      const midterm = 85;
      const final = 90;
      
      // Expected: 80*0.20 + 85*0.30 + 90*0.50 = 16 + 25.5 + 45 = 86.5
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBeCloseTo(86.5, 2);
    });

    it('should calculate weighted average correctly with multiple quizzes', () => {
      const quizzes = [70, 80, 90];
      const midterm = 85;
      const final = 88;
      
      // Quiz mean: (70+80+90)/3 = 80
      // Expected: 80*0.20 + 85*0.30 + 88*0.50 = 16 + 25.5 + 44 = 85.5
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBeCloseTo(85.5, 2);
    });

    it('should handle perfect scores', () => {
      const quizzes = [100, 100];
      const midterm = 100;
      const final = 100;
      
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBe(100);
    });

    it('should handle zero scores', () => {
      const quizzes = [0, 0];
      const midterm = 0;
      const final = 0;
      
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBe(0);
    });

    it('should weight final exam at 50%', () => {
      const quizzes = [0];
      const midterm = 0;
      const final = 100;
      
      // Expected: 0*0.20 + 0*0.30 + 100*0.50 = 50
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBe(50);
    });

    it('should weight midterm at 30%', () => {
      const quizzes = [0];
      const midterm = 100;
      const final = 0;
      
      // Expected: 0*0.20 + 100*0.30 + 0*0.50 = 30
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBe(30);
    });

    it('should weight quiz mean at 20%', () => {
      const quizzes = [100];
      const midterm = 0;
      const final = 0;
      
      // Expected: 100*0.20 + 0*0.30 + 0*0.50 = 20
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBe(20);
    });

    it('should handle varying quiz scores correctly', () => {
      const quizzes = [60, 70, 80, 90, 100];
      const midterm = 75;
      const final = 85;
      
      // Quiz mean: (60+70+80+90+100)/5 = 80
      // Expected: 80*0.20 + 75*0.30 + 85*0.50 = 16 + 22.5 + 42.5 = 81
      const result = calcSubjectAverage(quizzes, midterm, final);
      expect(result).toBeCloseTo(81, 2);
    });
  });

  describe('avgToGPA', () => {
    it('should return 4.0 for average of 90', () => {
      expect(avgToGPA(90)).toBe(4.0);
    });

    it('should return 4.0 for average of 100', () => {
      expect(avgToGPA(100)).toBe(4.0);
    });

    it('should return 4.0 for average of 95', () => {
      expect(avgToGPA(95)).toBe(4.0);
    });

    it('should return 3.0 for average of 80', () => {
      expect(avgToGPA(80)).toBe(3.0);
    });

    it('should return 3.0 for average of 89', () => {
      expect(avgToGPA(89)).toBe(3.0);
    });

    it('should return 3.0 for average of 85', () => {
      expect(avgToGPA(85)).toBe(3.0);
    });

    it('should return 2.0 for average of 70', () => {
      expect(avgToGPA(70)).toBe(2.0);
    });

    it('should return 2.0 for average of 79', () => {
      expect(avgToGPA(79)).toBe(2.0);
    });

    it('should return 2.0 for average of 75', () => {
      expect(avgToGPA(75)).toBe(2.0);
    });

    it('should return 1.0 for average of 60', () => {
      expect(avgToGPA(60)).toBe(1.0);
    });

    it('should return 1.0 for average of 69', () => {
      expect(avgToGPA(69)).toBe(1.0);
    });

    it('should return 1.0 for average of 65', () => {
      expect(avgToGPA(65)).toBe(1.0);
    });

    it('should return 0.0 for average of 59', () => {
      expect(avgToGPA(59)).toBe(0.0);
    });

    it('should return 0.0 for average of 0', () => {
      expect(avgToGPA(0)).toBe(0.0);
    });

    it('should return 0.0 for average of 50', () => {
      expect(avgToGPA(50)).toBe(0.0);
    });

    it('should handle boundary at 89.99 as B (3.0)', () => {
      expect(avgToGPA(89.99)).toBe(3.0);
    });

    it('should handle boundary at 90.01 as A (4.0)', () => {
      expect(avgToGPA(90.01)).toBe(4.0);
    });
  });

  describe('Integration: calcSubjectAverage + avgToGPA', () => {
    it('should convert excellent performance to 4.0 GPA', () => {
      const quizzes = [95, 92, 98];
      const midterm = 94;
      const final = 96;
      
      const avg = calcSubjectAverage(quizzes, midterm, final);
      const gpa = avgToGPA(avg);
      
      expect(gpa).toBe(4.0);
    });

    it('should convert good performance to 3.0 GPA', () => {
      const quizzes = [80, 85, 82];
      const midterm = 84;
      const final = 86;
      
      const avg = calcSubjectAverage(quizzes, midterm, final);
      const gpa = avgToGPA(avg);
      
      expect(gpa).toBe(3.0);
    });

    it('should convert average performance to 2.0 GPA', () => {
      const quizzes = [70, 75, 72];
      const midterm = 74;
      const final = 76;
      
      const avg = calcSubjectAverage(quizzes, midterm, final);
      const gpa = avgToGPA(avg);
      
      expect(gpa).toBe(2.0);
    });

    it('should convert poor performance to 1.0 GPA', () => {
      const quizzes = [60, 65, 62];
      const midterm = 64;
      const final = 66;
      
      const avg = calcSubjectAverage(quizzes, midterm, final);
      const gpa = avgToGPA(avg);
      
      expect(gpa).toBe(1.0);
    });

    it('should convert failing performance to 0.0 GPA', () => {
      const quizzes = [50, 55, 52];
      const midterm = 54;
      const final = 56;
      
      const avg = calcSubjectAverage(quizzes, midterm, final);
      const gpa = avgToGPA(avg);
      
      expect(gpa).toBe(0.0);
    });
  });
});
