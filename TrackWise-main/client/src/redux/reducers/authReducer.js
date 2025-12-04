import { SET_ADMIN, SET_AUTH_STATE, SET_TRAINER_DATA, SET_STUDENT_PROFILE, CLEAR_STUDENT_DATA } from "../types"

const initialState = {
    user: null,
    token: null,
    isAuthenticated: false,
    role: null,
    id: null,
    IP: "http://localhost:7000"
    //https://trackwise-f6ga.onrender.com"
}

export default function authReducer(state = initialState, action) {
    switch (action.type) {
        case SET_AUTH_STATE:
            return {
                ...state,
                isAuthenticated: action.payload.isAuthenticated,
                role: action.payload.role,
                id: action.payload.id
            }
        case SET_ADMIN:
            return {
                ...state,
                user: action.payload.adminProfile,
            }
        case SET_TRAINER_DATA:
            return {

                ...state,
                user: action.payload,
            }
        case SET_STUDENT_PROFILE:
            return {
                ...state,
                user: action.payload,
            }
        case CLEAR_STUDENT_DATA:
            if (state.role === 'student') {
                return {
                    ...state,
                    user: null,
                }
            }
            return state
        default:
            return state

    }
}