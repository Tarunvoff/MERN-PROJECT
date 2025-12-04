import {
  CLEAR_STUDENT_DATA,
  SET_STUDENT_ASSIGNMENTS,
  SET_STUDENT_LOADING,
  SET_STUDENT_PROFILE,
  SET_STUDENT_PROGRAMS,
} from "../types";

const initialState = {
  profile: null,
  assignments: [],
  loading: false,
  programs: [],
};

const studentReducer = (state = initialState, action) => {
  switch (action.type) {
    case SET_STUDENT_LOADING:
      return {
        ...state,
        loading: Boolean(action.payload),
      };
    case SET_STUDENT_PROFILE:
      return {
        ...state,
        profile: action.payload,
      };
    case SET_STUDENT_ASSIGNMENTS:
      return {
        ...state,
        assignments: Array.isArray(action.payload) ? action.payload : [],
      };
    case SET_STUDENT_PROGRAMS:
      return {
        ...state,
        programs: Array.isArray(action.payload) ? action.payload : [],
      };
    case CLEAR_STUDENT_DATA:
      return initialState;
    default:
      return state;
  }
};

export default studentReducer;
