import axios from "axios";
import store from "../redux/store";

const getIP = () => {
  const states = store.getState();
  return states.auth.IP;
};

const API_URL = () => `${getIP()}/api/chat`;

export const fetchChatRooms = async (token) => {
  const response = await axios.get(`${API_URL()}/rooms`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const fetchChatMessages = async (token, programId, { after, limit } = {}) => {
  const params = {};
  if (after) params.after = after;
  if (limit) params.limit = limit;

  const response = await axios.get(`${API_URL()}/rooms/${programId}/messages`, {
    params,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};

export const sendChatMessage = async (token, programId, payload) => {
  const response = await axios.post(`${API_URL()}/rooms/${programId}/messages`, payload, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};
