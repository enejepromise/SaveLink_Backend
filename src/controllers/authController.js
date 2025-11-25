const supabase = require('../config/supabase');

// Register a new user
const register = async (req, res) => {
  try {
    const { email, password, phone_number, full_name, user_role = 'citizen' } = req.body;
    
    // Validate required fields
    if (!email || !password || !phone_number || !full_name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Create user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      phone: phone_number,
      options: {
        data: {
          full_name,
          phone_number,
          user_role
        }
      }
    });
    
    if (authError) throw authError;
    
    // Create profile in profiles table
    if (authData.user) {
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          phone_number,
          full_name,
          user_role,
        });
      
      if (profileError) throw profileError;
    }
    
    res.status(201).json({ 
      message: 'User registered successfully',
      user: authData.user 
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(400).json({ error: error.message });
  }
};

// Login user with email and password
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'Login successful',
      session: data.session,
      user: data.user
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({ error: error.message });
  }
};

// Request OTP for phone login
const phoneLogin = async (req, res) => {
  try {
    const { phone } = req.body;
    
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }
    
    const { data, error } = await supabase.auth.signInWithOtp({
      phone,
    });
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'OTP sent successfully',
      data
    });
  } catch (error) {
    console.error('Phone login error:', error);
    res.status(400).json({ error: error.message });
  }
};

// Verify OTP for phone login
const verifyOtp = async (req, res) => {
  try {
    const { phone, token } = req.body;
    
    if (!phone || !token) {
      return res.status(400).json({ error: 'Phone number and token are required' });
    }
    
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: 'sms',
    });
    
    if (error) throw error;
    
    res.status(200).json({ 
      message: 'OTP verified successfully',
      session: data.session,
      user: data.user
    });
  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(401).json({ error: error.message });
  }
};

// Logout user
const logout = async (req, res) => {
  try {
    const { error } = await supabase.auth.signOut();
    
    if (error) throw error;
    
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get current user
const getCurrentUser = async (req, res) => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser(
      req.headers.authorization?.split(' ')[1]
    );
    
    if (error) throw error;
    
    if (!user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    // Get user profile data
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    
    if (profileError) throw profileError;
    
    res.status(200).json({ 
      user,
      profile
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(401).json({ error: error.message });
  }
};

module.exports = {
  register,
  login,
  phoneLogin,
  verifyOtp,
  logout,
  getCurrentUser
};