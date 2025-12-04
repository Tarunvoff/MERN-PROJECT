import axios from "axios";
import store from "../redux/store";

const getIP = () => {
  const states = store.getState();
  return states.auth.IP;
};

const API_URL = `${getIP()}/api/ai`;

export const generateTaskPreview = async (token, payload) => {
  try {
    const response = await axios.post(`${API_URL}/generate-task`, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Error generating AI task:", error);
    throw error.response?.data || { message: "Unable to generate task" };
  }
};

export const saveGeneratedTask = async (token, payload, preview) => {
  try {
    const response = await axios.post(
      `${API_URL}/generate-task`,
      {
        ...payload,
        saveTask: true,
        taskPayload: preview,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("Error saving AI task:", error);
    throw error.response?.data || { message: "Unable to save task" };
  }
};

export const askAITutor = async (token, { studentId, message }) => {
  try {
    const response = await axios.post(
      `${API_URL}/tutor`,
      {
        studentId,
        message,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("Error communicating with AI tutor:", error);
    throw error.response?.data || { message: "Unable to reach AI tutor" };
  }
};

export const fetchTrainerAITasks = async (token) => {
  try {
    const response = await axios.get(`${API_URL}/tasks`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    console.error("Error fetching AI tasks:", error);
    throw error.response?.data || { message: "Unable to fetch AI tasks" };
  }
};
