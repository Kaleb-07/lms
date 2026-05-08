import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  classes: [],
  selectedClass: null,
  loading: false,
  error: null,
};

const classesSlice = createSlice({
  name: 'classes',
  initialState,
  reducers: {
    // Fetch classes
    fetchClassesStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    fetchClassesSuccess: (state, action) => {
      state.loading = false;
      state.classes = action.payload;
    },
    fetchClassesFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    
    // Select a class
    selectClass: (state, action) => {
      state.selectedClass = action.payload;
    },
    
    // Add a new class
    addClass: (state, action) => {
      state.classes.push(action.payload);
    },
    
    // Update a class
    updateClass: (state, action) => {
      const index = state.classes.findIndex((c) => c._id === action.payload._id);
      if (index !== -1) {
        state.classes[index] = action.payload;
      }
      // Update selectedClass if it's the one being updated
      if (state.selectedClass && state.selectedClass._id === action.payload._id) {
        state.selectedClass = action.payload;
      }
    },
    
    // Remove a class
    removeClass: (state, action) => {
      state.classes = state.classes.filter((c) => c._id !== action.payload);
      // Clear selectedClass if it's the one being removed
      if (state.selectedClass && state.selectedClass._id === action.payload) {
        state.selectedClass = null;
      }
    },
    
    // Clear classes
    clearClasses: (state) => {
      state.classes = [];
      state.selectedClass = null;
    },
  },
});

export const {
  fetchClassesStart,
  fetchClassesSuccess,
  fetchClassesFailure,
  selectClass,
  addClass,
  updateClass,
  removeClass,
  clearClasses,
} = classesSlice.actions;

// Selectors
export const selectClasses = (state) => state.classes.classes;
export const selectSelectedClass = (state) => state.classes.selectedClass;
export const selectClassesLoading = (state) => state.classes.loading;
export const selectClassesError = (state) => state.classes.error;

export default classesSlice.reducer;
