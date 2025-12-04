import axios from "axios";
import store from "../redux/store";
import { setStudentAssignments, setStudentProfile, setStudentPrograms } from "../redux/actions/studentActions";

const getIP = () => {
  const states = store.getState();
  return states.auth.IP;
};

const API_URL = `${getIP()}/api/student`;

export const studentLogin = async (formData) => {
  const response = await axios.post(`${API_URL}/login`, { formData });
  return response.data;
};

export const studentSignup = async (payload) => {
  const response = await axios.post(`${API_URL}/signup`, payload);
  return response.data;
};

export const getStudentProfile = async (token, dispatch) => {
  try {
    const response = await axios.get(`${API_URL}/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response?.data?.success) {
      const { student } = response.data;
      dispatch(setStudentProfile(student));
      dispatch(setStudentAssignments(student?.pendingAssignments || []));
      return student;
    }

    return null;
  } catch (error) {
    console.error("Error fetching student profile:", error);
    throw error.response?.data || error;
  }
};

export const getStudentPrograms = async (token, dispatch) => {
  try {
    const response = await axios.get(`${API_URL}/programs`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response?.data?.success) {
      const programs = response.data.programs || [];
      if (dispatch) {
        dispatch(setStudentPrograms(programs));
      }
      return programs;
    }

    return [];
  } catch (error) {
    console.error("Error fetching student programs:", error);
    throw error.response?.data || error;
  }
};

export const enrollInProgram = async (token, programId) => {
  const response = await axios.post(
    `${API_URL}/enroll`,
    { programId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};

export const getStudentAssignments = async (token, dispatch) => {
  try {
    const response = await axios.get(`${API_URL}/assignments`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response?.data?.success) {
      dispatch(setStudentAssignments(response.data.assignments || []));
      return response.data.assignments;
    }

    return [];
  } catch (error) {
    console.error("Error fetching student assignments:", error);
    throw error.response?.data || error;
  }
};
