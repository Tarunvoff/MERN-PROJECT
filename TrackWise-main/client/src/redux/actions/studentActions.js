import {
  CLEAR_STUDENT_DATA,
  SET_STUDENT_ASSIGNMENTS,
  SET_STUDENT_LOADING,
  SET_STUDENT_PROFILE,
  SET_STUDENT_PROGRAMS,
} from "../types";

export const setStudentProfile = (profile) => ({
  type: SET_STUDENT_PROFILE,
  payload: profile,
});

export const setStudentAssignments = (assignments) => ({
  type: SET_STUDENT_ASSIGNMENTS,
  payload: assignments,
});

export const setStudentPrograms = (programs) => ({
  type: SET_STUDENT_PROGRAMS,
  payload: programs,
});

export const setStudentLoading = (isLoading) => ({
  type: SET_STUDENT_LOADING,
  payload: isLoading,
});

export const clearStudentData = () => ({
  type: CLEAR_STUDENT_DATA,
});
