import React, { createContext, useState, useEffect } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { login as loginApi, signup as signupApi, getMe, loginWithFirebase } from '../api/authApi';
import { getCurrencySymbol, formatCurrency } from '../utils/formatCurrency';
import { auth } from '../config/firebase';

const AuthContext = createContext(null);
const firebaseEmailEnabled = Boolean(auth) && import.meta.env.VITE_FIREBASE_EMAIL_AUTH === 'true';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkLoggedIn = async () => {
      const token = localStorage.getItem('authToken');
      if (token) {
        try {
          const response = await getMe();
          if (response.success) {
            setUser(response.data);
            setIsAuthenticated(true);
          }
        } catch {
          localStorage.removeItem('authToken');
        }
      }
      setLoading(false);
    };
    checkLoggedIn();
  }, []);

  const login = async (email, password) => {
    try {
      let response;
      if (firebaseEmailEnabled) {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        response = await loginWithFirebase(await credential.user.getIdToken());
      } else {
        response = await loginApi({ email, password });
      }

      if (response.success && response.data.token) {
        localStorage.setItem('authToken', response.data.token);
        setUser(response.data.user);
        setIsAuthenticated(true);
        return { success: true, user: response.data.user };
      }

      return { success: false, error: 'Login failed' };
    } catch (error) {
      console.error('Login error:', error);
      return {
        success: false,
        error: error.error || error.message || 'Login failed'
      };
    }
  };

  const signup = async (userData) => {
    try {
      let response;
      if (firebaseEmailEnabled) {
        const credential = await createUserWithEmailAndPassword(auth, userData.email, userData.password);
        await updateProfile(credential.user, { displayName: userData.fullName });
        response = await loginWithFirebase(await credential.user.getIdToken(true), {
          fullName: userData.fullName,
          defaultHourlyRate: userData.defaultHourlyRate,
          currency: userData.currency,
        });
      } else {
        response = await signupApi(userData);
      }

      if (response.success && response.data.token) {
        localStorage.setItem('authToken', response.data.token);
        setUser(response.data.user);
        setIsAuthenticated(true);
        return { success: true, user: response.data.user };
      }

      return { success: false, error: 'Signup failed' };
    } catch (error) {
      console.error('Signup error:', error);
      return {
        success: false,
        error: error.error || error.message || 'Signup failed'
      };
    }
  };
  const socialLogin = async (firebaseIdToken) => {
    try {
      const response = await loginWithFirebase(firebaseIdToken);

      if (response.success && response.data.token) {
        localStorage.setItem('authToken', response.data.token);
        setUser(response.data.user);
        setIsAuthenticated(true);
        return { success: true, user: response.data.user };
      }

      return { success: false, error: response.message || 'Social login failed' };
    } catch (error) {
      console.error('AuthContext: Social login error:', error);
      return {
        success: false,
        error: error.message || 'The server is taking too long to respond. Please try again.'
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('authToken');
    setUser(null);
    setIsAuthenticated(false);
    if (auth) signOut(auth).catch(() => {});
  };

  // Currency helpers
  const currencyCode = user?.currency || 'USD';
  const currencySymbol = getCurrencySymbol(currencyCode);

  const formatAmount = (amount) => formatCurrency(amount, currencyCode);

  const value = {
    user,
    setUser,
    loading,
    isAuthenticated,
    login,
    signup,
    socialLogin,
    logout,
    currencyCode,
    currencySymbol,
    formatAmount
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};


export default AuthContext;
