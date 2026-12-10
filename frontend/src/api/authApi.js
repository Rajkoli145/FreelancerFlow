import axiosInstance from './axioInstance';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword as updateFirebasePassword } from 'firebase/auth';
import { auth } from '../config/firebase';

const authRequestOptions = { timeout: 90000 };

const ensureAuthServerConfigured = () => {
  if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
    throw new Error('Authentication is unavailable because the server is not configured.');
  }
};

const authRequestError = (error) => {
  if (error.code === 'ECONNABORTED') {
    return new Error('The login server did not respond. Please try again.');
  }
  if (!error.response && error.message === 'Network Error') {
    return new Error('Cannot reach the login server. Please try again later.');
  }
  return error.response?.data || error;
};

/**
 * User signup/registration
 * @param {Object} userData - { fullName, email, password, defaultHourlyRate?, currency? }
 */
export const signup = async (userData) => {
  try {
    ensureAuthServerConfigured();
    const response = await axiosInstance.post('/auth/signup', userData, authRequestOptions);
    return response.data;
  } catch (error) {
    throw authRequestError(error);
  }
};

/**
 * User login
 * @param {Object} credentials - { email, password }
 */
export const login = async (credentials) => {
  try {
    ensureAuthServerConfigured();
    const response = await axiosInstance.post('/auth/login', credentials, authRequestOptions);
    return response.data;
  } catch (error) {
    throw authRequestError(error);
  }
};

/**
 * Get current logged-in user
 */
export const getMe = async () => {
  try {
    const response = await axiosInstance.get('/auth/me');
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

/**
 * Update user profile
 * @param {Object} profileData - { fullName?, email?, defaultHourlyRate? }
 */
export const updateProfile = async (profileData) => {
  try {
    const response = await axiosInstance.put('/auth/profile', profileData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};

/**
 * Update user password
 * @param {Object} passwordData - { currentPassword, newPassword }
 */
export const updatePassword = async (passwordData) => {
  try {
    if (auth && import.meta.env.VITE_FIREBASE_EMAIL_AUTH === 'true') {
      await auth.authStateReady();
      if (!auth.currentUser || auth.currentUser.providerData.every((provider) => provider.providerId !== 'password')) {
        throw new Error('Password change is only available for email accounts.');
      }
      const credential = EmailAuthProvider.credential(auth.currentUser.email, passwordData.currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updateFirebasePassword(auth.currentUser, passwordData.newPassword);
      return { success: true, message: 'Password updated successfully' };
    }
    const response = await axiosInstance.put('/auth/password', passwordData);
    return response.data;
  } catch (error) {
    throw error.response?.data || error;
  }
};
/**
 * Exchange a Firebase Authentication ID token for the app's API token.
 * @param {string} token - Firebase ID Token
 */
export const loginWithFirebase = async (token, profile = {}) => {
  try {
    ensureAuthServerConfigured();
    const response = await axiosInstance.post('/auth/firebase', { token, ...profile }, authRequestOptions);
    return response.data;
  } catch (error) {
    throw authRequestError(error);
  }
};
