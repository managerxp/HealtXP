/* eslint-disable react-refresh/only-export-components */
import { applyFacility } from '../utils/appMode';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import useIdle from '../utils/useIdle';
import { login as loginAPI, verifyToken, logout as logoutAPI } from '../utils/auth';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [employeeId, setEmployeeId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      if (token) {
        const userData = await verifyToken();
        // console.log('Auth check user data:', userData);
        
        setUser(userData.user);
        applyFacility(userData.user);
        // Extract employee ID from various possible field names
        const empId = userData.user?.employee_id || 
                     userData.user?.id || 
                     userData.user?.emp_id ||
                     userData.user?.employeeId;
        setEmployeeId(empId);
        setIsAuthenticated(true);
        
        // console.log('Employee ID set:', empId);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      localStorage.removeItem('token');
      setEmployeeId(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password, hospitalId, code) => {
    try {
      const response = await loginAPI(email, password, hospitalId, code);
      const { token, user } = response;
  //  console.log('Login response:', response);

      localStorage.setItem('token', token);
      setUser(user);
      applyFacility(user);
      
      // Extract employee ID from various possible field names
      const empId = user?.employee_id || 
                   user?.id || 
                   user?.emp_id ||
                   user?.employeeId;
      setEmployeeId(empId);
      setIsAuthenticated(true);

      //console.log('Login successful, employee ID:', empId);

      return { success: true };
    } catch (error) {
      console.error('Login failed:', error);
      setEmployeeId(null);
      return {
        success: false,
        error: error.response?.data?.message || 'Login failed',
        hospitals: error.response?.data?.needs_hospital ? error.response.data.hospitals : undefined,
        needsCode: !!error.response?.data?.needs_code
      };
    }
  };

  const logout = () => {
    logoutAPI();
    setUser(null);
    setEmployeeId(null);
    setIsAuthenticated(false);
  };

  // staff left a screen open: sign out after 30 minutes without a touch (VITE_IDLE_MINUTES changes it, 0 turns it off)
  const idleMinutes = Number(import.meta.env.VITE_IDLE_MINUTES ?? 30);
  const signOutIdle = useCallback(() => { logout(); window.location.assign('/login?reason=idle'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useIdle(signOutIdle, idleMinutes, isAuthenticated);

  const updateEmployeeId = (id) => {
    setEmployeeId(id);
  };

  const refreshUser = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return null;
      const userData = await verifyToken();
      setUser(userData.user);
      applyFacility(userData.user); // the plan just chosen may change the menu
      const empId =
        userData.user?.employee_id ||
        userData.user?.id ||
        userData.user?.emp_id ||
        userData.user?.employeeId;
      setEmployeeId(empId);
      setIsAuthenticated(true);
      return userData.user;
    } catch (error) {
      console.error('Failed to refresh user:', error);
      return null;
    }
  };

  const value = {
    user,
    employeeId,
    login,
    logout,
    loading,
    isAuthenticated,
    updateEmployeeId,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};